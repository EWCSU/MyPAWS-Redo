# Authentication and verification modes

The deployed demo uses public on-screen verification. Private email presentation is retained but disabled. Regular accounts continue to require their existing password and actual email verification.

| Mode | Accounts | Delivery | Required authorization |
| --- | --- | --- | --- |
| Public demo | Alex, Jordan, Demo Admin | Six-digit code on the verification screen | Submitted demo credentials |
| Private presentation | Alex only | Existing Nodemailer/Gmail transport | Explicit feature configuration, separate private key grant, then Alex's credentials |
| Regular accounts | Existing regular identities | Their account email | Existing password and email-code flow |

## Public demo and session security

Account selection leaves the login inputs empty and sends no authentication request. Sign In validates credentials through `/api/demo/login`, then requires manual code entry through `/api/demo/verify-code`. A session is issued only after successful server-side verification. Public codes illustrate verification; they do not establish inbox ownership. Public demo authentication never calls the mailer.

Codes use cryptographically secure generation and bcrypt hashing. Demo challenges have a 10-minute expiry, five failed-entry limit, and single-use consumption. Each browser receives a distinct opaque pending cookie, so visitors sharing one account do not replace one another's codes. Pending cookies are not authenticated JWTs. Production cookies are HttpOnly, SameSite=Lax, and Secure.

Demo login is limited to 60 requests per IP per 15 minutes. Verification is limited to 10 per IP per 15 minutes. Resend requires a 60-second cooldown and permits five requests per 15 minutes. It replaces the pending token/code, preserves failed attempts, resets expiry, and cannot revive an exhausted challenge. Atomic consumption rejects concurrent reuse. The UI countdown is based on elapsed time.

Regular resend uses a password-authorized, opaque pending grant tied to the user and session version. Codes are sent only to the account's database email and consumed atomically. Existing regular lockout, password recovery, session-version validation, and session duration remain. Neither presentation grants nor pending verification cookies grant account access.

## Private presentation configuration

This optional flow is not required for the public demo. The destination is read only from server configuration and never changes Alex's identity, password, transcript, or account email. It is not returned to the browser, even masked. Private responses never include the code; the manual entry field is masked.

Use ignored `.env.presentation.local` for local settings. The local launcher reads only allowlisted mail/presentation settings from `.env`, the private file, and process environment. Process environment takes precedence, then the private file, then ordinary `.env`. It never imports the solo database URL into demo startup.

| Variable | Purpose |
| --- | --- |
| `DEMO_PRESENTATION_ENABLED` | Disabled unless exactly `true`; keep `false` publicly |
| `DEMO_PRESENTATION_EMAIL` | Explicit private delivery destination |
| `DEMO_PRESENTATION_USE_SENDER` | Explicitly permit `EMAIL_USER` as destination if no explicit destination is supplied |
| `DEMO_PRESENTATION_ACCESS_KEY` | Independent random private authorization key |
| `EMAIL_USER`, `EMAIL_PASS` | Existing Gmail sender settings |

An explicit destination takes precedence over sender fallback. Generate the key privately, for example with `node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))'`, and save it only in ignored/server-side configuration. The key must have 32–512 characters and differ from demo passwords and signing secrets. Never publish destinations, app passwords, private keys, request headers, or screenshots of secret settings.

### Local email presentation

1. Configure the private variables, including a destination or explicit sender fallback, and the existing Gmail transport credentials. Do not overwrite ordinary database configuration.
2. Enable the private feature flag and restart with `npm run demo:start:local`.
3. Open `http://localhost:3002/LoginUI/Presentation.html`. Enter the separate private key and select **Enable Email Verification**.
4. Return to Sign In in the same browser, choose Alex, and manually enter his unchanged displayed credentials.
5. Enter the actual emailed code. The code and recipient are not displayed by the application.

The private page is unlinked from public navigation. Its URL alone grants no email capability. The key is submitted in a POST header and not saved in browser storage. Authorization issues a purpose-bound HttpOnly grant lasting 10 minutes; it cannot authenticate a user by itself. Resend requires a live private grant. Jordan and Demo Admin use public verification; clear the grant before selecting them in that browser.

To disable the grant in that browser, select **Use Public Verification** on the private page or log out. To disable email presentation globally, set its feature flag to `false` and restart. Remove any process-environment override if it would supersede the file setting. Other browsers without a private grant continue using public verification even while the feature is enabled locally.

### Optional mail probe

```powershell
node scripts/testPresentationMail.js --send-one
```

Each explicit invocation sends one local Alex presentation email. It validates the isolated local target, starts a temporary process, privately authorizes the request, confirms an email-verification response without a displayed code, and stops the process. It does not migrate, reset, seed, or change saved feature flags. Completing a real inbox-code login is a separate manual check.

## Hosting and limitations

Keep `DEMO_PRESENTATION_ENABLED=false` on the current Render Free service. Public verification needs no SMTP variables. Render Free blocks outbound SMTP ports, so actual Gmail verification is not supported there through configuration alone. Enabling hosted private/regular email delivery needs a separately approved SMTP-capable environment or transport decision; no paid service or alternate transport was introduced. Preserve existing secrets and use HTTPS. Never import the entire local `.env` into hosting.

Demo challenges and regular resend grants are in bounded process memory. Restart/deployment discards pending state. Multiple instances need shared expiring state before scaling; per-IP limits can also affect a shared classroom network. Mail failures fail closed with generic feedback and no raw SMTP details. Demo ownership/read-only admin restrictions remain independent of verification mode.

## Verified coverage

The application release passed 92 local regression cases and three local Chrome workflows. Coverage includes wrong/expired/reused codes, resend and failure limits, rate limiting, concurrent consumption, challenge capacity, private grant misuse, Alex-only delivery, default-off behavior, failed mail delivery, regular pending grants, session isolation, and private code/recipient protection.

One separately authorized local message was accepted by Gmail SMTP; inbox delivery and entry of that actual message's code were not independently verified. The full private code-entry flow was tested in Chrome with captured mail. Automated regression/browser tests send no actual email. The deployed public workflows and additional wrong-code/privacy checks passed; see the [release record](final-release.md).

Sources: [Render SMTP limitations](https://render.com/docs/free#other-limitations) and [secret/environment configuration](https://render.com/docs/configure-environment-variables).
