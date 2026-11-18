# Secret scan record (D-P14 / TC-171 / doc 17 §17.11)

**Status:** DRAFT. Items marked `TO CONFIRM` must be filled in before sign-off.
No secret values appear in this file.

## Summary

- Scan date: 2026-11-17
- Result: **No live secrets found in the history of WorkSim or the four related repositories. No rotation required.**
- Performed by: Tsion Shimelis (@TsiOnshime)

## 1. Repository visibility

| Repository | Visibility | Notes |
|---|---|---|
| Lab-Lynx/WorkSim | Private | Switched on 2026-11-17. No forks existed at the time. |
| react_starter_template | Public (intentional) | Users generate their practice repos from it using their own GitHub token, so it must be readable. |
| django_starter_template | Public (intentional) | Same. |
| express-starter-template | Public (intentional) | Same. |
| ui_ux_refactor_skill | Public (intentional) | Not referenced by the application. Scan was clean. |

"Template repository" setting confirmed on the three starter templates: yes.

## 2. Method

- Tools: gitleaks 8.30.1, trufflehog 3.99.9 (verification enabled; results `verified,unknown`).
- Scope: `git clone --mirror` of each repository (all branches, tags and refs), scanned in full.
- Extra manual checks on WorkSim: history search for `.env`, `.pem` and `.key` files, and for assignments of real-looking values to the project's secret variable names.
- GitHub search on the repository for key prefixes (see section 5).

## 3. Results

| Repository | Commits (non-merge) | gitleaks | trufflehog (verified / unverified) |
|---|---|---|---|
| WorkSim | 489 (267) | 5 findings, all false positives | 0 / 4, all false positives |
| react_starter_template | 1 (1) | 0 | 0 / 0 |
| django_starter_template | 1 (1) | 0 | 0 / 0 |
| express-starter-template | 2 (2) | 0 | 0 / 0 |
| ui_ux_refactor_skill | 1 (1) | 0 | 0 / 0 |

Coverage note (WorkSim): gitleaks scanned 264 commits. 267 non-merge commits minus 4 that add no lines leaves 263, so every commit containing added text was scanned.

### WorkSim false positives

All are test fixtures. The gitleaks fingerprints are listed in `.gitleaksignore`.

| Tool | Rule | File | Explanation |
|---|---|---|---|
| gitleaks | github-oauth (3 commits) | backend/tests/lib/encryption/github-token.test.ts | GitHub-style test token. Checked against the GitHub API: HTTP 401, so not valid. The three hits share the same entropy value, indicating the same string. |
| gitleaks | generic-api-key | backend/tests/services/email.service.test.ts | Placeholder `rawtok-12345`. |
| gitleaks | generic-api-key | backend/tests/integrations/groq.test.ts | Placeholder `sentinel-groq-key-xyz-12345`. |
| trufflehog | Postgres (x4, unverified) | backend/tests/config/db-guard.test.ts, backend/tests/helpers/factories-and-fakes.test.ts | Connection strings used to test the database guard. Hosts are `localhost`, `127.0.0.1`, `db.example.com`, the Docker service name `postgres`, and `db.production.internal`. The last one is used in a test that asserts `assertSafeTestDatabaseUrl` rejects it (`toThrow(UnsafeTestDatabaseError)`), so it is a deliberate unsafe-URL fixture. |

Manual checks: only `backend/.env.example` and `frontend/.env.example` were ever committed as env files, and they contain placeholders. No real-looking assignments to secret variable names were found.

## 4. Rotation

No real secret was found, so no Gemini, Groq, Chapa, GitHub OAuth, JWT, encryption-key or database secret was rotated as a result of this scan.

## 5. Outside git

| Check | Result |
|---|---|
| GitHub search `gsk` | Matched only package integrity hashes in a package-lock.json (random base64 text). No Groq keys. |
| GitHub search `CHASECK` | Matched only the placeholder `CHASECK_TEST-fake` in a test. |
| GitHub search `AIza`, `ghp_`, `postgres://`, and `gsk_` (with underscore) | TO CONFIRM |
| GitHub Actions logs checked for printed keys | TO CONFIRM |
| Site works after switching to private (checked by interacting with the deployed site) | Yes |
| Render: latest deploy succeeded after going private, repo still connected; Render logs and Sentry checked for printed keys | Delegated to the Render account owner. TO CONFIRM |

## 6. Follow-ups (not part of this task)

- Add gitleaks to CI or a pre-commit hook so new leaks are caught early.
- Confirm that the `GITHUB_REQUESTED_SCOPE` in `render.yaml` is enough for creating private repositories from a template.
