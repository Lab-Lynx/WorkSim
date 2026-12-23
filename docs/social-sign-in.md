# Sign in with Google or GitHub

Users can sign in with Google or GitHub, next to email and password. This page says how it works and how to turn it on.

## Turn it on

A button is hidden until both keys of its provider are set. Nothing else changes, so you can add them later.

| Provider | Where | Callback URL |
|---|---|---|
| Google | Google Cloud Console → APIs & Services → Credentials → OAuth client ID → Web application | `https://<api>/api/v1/auth/social/google/callback` |
| GitHub | The Lab-Lynx organization → Settings → Developer settings → OAuth Apps | `https://<api>/api/v1/auth/social/github/callback` |

`<api>` must be the same address as in `GITHUB_CALLBACK_URL`. For your own computer it is `http://localhost:3000`.

| Variable | From |
|---|---|
| `GOOGLE_SIGNIN_CLIENT_ID`, `GOOGLE_SIGNIN_CLIENT_SECRET` | The Google client |
| `GITHUB_SIGNIN_CLIENT_ID`, `GITHUB_SIGNIN_CLIENT_SECRET` | The GitHub OAuth App for sign-in |

**GitHub needs a second OAuth App.** An OAuth App has only one callback URL, and the app in [github-oauth-app.md](github-oauth-app.md) asks for access to repositories. Sign-in only reads the name and the email. A user who signs in with GitHub still connects GitHub on the GitHub page to get a repository.

Google also asks for a consent screen. Set it to "In production", or only the test users in its list can sign in.

## Endpoints

| ID | Method | Path | What it does |
|---|---|---|---|
| EP-61 | GET | `/auth/providers` | `{ "providers": ["google", "github"] }`, only the providers that have keys |
| EP-62 | GET | `/auth/social/:provider` | Sends the browser to the provider |
| EP-63 | GET | `/auth/social/:provider/callback` | Signs the user in and sends the browser to `from` or `/dashboard` |

EP-62 and EP-63 always answer with a redirect. After a problem they open `/login?social=<reason>`, with the same `from`:

| Reason | Meaning |
|---|---|
| `cancelled` | The user said no at the provider |
| `expired` | The sign-in took more than 10 minutes, or started in another browser |
| `email_not_verified` | The provider did not verify the email |
| `disabled` | An admin disabled the account |
| `unavailable` | The provider has no keys here |
| `failed` | Anything else. The reason is in the server log |

## Which account opens

1. The Google or GitHub account was used here before → that account, even if the email changed.
2. The provider verified the email and we have a **verified** account with it → we link them. The password still works.
3. We have no account with this email → a new account. The email counts as verified. The app asks for the Terms.
4. The provider did not verify the email → no sign-in.

**An account whose email was never verified** is different. A stranger may have registered it with the email of another person, and may be logged in right now. So we never give that account to the owner:

- The owner gets a **new** account with the email.
- The old account is disabled. Its email becomes `replaced-<id>@replaced.invalid`, and we never send mail there. Its sessions, GitHub connection and email links are gone. Its repositories and tickets stay on it.
- Everything that the stranger still does, also a request that is running at that moment, only reaches the old account and is refused.
- An admin sees the old account as disabled, with the reason. Do not enable it.

Often it is the same person, who registered first and forgot the email. They start again with the new account. If they made a repository before, GitHub says that the name exists, so they must choose another name or delete the old repository.

An old account cannot have a payment, a pass, a ticket or a certificate from our API, because all of them need a verified email. If a very old one has a payment, it stays on the old account for support to look at.

## Accounts without a password

- Login with a password gives the normal message "Invalid email or password".
- "Forgot password" sends the normal email. The new password then works next to Google or GitHub.
- "Change password" in Settings says to use "Forgot password".
- A disabled account gets no email, and its links for a new password or for the email do not work.

## Safety

- `state` and PKCE protect the flow. Both are in an httpOnly cookie for 10 minutes and work once.
- `?from=/tickets/1` on EP-62 is the page that the user wanted. It goes back there after the sign-in. The server only accepts a path of our own app, and checks it again when it reads the cookie. Without it the user lands on `/dashboard`.
- We do not keep any token of the provider.
