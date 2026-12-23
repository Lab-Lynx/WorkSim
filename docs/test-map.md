# Test map

Which test file names which case (TC) of [doc 17](./work-simulator-test-plan-product-phase.md). Made by `node docs/scripts/tc-map.mjs`. Do not edit it by hand.

A number here means the test file **names** the case. It does not prove that the whole case is tested. A case without a number can still be tested under another name.

- Cases: 176
- Named in a test: 137
- Not named in any test: 27
- Manual: 12

## Test files

| File | Cases |
|---|---|
| `backend/tests/config/env.test.ts` | TC-03 |
| `backend/tests/controllers/auth.controller.test.ts` | TC-01, TC-02 |
| `backend/tests/controllers/subscription.controller.test.ts` | TC-66 |
| `backend/tests/controllers/user.controller.test.ts` | TC-11 |
| `backend/tests/controllers/webhook.controller.test.ts` | TC-66 |
| `backend/tests/integration/admin-overview.integration.test.ts` | TC-82, TC-83, TC-84, TC-85, TC-86, TC-181 |
| `backend/tests/integration/admin.integration.test.ts` | TC-73, TC-74, TC-76, TC-77, TC-78, TC-79, TC-80, TC-81, TC-165, TC-166, TC-167, TC-170 |
| `backend/tests/integration/auth.integration.test.ts` | TC-01, TC-02, TC-03, TC-04, TC-05, TC-06, TC-07, TC-08, TC-09, TC-10, TC-11, TC-167 |
| `backend/tests/integration/certificates.integration.test.ts` | TC-81, TC-125, TC-126, TC-127, TC-128, TC-129, TC-130, TC-131, TC-132, TC-133, TC-134, TC-135, TC-136, TC-137, TC-138, TC-139, TC-140, TC-141, TC-142, TC-162, TC-165, TC-169 |
| `backend/tests/integration/endpoint-gates.integration.test.ts` | TC-17, TC-65, TC-73, TC-133 |
| `backend/tests/integration/feedback.integration.test.ts` | TC-165 |
| `backend/tests/integration/jobs.integration.test.ts` | TC-61, TC-62, TC-63, TC-64, TC-65, TC-88 |
| `backend/tests/integration/payments.integration.test.ts` | TC-27, TC-28, TC-29, TC-30, TC-31, TC-32, TC-33, TC-34, TC-35, TC-36, TC-37, TC-38, TC-39, TC-40, TC-41, TC-42, TC-43, TC-44, TC-45, TC-46, TC-47, TC-48, TC-49, TC-50, TC-51, TC-52, TC-53, TC-54, TC-55, TC-56, TC-57, TC-58, TC-59, TC-60, TC-67, TC-68, TC-165, TC-168 |
| `backend/tests/integration/product-phase-routes.test.ts` | TC-01, TC-02, TC-11 |
| `backend/tests/integration/security.integration.test.ts` | TC-42, TC-162, TC-163, TC-164, TC-165, TC-166, TC-167, TC-168, TC-169 |
| `backend/tests/integration/submission-pipeline.integration.test.ts` | TC-120 |
| `backend/tests/integration/ticket-lifecycle.integration.test.ts` | TC-16 |
| `backend/tests/integrations/gemini.test.ts` | TC-106, TC-123 |
| `backend/tests/integrations/groq.test.ts` | TC-108 |
| `backend/tests/integrations/mailjet.test.ts` | TC-12, TC-13, TC-14, TC-15 |
| `backend/tests/integrations/payments/verifier-runner.test.ts` | TC-48, TC-49, TC-56 |
| `backend/tests/integrations/verify-et.test.ts` | TC-54, TC-55, TC-56 |
| `backend/tests/lib/ai/untrusted-text.test.ts` | TC-115, TC-116, TC-117, TC-118 |
| `backend/tests/lib/scoring/communication.test.ts` | TC-109, TC-110, TC-111, TC-112, TC-113, TC-114 |
| `backend/tests/middlewares/admin.middleware.test.ts` | TC-73, TC-74 |
| `backend/tests/middlewares/auth.middleware.test.ts` | TC-167 |
| `backend/tests/middlewares/job.middleware.test.ts` | TC-65 |
| `backend/tests/middlewares/verified.middleware.test.ts` | TC-16, TC-17, TC-18, TC-19 |
| `backend/tests/scripts/remove-guest.test.ts` | TC-05, TC-06, TC-07 |
| `backend/tests/serializers/payment.serializer.test.ts` | TC-68 |
| `backend/tests/services/admin-users.service.test.ts` | TC-80 |
| `backend/tests/services/ai-usage.service.test.ts` | TC-87 |
| `backend/tests/services/audit-read.service.test.ts` | TC-77 |
| `backend/tests/services/audit.service.test.ts` | TC-76, TC-77 |
| `backend/tests/services/auth.service.test.ts` | TC-15, TC-20, TC-21 |
| `backend/tests/services/certificate.service.test.ts` | TC-128 |
| `backend/tests/services/email-log.service.test.ts` | TC-13, TC-23 |
| `backend/tests/services/email.service.test.ts` | TC-26 |
| `backend/tests/services/evaluation.service.test.ts` | TC-115, TC-116, TC-119, TC-121 |
| `backend/tests/services/mentor.service.test.ts` | TC-123 |
| `backend/tests/services/payment-intent.service.test.ts` | TC-28, TC-32 |
| `backend/tests/services/payment-lookup.service.test.ts` | TC-41 |
| `backend/tests/services/ticket-generation.service.test.ts` | TC-98, TC-99, TC-100, TC-101, TC-102, TC-103, TC-106 |
| `backend/tests/services/ticket.service.test.ts` | TC-104 |
| `backend/tests/services/user.service.test.ts` | TC-11 |
| `backend/tests/ticket-templates/concepts.test.ts` | TC-93, TC-94 |
| `backend/tests/ticket-templates/index.test.ts` | TC-92, TC-93, TC-94, TC-95, TC-97 |
| `backend/tests/ticket-templates/starter-manifest.test.ts` | TC-96 |
| `backend/tests/validators/auth.validators.test.ts` | TC-08 |
| `backend/tests/validators/certificate.validators.test.ts` | TC-135 |
| `backend/tests/validators/payment.validators.test.ts` | TC-165 |

## Not named in any test

| TC | Level | Case |
|---|---|---|
| TC-22 | integration | A used verification link shows "already verified"; an expired link returns the expired response |
| TC-24 | component | The verify banner shows for unverified users and disappears after verification |
| TC-25 | component | Buttons that need verification are disabled with a reason |
| TC-69 | component | Billing page renders each state in 16.6 from mocked responses |
| TC-70 | component | Each error code shows the message in 16.6 |
| TC-71 | component | The verify button is disabled while a request is running and after success |
| TC-75 | integration | Register and profile update cannot set `role` |
| TC-89 | component | Admin pages render the tables, filters and dialogs; Reject needs a reason |
| TC-90 | component | Normal users do not see the admin menu |
| TC-91 | component | The overview refreshes every 30 seconds and pauses when the tab is hidden |
| TC-105 | integration | The limit of 3 tickets per day still applies |
| TC-107 | component | The ticket page shows tier, concepts and the "why it matters" line |
| TC-122 | component | The ticket page shows the communication panel after both reviews |
| TC-143 | component | Public page renders the disclaimer and handles a revoked state |
| TC-144 | component | The progress page shows the right missing text; the claim dialog validates the name |
| TC-145 | component | The display name is escaped on the public page (a name with HTML shows as text) |
| TC-147 | component | A testimonial with `permission.given` false is not rendered |
| TC-148 | component | A testimonial renders its quote exactly as stored |
| TC-149 | component | With no stories in the content file, the stories section is not rendered |
| TC-150 | component | Landing has all sections in order, footer links to Terms, Privacy, Refunds and the support email |
| TC-151 | component | All explainers EX-01 to EX-08 render on PG-15 and open as popovers on the ticket page, usable with a keyboard |
| TC-152 | component | The onboarding checklist shows the right step as complete and hides when all four are done |
| TC-153 | component | The feedback dialog validates length and shows a thank-you |
| TC-154 | component | Legal pages render and the register checkbox links to them |
| TC-155 | component | Voxide: read-only actions exist for payment status and certificate progress; there are no actions that pay, verify, claim or use admin |
| TC-176 | component | axe finds no serious or critical issue on landing, login, register, dashboard, ticket, billing, certificate, public certificate and admin overview |
| TC-180 | integration | Payment verify p95 under 10 seconds with a slow fake (timeout at 8 seconds) |

## Manual cases

TC-72, TC-124, TC-146, TC-171, TC-172, TC-173, TC-174, TC-175, TC-177, TC-178, TC-179, TC-182
