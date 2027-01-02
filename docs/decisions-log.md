# Work Simulator — Decisions Log

Not part of the numbered doc series (1–11). One row per team decision applied after the docs audit. The "why" lives here so the series docs stay free of audit meta-commentary.

| ID | Decision (one line) | Doc(s) changed |
|---|---|---|
| D-01 | Email verification blocks starting checkout (Q-04 closed; Doc 6 A-39 corrected) | 2, 3, 4, 5, 6, 8, 9, 10 |
| D-02 | No un-cancel / no `canceling` status; cancel → `canceled` immediately; re-subscribe via EP-13 after lapse | 3 |
| D-03 | No grace period; access ends at `currentPeriodEnd` (Q-07 closed on same basis as Q-01) | 5 |
| D-04 | Mentor available during `submitted_v1` revision phase (Q-10c closed) | 2, 5, 6, 8, 9, 10, 11 |
| D-05 | Django is a full V1 starter template alongside React and Node/Express | 1, 2, 4, 5, 6, 7, 8, 9, 10 |
| D-06 | Ticket-content generation uses Gemini (confirmed; remove "assumed" hedges) | 2, 8 |
| D-07 | Voxide = mandated external voice-command layer, sequenced after V1 (V2), not a V1 build task | 1, 2, 4, 5, 6, 7 |
| D-08 | Chapa renewals are platform-triggered (7-day reminder + charge at period end); `renewalReminderSentAt`; Q-05 ref half stays open | 4, 5, 7, 8, 9 |
| D-09 | GitHub scope includes `write:repo_hook`; register `workflow_run` webhook in EP-22 after repo create (Q-08 closed) | 2, 5, 8, 9 |
| D-10 | Registration logs the user in (matches built auth + UC-01); EP-01 was wrong | 5, 6, 10, 11 |
| D-11 | Already-used verification link → soft "already verified" 200, not 410 (UC-02 correct) | 5, 6, 8, 9, 10 |
| D-12 | Password reset revokes all other active sessions (Q-11 closed; UC-05 correct) | 5, 8, 9 |
| D-13 | Repo name collision → 409 only, no auto-suffix (UC-18 corrected to match EP-22) | 3 |
| D-14 | No AI fallback ticket content on Gemini failure — hard-fail/retry (UC-19 corrected) | 3 |
| D-15 | Mentor replies are single JSON, not streaming (NFR wording fixed) | 2 |
| D-16 | Doc 8 file/module names win; Doc 7 rewritten to match; serializers folder named; payment.controller test added | 7, 8, 9 |
| D-17 | Env var is `CLIENT_URL`, not `FRONTEND_URL` | 7, 10 |
| D-18 | Doc 7 §7.1.1 filenames match real repo files | 7 |
| D-19 | FR-33 printed state machine drops `scored`; score on Evaluation | 2 |
| D-20 | Frontend FLS = Doc 10, frontend test plan = Doc 11 (headers + citations) | 6, 7, 10, 11 |
| D-21 | Replace Linked Use Case placeholders with real UC-## IDs | 2, 5, 6 |
| D-22 | UC-19 main flow gets explicit "Start working" / EP-26 step | 3, 5 |
| D-23 | Fix wrong EP numbers on frontend hooks in Doc 11 (and Doc 10 if present) | 10, 11 |
| D-24 | Abandon dialog copy: marked abandoned, not "reset" | 6 |
| D-25 | DB↔API score field rename is intentional serializer mapping; add mapping test | 4, 5, 9 |
| D-26 | Doc 2 prose uses enum value `past_due` | 2 |
| D-27 | Add Doc 10's ten proposed frontend helper files to Doc 7 | 7 |
| D-28 | FR-15 lists full "+ Sub" gate matching Doc 5 | 2 |
| D-29 | WCAG 2.1 AA is design target, not blocking V1 ship gate | 6 |
| D-30 | Doc 1 §1.4 V1 loop opens with email+password, verification, GitHub, then subscription | 1 |
| D-31 | FR-33 needs no dedicated UC beyond UC-19 / UC-25 / UC-26 (via D-22) | 3 |
| D-32 | Add `payment.controller.test.ts` (Doc 9) and individual auth-hook rows (Doc 11 §9.1) | 9, 11 |
| D-33 | Doc 9 notes real Postgres required for integration tests; CI workflow gap flagged for team | 9 |
| D-34 | Q-19/A-57 template audit: React Router data router is `frontend/src/routes/index.tsx`, App entry is `frontend/src/main.tsx` → `frontend/src/App.tsx`, QueryClient is `frontend/src/lib/queryClient.ts` provided by `App`, HTTP client is Axios in `frontend/src/lib/axios.ts`, API env is `VITE_API_URL` with `/api/v1` included, and only Button/Card shadcn primitives exist initially | 10, 11 |
| D-35 | Keep the GitHub OAuth App for the product phase and look at a GitHub App later (closes Q-28; issue #461 calls this D-14, a number this log already uses). Reasons and settings: `docs/github-oauth-app.md` | 12, 17 |

## Product Phase (added 2026-12-23)

**Docs 12 to 19 added for the Product Phase.** This table is copied from doc 12 §12.2. Changes from older docs are in doc 12 §12.3.

| ID | Decision | Notes |
|---|---|---|
| D-P01 | Payment verification uses **Verify.ET**. Jami is rejected (7% fee). Chapa stays in the code but is switched off until the team has a business registration. | Chapa needs business registration documents. |
| D-P02 | Price: **450 ETB per 30-day pass**. The first **3 tickets stay free**. | Test the price in user research (Q-32). |
| D-P03 | Launch payment methods: **CBE and Telebirr**. The receiving accounts are environment variables. | See doc 14 for the names. |
| D-P04 | The "subscription" becomes a **pass**. No auto-renewal. The old renewal job becomes a **reminder email 7 days before the pass ends**. | Closes the long-open renewal gap (D-08 of the earlier log). |
| D-P05 | Email uses **Mailjet** (free tier). The app counts emails per day and warns at 180. | The free tier has a hard daily limit. |
| D-P06 | **Verified email is required** to get a ticket, to pay, and to claim a certificate. Browsing stays open. | Replaces the paused check. Resolves Q-04. |
| D-P07 | **Guest login is removed completely**: button, endpoints, settings and the demo account. | |
| D-P08 | Ticket difficulty is **concept based**, not file-count based. Concepts sit on a 3-level ladder per stack. | See doc 15. |
| D-P09 | At least **6 templates per stack** (2 per tier). Selection rule in doc 15. Resolves Q-09. | |
| D-P10 | Communication is scored **inside the existing 15%** category. Weights do not change. | |
| D-P11 | Certificate: **10 scored tasks, average of all scored tasks at least 70%**, with at least 2 Tier-1, 3 Tier-2 and 3 Tier-3 tasks among them. Tasks from every track count together, only the best attempt per template counts, abandoned tasks ignored, verified email, one per user. | |
| D-P12 | **Admin** is a role granted by a script, every admin write is in an **audit log**, metrics refresh about every 30 seconds. | |
| D-P13 | Landing content lives in **one typed file in code**. No CMS. | |
| D-P14 | The GitHub repository is **private** from now on. The git history is scanned for secrets once. | The repo was public during judging. |
| D-P17 | New endpoints can return a machine-readable **`code`** in the error envelope. Old endpoints are unchanged. | Needed because 403 and 409 now mean several things. |
| D-P18 | Voxide never performs payment actions. Read-only actions may be added. | Money needs a deliberate click. |
| D-P19 | The Render proxy fix (`trust proxy`) ships in its own PR. | Listed here for completeness. |
| D-P20 | The video guide is **optional** (Could). It is recorded after the redesign. | |
| D-P21 | Marketing starts with a **closed beta**. No code work. | |

### Decided at the end of the backend work (2026-12-23)

| ID | Decision | Notes |
|---|---|---|
| D-36 | A revoked certificate stays revoked. Nobody can re-issue it, also not an admin | Changes FR-96 |
| D-37 | A final score of 90 or more is "high" for the admin hint. The hint shows only when there are also no mentor messages and a very short PR text | `HIGH_FINAL_SCORE`. It never blocks a user or changes a score |
| D-38 | The failure rate of payment checks counts only checks that Verify.ET could not do. A wrong reference or a low amount is the user's mistake | Doc 14 §14.8. With `PAYMENT_VERIFIER=manual_only` it is always 1 |
| D-39 | Stay on Prisma 7. Prisma 8 is a new product without `@prisma/client`, so an update means rewriting every query and the migrations | Tested on 2026-12-23. Safe versions of `effect` and `mysql2` are set in `overrides` |
| D-40 | A submission that waits more than 30 minutes for CI or feedback fails, so the student can retry. Before that, we ask GitHub for the result at most once a minute | `SUBMISSION_CI_TIMEOUT_MS`. Closes Q-13 |
| D-41 | A user with a starter repository can only connect the GitHub account that owns it | The callback gives `reason=account_mismatch`. Closes Q-03 |
| D-42 | When the user presses Cancel on GitHub, the callback gives `reason=access_denied` | Closes Q-16 |
| D-43 | No receipt image upload (FR-69, EP-39) | Closes Q-22 |
| D-44 | Mentor limits stay: 20 messages per ticket in 24 hours, 4,000 characters each. The code change of a submission can be 1 MB at most, a bigger one is refused | Closes Q-10 and Q-06 |
| D-45 | GitHub Actions runs the daily jobs | Closes Q-26 |
| D-46 | Start with the free plans: Verify.ET (200 credits per cycle) and Render. Without credits, every payment goes to admin review | Closes Q-33 |
| D-47 | The price stays 450 ETB for now | Closes Q-32 |
| D-48 | Support address for now: worksim.support@gmail.com | `SUPPORT_EMAIL`, and `app.config.ts` in the frontend. Closes Q-18 |

### Decisions named in the Product Phase issues

The GitHub issues also use the numbers D-1 to D-22. **They are not the same as D-01 to D-22 at the top of this file.** For example, issue D-14 is the OAuth App, but D-14 above is about ticket content. To avoid mistakes they are written here as `PD-`.

Only the ones below are explained in an issue. The owner is the person assigned to that issue.

| ID | Issue number | Decision | Owner | Issue |
|---|---|---|---|---|
| PD-1 | D-1 | Read the Verify.ET docs, then decide go or no-go. Result: go, after the staging check ([verify-et.md](./verify-et.md)) | TsiOnshime | #432 |
| PD-3 | D-3 | New setting `PAYMENT_VERIFIER`. `manual_only` sends every payment to admin review | Messibre | #383 |
| PD-4 | D-4 | A daily GitHub Actions workflow calls the two job endpoints | TsiOnshime | #454 |
| PD-6 | D-6 | Save the PR title, text and commits when the student submits. **Changed on 2026-12-23:** a retry after failed CI reads and saves them again, together with the new code. A retry after an evaluator error uses the saved copy, because the student changed nothing | TsiOnshime | #491, #497 |
| PD-9 | D-9 | `/` is the landing page for visitors. Logged-in users go to `/dashboard` | fenet-as | #656 |
| PD-11 | D-11 | The user object has `termsAcceptedAt` and `termsVersion` | Messibre | #476 |
| PD-14 | D-14 | Keep the GitHub OAuth App for this phase. Same as D-35 above | TsiOnshime | #461 |

**Text lost:** D-5, D-20 and D-21 are named in issues #465 and #467, but without their text. D-2, D-7, D-8, D-10, D-12, D-13, D-15 to D-19 and D-22 are not in any issue or doc. For these numbers the code and docs 12 to 19 are correct.

## Q-19 / A-57 Template Setup Findings

Written findings for Q-19/A-57, verified against the current frontend template before phase 3:

- **App and router:** `frontend/src/main.tsx` is the React entry and renders `frontend/src/App.tsx`. `frontend/src/routes/index.tsx` creates and exports a `createBrowserRouter` data-router object. It exposes imperative `router.navigate(...)`, so session-expiry handling can navigate through the router object without a module-level navigate setter.
- **QueryClient:** `@tanstack/react-query` `5.101.2` is installed. The singleton is created in `frontend/src/lib/queryClient.ts` and provided by `QueryClientProvider` in `frontend/src/App.tsx`.
- **HTTP client and API URL:** Axios `1.18.1` is the existing client in `frontend/src/lib/axios.ts`. The single public API-base variable is `VITE_API_URL`, validated in `frontend/src/config/env.ts` and used directly as Axios `baseURL`. The checked `.env` and `.env.example` values are `http://localhost:3000/api/v1`. `API_BASE_PATH` is therefore verified as the conceptual path `/api/v1`, not a second environment variable. Phase 3 `client.ts` should preserve this convention and must not introduce another public API URL variable.
- **Existing shadcn primitives:** `frontend/src/components/ui/` currently contains only `button.tsx` and `card.tsx`.
- **Primitives needed by the specs:** `alert`, `alert-dialog`, `badge`, `dropdown-menu`, `input`, `label`, `progress`, `radio-group`, `sheet`, `skeleton`, `sonner` (toast), `table`, `tabs`, and `textarea`. These should be added with the shadcn CLI as each feature needs them and kept unmodified.
