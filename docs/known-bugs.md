# Known bugs and gaps

Problems found while building the product phase. They are written down here and fixed later, so each PR can stay on its own task.

- **Status:** `open`, or `fixed in #<PR>`
- **Found by:** `test` (a test or a run showed it), `reading` (seen in the code, not run)

When you fix one, change its status in the same PR.

## Must be fixed before launch

| # | Problem | Effect | Where | Found by | Status |
|---|---|---|---|---|---|
| 1 | The sign-up form does not send `acceptTerms: true`, but the backend requires it | Nobody can create an account in the browser. Journey TC-156 fails | Frontend register form. Related: #552, #582 | test | fixed in #700 |
| 2 | `trust proxy` is never set. The docs (A-100) say it is done | Behind the host's proxy all visitors share one IP address, so they share one rate limit. One busy user can block login for everyone | `backend/src/app.ts` | reading | fixed in #699 |
| 9 | The billing page only offers Chapa, and Chapa is off by default. The new CBE and Telebirr screens do not exist yet | The subscribe button gets a 404, so nobody can pay in the browser | Frontend billing page | reading | fixed in #710 |

## Should be fixed

| # | Problem | Effect | Where | Found by | Status |
|---|---|---|---|---|---|
| 3 | Resending the verification email answers 429 only for accounts that exist and are not verified | A stranger can find out if an email has an account. #399 asks for one answer for all cases | Resend verification in `auth.service.ts` | reading | fixed in #699 |
| 4 | The migration that limits `User.role` fails if a user has another role | The deploy stops. Check first: `SELECT role, count(*) FROM "User" GROUP BY role;` | `20261223090200_product_phase_core` | reading | fixed in #699 |
| 5 | 31 npm advisories in the backend | Packages with known security problems. Prisma 8 is not a way out: it has no `prisma generate`, no `migrate deploy` and no `@prisma/client`. We stay on Prisma 7 and set safe versions of `effect` and `mysql2` in `overrides`. Remove them when Prisma 7 uses safe versions itself | `backend/package.json` | test | fixed in #701 |
| 10 | Paying by Chapa again after a pass has ended fails. The old subscription keeps the status `active`, and the database allows only one such row per user | The user paid but gets no pass. Only matters when Chapa is switched on. The new CBE and Telebirr code handles this: `startOrExtendPass` in `subscription.service.ts` | `payment-settlement.service.ts` | reading (a test showed it in the new code) | fixed in #699 |
| 11 | When Mailjet refuses an email, `emailProvider.send` does not throw. Only the reminder job checks the new `delivered: false` answer | After a failed sign-up, reset or payment email, the app logs it as sent and tells the user it was sent. The `EmailLog` row is right | The other send functions in `email.service.ts` | reading | fixed in #699 |
| 12 | The Mailjet call has no timeout | If Mailjet hangs, the request that sends the email hangs too, for example a payment check | `integrations/mailjet.ts` | reading | fixed in #699 |
| 13 | The ticket `react-fix-stale-state` asks to repair a failing test, but the starter has no such component and no failing test. A failing test in the starter would also break CI for every other ticket | The student cannot do the ticket as written | `react-fix-stale-state.template.ts` | reading | fixed in #699 |
| 14 | The ticket `node-error-middleware` asks for a central error handler, but the Express starter already has one | Most of the ticket is done before the student starts | `node-error-middleware.template.ts`, `starterMustNotContain` | reading | fixed in #699 |
| 15 | Some new tickets point to folders that the starters do not have: `src/middlewares/` (it is `src/middleware/`) and `app/` in Django (it is `core/`) | The student looks for files in the wrong place | `touchedFilesHint` in the tier 2 and 3 templates | reading | fixed in #699 |
| 16 | The React starter has no server, but some tickets ask to load data from an API | The student can test with a fake `fetch`, but sees no data in the browser | React starter | reading | fixed in #699 |
| 17 | When GitHub refuses to create a repository or branch, its own error text is shown to the user | Confusing text. Rate limits are already fixed | `createStarterRepository`, `createTicketBranch` | reading | fixed in #699 |
| 18 | When a student retries after failed CI, the new code is judged with the pull request text from the first try. This followed the first version of decision D-6 | A student who improves the description before the retry gets no credit for it | `retrySubmission` | reading | fixed in #702 |
| 19 | Starting a Chapa checkout did not need a verified email. The docs say it does | Only matters when Chapa is switched on | `subscription.routes.ts` | reading | fixed in #699 |
| 20 | Request logs kept the full address, with the GitHub login code and the text of an admin's user search | Private data in the logs | `app.ts` | reading | fixed in #699 |
| 21 | A null character in the reason or note of a payment review gave a 500 | An admin sees "Internal server error" | `payment.validators.ts` | test | fixed in #699 |
| 22 | Paying by Chapa during a live pass took the money but added no time | The user paid for nothing. Only matters when Chapa is switched on | `payment-settlement.service.ts` | test | fixed in #699 |
| 23 | The job secret was written to the request logs, and could reach Sentry | Anyone who can read the logs can start the jobs. **If a real `JOB_SECRET` was used with the old code, change it** | `logger.ts`, `sentry.ts` | test (end-to-end run) | fixed in #699 |
| 24 | `grant-admin` and `remove-guest` did not say why they failed, and the `npm run` commands did not exist | A maintainer cannot see what is wrong | `src/scripts` | test (end-to-end run) | fixed in #699 |
| 25 | A submission waited forever when the CI webhook got lost or the server stopped during the evaluation | The student could not retry and could not abandon the ticket | `submission.service.ts` | reading | fixed in #703 |
| 26 | The CI webhook and our own check at the same moment evaluated the work twice | Double cost for the AI | `submission-pipeline.ts` | reading | fixed in #703 |
| 27 | The Terms, Privacy and Contact pages showed support@worksim.com | Nobody on the team confirmed that this address is ours | Frontend | reading | fixed in #703 |

## Small

| # | Problem | Effect | Where | Found by | Status |
|---|---|---|---|---|---|
| 6 | `Evaluation.promptVersion` is a number. The doc says text, up to 20 characters | Versions like `v2-short` cannot be stored | `schema.prisma` | reading | fixed in #699 |
| 7 | Concept names are made from their IDs | Some read badly, for example `views urls` | `ticket-templates/concepts.ts` | reading | fixed in #699 |
| 8 | The frontend has no `/admin` page | The page half of journey TC-160 is marked `fixme` | Frontend | test | fixed in #711 |

## Setup notes (not bugs)

- Production does not start without `JOB_SECRET`, the Mailjet keys and `VERIFY_ET_API_KEY`. `VERIFY_ET_API_KEY` is not needed when `PAYMENT_VERIFIER=manual_only`.
- The daily jobs workflow needs the repository secrets `API_BASE_URL` and `JOB_SECRET`. Without them it fails every day once it is on `main`.
- Repositories that students created before the starter changes (#462, #463, #464) keep the old starter. Tickets that need the new parts do not fit them.
- If `PAYMENT_CHAPA_ENABLED` is off, Chapa webhooks get 404 too. Do not switch it off while Chapa payments are still open.
- The Vercel check fails on #673 and #674 because of a limit of the Hobby plan, not because of the code.
- Verify.ET needs `VERIFY_ET_API_KEY`, credits on the account, and our CBE account with all 13 digits. Nobody has made a real call yet: see the staging check in `docs/verify-et.md` (#527).
