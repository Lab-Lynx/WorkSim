# Verify.ET: how we use it

Verify.ET checks if a transfer is real. It never holds or moves money. This page answers Q-21 (issue #432). Everything here comes from their public docs, read on 2026-12-23: [API](https://verify.et/docs/api), [examples](https://verify.et/docs/sdk), [prices](https://verify.et/pricing). **We have not made a real call yet.** The staging check at the end must do that.

Code: `backend/src/integrations/verify-et.ts`.

## Decision

**Go, after the staging check passes.** Their API gives all we need: status, amount, receiver check and time. If it is down or unclear, an admin reviews the payment. To switch it off, set `PAYMENT_VERIFIER=manual_only`.

## What we send

`POST https://verify.et/api/verify?waitMs=...`

| Part | Value |
|---|---|
| `x-api-key` header | `VERIFY_ET_API_KEY`. The key needs `verification:write` and `verification:read` |
| `Idempotency-Key` header | A new random key for each attempt. Sending it again does not start a second check |
| `bank` | One of the nine below, or `auto` when `VERIFY_ET_UNIVERSAL_ROUTER=true` |
| `reference` | What the user typed, without spaces |
| `settlementAccount` | Our own account or phone, so they check who got the money |
| `suffix` | For an `FT` reference, which CBE and BOA share: digits of the receiving account that name the bank by length — 8 for CBE, 5 for BOA. Verify.ET returns 422 without it |
| `phone` | Only for CBE Birr: the receiving wallet phone |

## The nine banks and wallets

| Method | Paid into | Extra field |
|---|---|---|
| `cbe` | Account number | `suffix` (8 digits) for an old `FT` reference |
| `telebirr` | Wallet phone | none |
| `mpesa` | Wallet phone | none |
| `dashen` | Account number | none |
| `boa` | Account number | `suffix` (5 digits) |
| `cbebirr` | Wallet phone | `phone` |
| `awash` | Account number | none |
| `siinqee` | Account number | none |
| `kaafiebirr` | Wallet phone | none |

Which accounts we receive into is no longer an environment variable. An admin keeps them under
`/admin/payee-accounts`, many per bank, and each payment stores the one it was opened with. The
old `PAYMENT_CBE_*` and `PAYMENT_TELEBIRR_*` variables are read only while those two banks have no
account row, so an existing deploy keeps working across this release.

## The universal router

With `VERIFY_ET_UNIVERSAL_ROUTER=true` we send `bank: auto` and Verify.ET works out the bank from
the reference. We still send the extra fields of the bank the user picked: they cost nothing if the
router decides otherwise, and a BOA or CBE Birr reference cannot be checked without them. Every
other rule is unchanged, the receiver check included.

**Confirmed against a real call on 2027-01-02.** An `FT` reference with no `suffix` is refused with
`422 {"success":false,"message":"FT references require \`suffix\` to disambiguate provider: 8 digits
for CBE or 5 digits for Bank of Abyssinia."}`. Sending `suffix` (8 digits) makes Verify.ET queue the
check and report `"bank":"cbe"`, so the reference-plus-suffix router works. The older `accountNumber`
and `accountSuffix` fields no longer satisfy it, which is what broke every FT payment.

## Which number the user types

| Method | Number | Note |
|---|---|---|
| CBE, new receipts | Receipt ID, like `fHCxyExampleRcpt1` | Upper and lower case matter, so we keep them |
| CBE, old receipts | `FT...` reference | Case does not matter |
| Telebirr | Transaction number, like `DET8FJGUJ4` | Case does not matter |

One CBE transfer can have both a Receipt ID and an `FT` reference. We save the main one and check both, so one transfer cannot give two passes.

Links are not accepted, only the number.

## How we read the answer

| Verify.ET says | Our result |
|---|---|
| `success`, `verified: true`, receiver is ours, amount and time are fine | `verified` |
| `not_found` | `not_found` |
| Receiver check says `candidate_account_mismatch` | `wrong_receiver` |
| Amount is below the price | `amount_too_low` |
| Paid before the payment was started here | `too_early` |
| 202 (queued) | We ask again until our 8 seconds are over, then `provider_unavailable` |
| `failed`, a missing field, another currency, a receiver we are not sure about | `provider_unavailable` |
| 401, 403 (wrong key), 402 (no credits) | `provider_unavailable`, and an **error** in our logs |
| 409, 422, 429, 5xx, network error, timeout | `provider_unavailable` |

`provider_unavailable` sends the payment to admin review. The user is not asked to pay again.

Whatever the answer, we save what the receipt said on the attempt row: the amount, the time, the
receiver check (`matched`, `mismatch`, `ambiguous` or `not_checked`), their receipt number, their
duplicate signal and the whole answer as JSON. An admin reviewing a payment reads those, so a
refusal or a review is never a blank page. A payer name that differs from the account holder never
blocks a payment: people here routinely pay through a relative's account.

## Price

| API plan | Price | Credits per cycle |
|---|---|---|
| Dev Hobby | 0 ETB | 200 |
| Dev Plus | 500 ETB per month | 5,000 |
| Dev Pro | 3,000 ETB per month | 30,000 |

Paid plans are billed every 3 months or longer. Unused credits are lost at the end of a cycle. When the credits are gone, every payment goes to admin review, so watch the logs for status 402.

## Not in their docs

- The exact number of requests allowed per minute (they only say 429 with `Retry-After`).
- A promise about uptime. Live status: [CBE](https://verify.et/status/cbe), [Telebirr](https://verify.et/status/telebirr).
- If a "not found" check uses a credit.
- If the same idempotency key gives the full answer after a 202. We expect this. If not, those payments go to review.
- The exact answer body for "not found" and "failed".
- The exact bank names for the seven banks added after CBE and Telebirr, and the `auto` router.
- Which field carries their duplicate signal. We read `previouslyVerified` and `duplicate`, and
  leave it empty when neither is there.

A webhook is their suggested way to get late results. We do not use one: an admin reviews late payments. We can add it later if many payments end in review. Uploading a receipt image is the same story: both are marked as a follow-up in `verify-et.ts`.

## Staging check with real money (TC-72, #527)

A person must do this. Use a small price.

1. On staging set `PASS_PRICE_ETB` to a small amount, `PAYMENT_VERIFIER=verify_et`, the API key, and our real CBE and Telebirr accounts (CBE with all 13 digits).
2. Start a CBE payment in the app first, then send the money, then type the Receipt ID.
3. Check: the pass is active, the email came, the admin payment page shows it, the payment and its attempt are saved.
4. Do steps 2 and 3 again with Telebirr.
5. Type a used reference again with another user. It must say the reference was already used.
6. Read the logs: no full reference and no API key.
7. If payments go to review, look in the logs for `Verify.ET`. It says which field or status was the problem.
8. If Verify.ET does not work, set `PAYMENT_VERIFIER=manual_only`.
9. Write the result here:

| Date | Method | Result | Checked by |
|---|---|---|---|
| | CBE | | |
| | Telebirr | | |
