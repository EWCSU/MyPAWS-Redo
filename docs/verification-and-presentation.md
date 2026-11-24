# Verification modes and final authentication report

## Final validation

- `npm test`: 92 passed, 0 failed, including all 82 previous regression cases and 10 new verification cases. The sandbox initially blocked localhost HTTP connections; the permitted rerun passed.
- `npm run test:demo:browser`: 3 Chrome workflows passed, covering all three public accounts, student academic pages, planner isolation, restricted admin access, logout, private email-mode privacy, and manual code entry/resend. Private browser tests use a captured test mail transport.
- One separate real Alex presentation verification message was accepted by Gmail SMTP using the existing `.env` settings. Inbox arrival and entry of that actual emailed code were not independently verified. No further test message was sent.
- The public verification screenshot was visually reviewed. `git diff --check` passed; the private local configuration is ignored and nothing is staged.
- The running preview returns HTTP 200 at `/api/health`, serves the new manual verification screen, and rejects private authorization while presentation mode is disabled. It remains available on port 3002 against the isolated local demo database.

This is a local implementation on `feature/demo-environment`. Nothing was staged, committed, pushed or deployed. No schema, migration, academic record, account identity, existing password, original solo database or remote database was changed. The generated private presentation key is new configuration, not a change to an existing account credential.

## Authentication behavior

All three demo accounts now require the same visible sequence: select account, type credentials, Sign In, manually enter a six-digit code, Verify & Continue. The old immediate demo-session response and client redirect path were removed. A session cookie is issued only after successful server-side verification.

| Mode | Accounts | Code delivery | Authorization |
|---|---|---|---|
| Public Demo Verification | Alex, Jordan, Demo Admin | Displayed only on the verification screen | Valid configured demo credentials |
| Private Presentation Verification | Alex only | Existing Nodemailer/Gmail transport | Feature enabled, separate private key authorization, then Alex's unchanged credentials |
| Regular accounts | Existing regular identities | Existing actual email delivery | Existing password and email verification |

Public demonstration codes illustrate verification; they do not prove ownership of an inbox. These sessions retain the existing demo marker, student ownership checks and read-only admin restrictions. No regular-user code is returned in a response or displayed as a public code.

Code generation and expiration policy are shared with regular authentication: cryptographically random six-digit values, bcrypt hashing, 10-minute validity and single use. Shared demo accounts require separate challenges per browser, so their codes are stored in a bounded, expiring in-memory challenge store instead of overwriting the shared user's database fields. Only opaque challenge identifiers are placed in HttpOnly/SameSite cookies, with Secure in production. Codes are never put in URLs or browser storage. The private input is masked; its code-delivery panel stays hidden.

Public/private demo challenges allow five failed entries. Verification endpoints retain a 10-request-per-IP/15-minute limit; demo login retains its existing 60-request limit. Resend has a 60-second cooldown and a five-request/15-minute limit. It replaces both the code and opaque pending cookie, resets the code expiration, preserves the failure count, and cannot revive an exhausted challenge. The UI countdown uses elapsed time, including when a tab is delayed. Verification and resend handle concurrent requests without allowing reused codes.

There was no regular resend endpoint in the inspected application. It now uses an opaque password-authorized pending grant, sends only to that regular account's database email, and never exposes the code. Regular verification consumes its database hash atomically to reject concurrent reuse. Existing password lockout, emailed-code requirement, session-version checks and session duration remain. Neither pending cookies nor presentation grants can be substituted for authenticated session tokens.

## Private authorization and privacy

Presentation mode defaults to disabled unless `DEMO_PRESENTATION_ENABLED` is exactly `true`. The destination is selected exclusively from server configuration. It is not written to Alex's account, audit, login identity or academic data.

Open `/LoginUI/Presentation.html` to authorize a browser using a separate, randomly generated private key. This page is not linked from public navigation. Knowing its URL or a public demo password grants no email capability. The key is submitted in a POST header, never a URL, and is not saved in browser storage. A successful authorization sets a purpose-bound HttpOnly grant for 10 minutes. It cannot authenticate a user by itself. Only Alex may start email verification with that grant. Resending private email requires the grant to remain valid.

The destination is never returned, even masked, by configuration, authorization, login or resend endpoints. Private responses contain no code. Mail failures fail closed and produce generic feedback; SMTP exception details are not logged by the new flow. Existing mail-failure logging was sanitized as well. The public config still contains only the three explicitly approved public demo accounts/credentials.

## Existing local configuration

Your existing `.env` already has the working `EMAIL_USER` and `EMAIL_PASS`. The local launcher reuses only allowlisted mail/presentation settings from that file. It does **not** copy its database URL into the demo process. The local demo URL is independently checked and applied explicitly.

An ignored `.env.presentation.local` was created only because it did not already exist. It contains:

```dotenv
DEMO_PRESENTATION_ENABLED=false
DEMO_PRESENTATION_USE_SENDER=true
DEMO_PRESENTATION_ACCESS_KEY=<already generated privately>
```

The actual key is in that local file, not this document. `git check-ignore .env.presentation.local` confirms that it is excluded from Git. The existing `.env` and `.env.demo.local` were not rewritten.

### 1. Configure the destination locally

No additional email entry is necessary for the current setup: `DEMO_PRESENTATION_USE_SENDER=true` uses the existing `.env` Gmail sender address as the delivery destination, as requested.

To use a different destination later, edit only the ignored `.env.presentation.local` privately and add:

```dotenv
DEMO_PRESENTATION_EMAIL=<your private destination>
DEMO_PRESENTATION_USE_SENDER=false
```

An explicit `DEMO_PRESENTATION_EMAIL` takes precedence over the sender fallback. Do not paste the address, Gmail password or private key into chat, source, screenshots or deployment YAML. Leave `EMAIL_USER` and `EMAIL_PASS` in the existing ignored `.env`. The launcher also accepts these mail settings from the private local file or process environment; process environment takes precedence.

### 2. Enable presentation mode

1. Privately open `.env.presentation.local`. Change `DEMO_PRESENTATION_ENABLED=false` to `true` and retain the generated private key.
2. Stop the currently running local preview, then start it again:

```powershell
Set-Location C:\Users\luzmi\source\repos\mypaws-redo-solo
npm run demo:start:local
```

3. Open `http://localhost:3002/LoginUI/Presentation.html`.
4. Copy the private key from the local file into **Private access key**, then select **Enable Email Verification**. The form clears the entered key.
5. Return to Sign In, select Alex, type his displayed existing demo credentials and select Sign In.
6. Read the six-digit code in your Gmail inbox and enter it manually. There is no displayed code or destination address in this mode. Only successful verification opens Alex's dashboard.

Other browsers without the private grant continue to receive public on-screen codes, even while the presentation feature is enabled. Jordan/Admin require public verification; clear the presentation grant before selecting them in the authorized browser. The private key must be at least 32 characters, at most 512, and different from public account passwords and signing secrets. Keep the generated random key rather than using a memorable public phrase.

### 3. Disable presentation mode

- For this browser only: open the private page and select **Use Public Verification**, or log out. This clears the private grant; the private-page action also cancels the current pending challenge.
- Globally: set `DEMO_PRESENTATION_ENABLED=false` in the private file and restart the app. Restarting also discards pending in-memory challenges. Remove any process-environment override before restarting if you previously set one:

```powershell
Remove-Item Env:DEMO_PRESENTATION_ENABLED -ErrorAction SilentlyContinue
```

The preview left running after implementation uses the disabled default. Existing accounts and credentials are unaffected.

### 4. Test actual email delivery

One authorized, real local test was performed through Alex's private presentation login. Gmail SMTP accepted the message using the existing `.env` settings. No recipient, private key or code was printed. No authenticated session was issued by that test, and inbox receipt was not independently inspected. The full private code-entry/session flow was separately verified in Chrome using a captured mock mail transport.

To explicitly send **one more** local presentation email yourself:

```powershell
node scripts/testPresentationMail.js --send-one
```

Each invocation sends one email. It verifies the exact isolated local demo database target, starts a temporary server with private mode enabled for that process, privately authorizes it, submits Alex's existing credentials, and checks that the response requests email verification without exposing a code. It then stops the temporary server. It does not seed, reset, migrate, change credentials or create academic records. It does not change the saved disabled flag or an existing preview process.

For the full manual presentation test, follow the enable/login steps above and actually enter the inbox code. Regular authentication uses the same tested mailer; its end-to-end route was tested with captured mail, not a real regular-user database account. No additional real account was introduced.

## Future Render configuration (approval required)

No Render resource or setting was inspected or modified. The existing public deployment has not been updated to these new flows.

Render Free blocks outbound SMTP ports 25, 465 and 587. Therefore the existing Gmail SMTP transport cannot deliver presentation or regular email from a Free web service. Public on-screen verification does not use SMTP and is unaffected. Keep real-email presentation local unless a separate SMTP-capable hosting or HTTPS mail-transport decision is approved. No paid plan or new transport was selected. See [Render Free limitations](https://render.com/docs/free#other-limitations).

When deployment is explicitly approved and the SMTP hosting constraint is resolved, use the intended demo service's **Environment** settings and add only these individual keys. Do not import your entire local `.env`, which includes unrelated/solo configuration. Preserve database settings, current public credentials and other existing keys.

| Variable | Value/configuration |
|---|---|
| `DEMO_PRESENTATION_ENABLED` | `false` initially; `true` only for the approved email-capable presentation environment |
| `DEMO_PRESENTATION_EMAIL` | Private destination, entered directly as a server-side secret; or leave unset and explicitly use the sender fallback |
| `DEMO_PRESENTATION_USE_SENDER` | `false` for explicit destination; `true` only if delivery should use `EMAIL_USER` |
| `DEMO_PRESENTATION_ACCESS_KEY` | New random private key, separate from public passwords/signing secrets; do not commit its value |
| `EMAIL_USER`, `EMAIL_PASS` | Existing Gmail sender credentials, stored only as server-side secrets |
| `NODE_ENV` | `production`, preserving Secure cookies |

Use **Save only** to stage settings without deploying. New values do not become active until an approved deployment. If infrastructure-as-code also manages these keys, reconcile its source of truth before syncing. Never put secret values into `render.yaml`. See [Render environment-variable documentation](https://render.com/docs/configure-environment-variables).

After the approved deployment: first verify that public codes require manual entry and send no emails; then privately authorize Alex and verify real email delivery; finally clear the browser grant and disable private mode when finished. Use HTTPS for the private authorization page. Do not share private keys, log request headers, or publish screenshots containing secret settings.

Challenges and regular resend grants are in process memory, sized for this single-instance classroom demo. Restart/deploy clears pending challenges and requires another sign-in. Multiple instances would require shared expiring challenge state before scaling. The existing per-IP verification rate can also affect many classmates sharing one NAT address; no global rate-limit bypass was added.

## UI refinements

- Verification screen: Verify Your Identity, concise instruction, public-only Demo Verification Code panel, blank manual input, Verify & Continue, Resend Code with cooldown, and incorrect/expired feedback.
- Private presentation code delivery is never displayed; its entry field is masked.
- Course labels use colons, semester totals use parentheses, and the read-only admin message uses parentheses instead of a dash separator.
- Source-supplied requirement/program names are formatted only at the presentation boundary. No transcript, academic identifier, grade, unit, calculation, CSS token or API field name was globally rewritten.
- Legitimate year ranges, What-If/upper-division hyphens, and unavailable-value placeholders remain.
- Existing Dashboard, full audit/What-If, remaining requirements, coursework, MyCAPS controls/colors, student isolation and read-only administrator functionality were retained.

## Testing and files

The existing regression cases remain. Their login helper now completes real server-side demo verification instead of assuming immediate authentication. The regular-login assertion now explicitly checks for a pending-only cookie and no authenticated token. Browser workflows manually read/type the public code and confirm unauthenticated access before successful verification.

Added security coverage includes code generation, wrong/expired/reused codes, resend/cooldown, retained failures, endpoint limiting, concurrent consumption, bounded challenge storage, default-off/private-key authorization, Alex-only delivery, no public-credential email capability, no destination/code leaks, failed SMTP delivery, regular resend grants and normal code privacy. Private authorization tokens are tested against misuse as session tokens. Browser tests additionally exercise private-code hiding, masked entry, transition back to public mode, and elapsed-time resend behavior. The private browser transport is mocked; automated tests never send actual email.

New source/test files:

- `utils/verificationPolicy.js`
- `demo/verification.js`
- `demo/presentation.js`
- `demo/localPresentation.js`
- `public/LoginUI/Presentation.html`
- `public/LoginUI/Presentation.js`
- `scripts/testPresentationMail.js`
- `tests/demoVerification.test.js`
- `tests/presentationBrowser.test.js`
- `docs/verification-and-presentation.md`

Modified files, retaining prior local work:

- `routes/demo.js`, `routes/auth.js`
- `public/LoginUI/Main.html`, `public/LoginUI/Login.js`, `public/LoginUI/Demo.css`
- `public/LoginUI/AdminDashboard.js`, `public/LoginUI/AuditReport.js`, `public/LoginUI/DegreeAudit.js`, `public/LoginUI/MyCAPS.js`, `public/LoginUI/RemainingRequirements.js`
- `academic/present-audit.js`, `academic/student-presentation.js`, `services/studentAudit.js` (display formatting only)
- `scripts/startLocalDemo.js`, `scripts/packageDemo.js`, `scripts/verifyDemoAuth.js`
- `tests/helpers/demoHttp.js`, `tests/helpers/liveDemo.js`, `tests/demoAuth.test.js`, `tests/demoBrowser.test.js`, `tests/suggestedPlanBrowser.test.js`
- `package.json`, `.env.example`

Private, ignored local configuration: `.env.presentation.local` (default-off flag, sender fallback flag, generated private key). Existing `.env`/`.env.demo.local` were read but not rewritten. No dependencies were added. The optional legacy `verifyDemoAuth.js` helper was updated for the new handshake but not executed because it performs unrelated database-writing setup; current regression/browser workflows provide the required verification without doing that setup.

The normal local preview is `http://localhost:3002/LoginUI/Main.html`; `npm run demo:start:local` starts it without database setup or migrations. Alex/Jordan retain their original GPAs and both complete suggested plans still reach 120 projected units.
