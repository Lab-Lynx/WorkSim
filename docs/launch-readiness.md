# Launch readiness

The working record for doc 17 §17.11 to §17.13 (issue #528). Fill in the empty cells as each check is done. Do not put secret values here.

Status words: **Done** (checked, result written down), **Open** (nobody has done it yet), **Finding** (checked, needs a fix or a decision).

## 1. Security pass (#531)

| Check | Status | Result |
|---|---|---|
| `npm audit`, frontend (TC-172) | Done, 2026-12-23 | 43 advisories before, 0 after |
| `npm audit`, backend (TC-172) | Finding, 2026-12-23 | 31 before, 4 left. See below |
| API response headers (TC-174) | Done, 2026-12-23 | HSTS, CSP, content type, frame and referrer headers were already set. `Permissions-Policy` was missing and is now added. `security-headers.test.ts` checks them all |
| Frontend host headers (TC-174) | Open | Must be checked on the real host. The API headers do not apply if the frontend is hosted separately |
| Secret scan of git history (TC-171) | See PR #674 | |
| Secrets only in host settings (TC-175) | Open | Needs access to the host and the GitHub OAuth app |
| OWASP ZAP baseline (TC-173) | Open | Needs a staging URL. Command below |

### Backend advisories that are left

All 4 come from the `prisma` command line package: `effect` and `mysql2`, plus `@prisma/config` and `prisma`, which contain them. The only fix offered is Prisma 8, a major upgrade.

- `mysql2` is a MySQL driver. WorkSim uses PostgreSQL.
- `effect` is loaded by the Prisma command line for its config file, not by our request handling.

So the risk today is low. Plan the Prisma 8 upgrade as its own task.

### Finding: `trust proxy` is not set

Doc 12 (WP-02, D-P19) says this fix ships in its own PR, but no branch has it. Behind the host's proxy, Express sees the proxy's address for every visitor, so all visitors share one rate limit. One busy user could block sign-up and login for everyone. Fix this before launch, and set the number of proxies to match the real host.

### Run the ZAP baseline

```bash
docker run --rm -v "$PWD:/zap/wrk" ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t https://<staging-host> -r zap-report.html
```

## 2. Email delivery (#532, TC-182)

Send each email to a real inbox. Write Inbox, Spam or Missing.

| Email | Gmail | Outlook | Yahoo |
|---|---|---|---|
| Verification | | | |
| Password reset | | | |
| Payment result | | | |

| Mailjet check | Result |
|---|---|
| SPF passes | |
| DKIM passes | |

## 3. Hosting decision (#533, Q-33)

`render.yaml` uses the free plan. Free services sleep when idle, and the next request waits for a cold start. A payment check has only 8 seconds (`VERIFY_ET_TIMEOUT_MS`), and payment webhooks and scheduled jobs also need the server awake.

Measure a cold start after the service has been idle long enough to sleep:

```bash
curl -s -o /dev/null -w '%{time_total}\n' https://<api-host>/health
```

| Question | Answer |
|---|---|
| Cold start, 3 measurements | |
| Plan chosen | |
| Monthly cost | |
| Date of upgrade (before real users pay) | |
| Decided by | |

## 4. Backups and restore test (#534)

1. Turn on daily backups at the database host.
2. Restore the newest backup into a new, empty database. Never restore over production.
3. In the restored database, run `npx prisma migrate status` and compare the row counts of `User`, `Ticket`, `Submission` and `Payment`.
4. Delete the restored copy. It holds personal data.

| Backups on since | Restore tested on | Time taken | Done by |
|---|---|---|---|
| | | | |

## 5. Alerts (#534)

| Alert on | Suggested first threshold | Set up | Owner |
|---|---|---|---|
| Failed payment checks | 3 in 1 hour | | |
| Failed emails | 5 in 1 hour, or 180 sent in a day | | |
| Failed evaluations | 3 in 1 hour | | |
| Stuck submissions | any one processing over 15 minutes | | |

## 6. Rollback (#534)

**Person in charge:** _name needed before launch_

1. In the host dashboard, redeploy the last good version of the backend, then the frontend.
2. Check `/health`, then log in with a test account and open a ticket.
3. **Do not undo database migrations.** They only add things, so older code keeps working. Fix a bad migration with a new one (doc 14 §14.4).
4. If payments are affected, turn off payment methods first, so nobody pays into a broken flow.
5. Write down what happened, and revert the bad commit through a normal pull request.

## 7. Release day checklist (doc 17 §17.13)

- [ ] All Must tests pass in CI. Open failures have owners
- [ ] Production settings are filled. Chapa is off
- [ ] All migrations ran, and the hand-written SQL rules exist in the database
- [ ] One admin account was created with the script, and logged
- [ ] The guest account and its settings are gone
- [ ] The landing page price equals `PASS_PRICE_ETB`
- [ ] Every testimonial has a recorded permission. The rank claim has an official link
- [ ] Terms, Privacy and Refund pages are published
- [ ] The scheduler for EP-56 and EP-58 runs, and a test run was seen in the logs
- [ ] Backups are on and one restore was tested (section 4)
- [ ] Alerts are on (section 5)
- [ ] A rollback person is named (section 6)
- [ ] The git history scan is done and the repo is private
- [ ] `trust proxy` is set (section 1)
