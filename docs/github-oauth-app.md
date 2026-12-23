# GitHub OAuth App: settings and policy

WorkSim uses a GitHub **OAuth App** to create the student's repository, create ticket branches and read pull requests. This page says why, how to set it up, and what to check before launch (WP-15, Q-28, TC-175).

## Decision (D-35): keep the OAuth App for this phase

| | OAuth App (now) | GitHub App (maybe later) |
|---|---|---|
| Access | The `repo` scope covers **all** repositories of the user | The user picks repositories, with small permissions |
| Token | Works until it is revoked | Short-lived, must be refreshed |
| Work needed | None, it works today | New install flow, token refresh, new webhooks, and every connected user must connect again |

We keep the OAuth App because a change before launch is a risk for the core loop, and it gives the user nothing new. The price is wide access, so:

- Tokens are encrypted in the database and never logged.
- The connect page must say what we ask for and why.
- A student who worries about their private repositories can use a separate GitHub account.

Look at this again after launch, or earlier if an organization or a user refuses the `repo` scope.

## Settings

This app is only for the repository. "Sign in with GitHub" has its own app: [social-sign-in.md](social-sign-in.md).

An OAuth App has only one callback URL, so make **one app for staging and one for production**. Never share a client secret between them.

| Setting in GitHub | Value |
|---|---|
| Owner | The Lab-Lynx organization, not a personal account |
| Homepage URL | The frontend address |
| Authorization callback URL | Exactly the value of `GITHUB_CALLBACK_URL` |
| Device flow | Off |

| Backend variable | Value |
|---|---|
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | From that app |
| `GITHUB_CALLBACK_URL` | `https://<api>/api/v1/github/callback` |
| `GITHUB_REQUESTED_SCOPE` | `repo,write:repo_hook` (the default) |
| `GITHUB_WEBHOOK_SECRET` | A long random value, different for staging and production |
| `GITHUB_TOKEN_ENCRYPTION_KEY` | Different for staging and production. If it changes, every user must connect again |

**Scopes.** `repo` creates the private repository, creates branches and reads pull requests. `write:repo_hook` adds the webhook that tells us when CI is done. The backend refuses a connection when GitHub returns other scopes.

## Rate limits

| Limit | Value | What it means for us |
|---|---|---|
| Normal | 5,000 requests per hour for each user | One submission uses about 6 to 8 requests |
| Secondary | GitHub limits fast bursts, mostly writes | Creating a repository and a branch are single writes |

The limit belongs to the user, not to WorkSim, so one user cannot block another. Other tools that use the same GitHub account share it.

Source: [GitHub REST API rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api). Check the numbers again before launch.

## What the user sees when GitHub fails

| Problem | Answer | Message |
|---|---|---|
| Rate limit | 502, try again | GitHub is limiting requests right now. Wait a few minutes and try again |
| No access, repository deleted, or an organization blocks the app | 502, try again | GitHub did not let us read your repository. Check that it still exists and that WorkSim has access, then try again |
| Token revoked | 403 | Your GitHub connection is no longer valid. Reconnect GitHub to continue |
| GitHub is down or too slow | 502, try again | Could not read your pull request from GitHub, please try again |

The original text from GitHub goes to our log only. Nothing is saved when a submission fails this way, so the user can press submit again.

## Checklist before launch (a person must do this)

- [ ] Two OAuth Apps exist, and both belong to the organization
- [ ] The callback URL of each app is the same as `GITHUB_CALLBACK_URL` on its server
- [ ] Both secrets are only in the settings of the host, not in the repository or a chat
- [ ] Staging: connect, create a repository, submit a pull request, and see the webhook arrive (repository → Settings → Webhooks → Recent deliveries)
- [ ] Staging: revoke the app in GitHub, submit again, and see the reconnect message
- [ ] Read the [GitHub Terms](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service) and [Acceptable Use Policies](https://docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies) and write down who read them and when
