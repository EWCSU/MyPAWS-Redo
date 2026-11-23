# Phase 1: fictional demonstration data

This fixture is independently authored. It does not load, copy, or anonymize
private student data. Its Computer Science curriculum is illustrative, including
three-credit allocations, and is not an official CSUSB catalog or PAWS result.
All 40 courses have distinct codes: 24 completed (72 credits), 5 registered
(15 credits), and 11 outstanding (33 credits), totaling 120 credits. General
education contributes 48, major coursework 60, and free electives 12 credits.
Registered coursework counts toward recorded units (87), not GPA or completed
units. Twelve A grades and twelve B grades produce 252 quality points over
72 graded hours: GPA 3.5. The major contributes 126 points over 36 graded hours,
also GPA 3.5. All completed coursework is fictional institutional coursework;
there are no transfers, repeats, waivers, or unrecorded credits.

The plan contains all 11 outstanding courses across Spring/Fall 2027. Current
Fall 2026 registrations are separate from the future plan. Plans never change
audit status. Source metrics are authored for this fixture, not substitutions
for the application's existing calculation logic.

## Isolation and approval

The existing local application targets `localhost:5432/mypaws_redo_solo`.
The proposed target is **localhost:5432/mypaws_redo_demo**, schema `public`.
Database creation, existing migrations, seeding, and integration checks were
approved and completed on November 23, 2026. The dedicated role is
`mypaws_demo_owner`, without superuser, role/database creation, replication, or
row-security bypass privileges. Metadata checks confirm it has no privileges
on solo public tables. PostgreSQL's default PUBLIC CONNECT permission still
allows metadata-only connections to the solo database; no solo ACL was changed.
Setup itself does not create databases or migrate.

After approval, an operator must create the isolated database and role, then
provision it using the repository's existing migration history. Do not use the
regular `.env` or invoke migration commands with its URLs. Schema provisioning
must explicitly override BOTH `DATABASE_URL` and `DIRECT_URL` to the approved
demo target in a separate process; restore/close that terminal afterward.
No new migrations or schema changes are part of Phase 1.

`scripts/provisionDemo.js --apply` is the operator-only initial provisioning
helper. It requires `DEMO_DATABASE_WRITE_APPROVED=mypaws_redo_demo`, uses the
existing local credentials only against the `postgres` maintenance database,
and refuses an existing target, role, or credential file. It creates only the
demo role/database and explicitly overrides both migration URLs to the demo
target. The regular `.env` remains unchanged. It saves generated database and
account secrets to ignored `.env.demo.local`; do not commit or share that file.
Provisioning is deliberately not repeated by setup. If initial provisioning
fails partially, retain the credential file and inspect the partial target;
the helper will refuse to overwrite it.

## Setup and reset

See `demo/.env.example` for variable names. In a separate terminal, export
`DEMO_DATABASE_URL` explicitly. Do not change the regular `.env` file. Preview:

    npm run demo:setup

Preview validates configuration and prints only a redacted target and totals.
It does not connect to PostgreSQL. The tool accepts only `mypaws_redo_demo`,
schema `public`; it also rejects configuring that database as a regular target.
For approved writes, set `DEMO_DATABASE_WRITE_APPROVED=mypaws_redo_demo` and
two independently chosen passwords of at least 16 characters with letters and
numbers in the environment/secret manager, then run:

    npm run demo:setup -- --apply

Passwords are hashed with bcrypt cost 12 and never printed. Demo identities:

- `student@mypaws-demo.invalid` (STUDENT)
- `admin@mypaws-demo.invalid` (ADMIN)

Setup uses stable UUIDs and unique source keys, one transaction, and a database
advisory lock. It refuses unexpected accounts/records or ownership collisions.
Reruns retain existing hashes, audit, plan edits, and sessions without duplicates.
Passwords supplied on reruns take effect only during an explicit reset:

    npm run demo:reset -- --apply

Reset restores the fixture audit and plan, rotates the two password hashes from
the supplied environment, clears authentication challenges/lockouts, and revokes
their sessions. It deletes only the identified demo audit and plan after checking
ownership; their existing cascade relations remove their children. It refuses
mixed databases. Concurrent setup/reset calls serialize on the same lock.

## Checks and current limits

    npm run test:demo
    node --test tests/auditLogic.test.js tests/auditGpa.test.js tests/auditReview.test.js

Phase 1 tests use an in-memory Prisma test double to exercise orchestration,
idempotency, reset, collisions, and rollback without PostgreSQL. They do not
establish live PostgreSQL constraint, locking, or migration compatibility.
Run the same setup twice and verify counts/reset on the approved isolated
database before claiming database validation.

Phase 2 adds an API-only demo login and restricted admin access, described below.
The regular login UI still uses email verification; it has not been changed.
No deployed site has been created. Shared demo planner isolation and UI access
remain later-phase work.

## Live PostgreSQL verification

    npm run demo:verify:db

This explicitly writes to and resets the local demo database. It reads ONLY
`.env.demo.local`, enforces the approved database and role, and checks current
database identity before seeding. It never loads regular `.env` credentials.
It also makes one read-only solo permission-metadata query using the demo role;
no student rows are read. Run it only when resetting demo changes is intended.

Passed against PostgreSQL 16: all eight existing migrations, bcrypt verification,
sequential and concurrent setup without duplicates, source audit presentation,
GPA display, planner edit preservation, duplicate-plan constraint, transactional
rollback after injected reset failure, mixed-data refusal, and successful reset
with session revocation. Final counts: 2 users, 1 student, 1 audit, 9 requirements,
40 subrequirements, 29 course attempts, 12 allowed/excluded rules, 1 plan, and
11 planned courses. Credential values were not logged.

## Phase 2: dedicated login and backend permissions

Demo runtime is disabled by default. To run it intentionally, provide:

- `DEMO_ENABLED=true` (only this exact value enables it).
- `DEMO_DATABASE_URL` pointing to `mypaws_redo_demo`, schema `public`.
- A separate random `DEMO_JWT_SECRET` of at least 32 bytes. It must differ from
  the regular `JWT_SECRET`. Store it in local/deployment secrets, not source.
- `APP_BASE_URL` and `CLIENT_ORIGIN` matching the application origin when hosted.

For local use these settings can be added to ignored `.env.demo.local`, then:

    node --env-file=.env.demo.local server.js

The feature flag has deliberately NOT been enabled in the saved local config.
Enabling demo mode overrides BOTH runtime database URLs before Prisma clients
are constructed. Startup verifies the connected database/schema, synthetic-only
ownership, and both account links before listening. It does not seed, reset,
migrate, or modify the regular `.env`. Invalid demo configuration stops startup.
Setting the flag off immediately prevents demo login and acceptance of demo
sessions on that server. A disabled regular deployment retains its database and
email-verification configuration.

`POST /api/demo/login` accepts JSON `{ "email": "...", "password": "..." }`
for the two documented synthetic identities only. Use their generated passwords
from the ignored secret file; values are not displayed in this document.
Passwords are checked against bcrypt hashes, not against environment plaintext.
Demo password input is limited to 72 UTF-8 bytes to match bcrypt's input limit.
Successful login returns `user`, `demo: true`, and `expiresIn: 1800`, and sets the
existing HTTP-only cookie with SameSite=Lax and Secure in production.
The browser can then use the existing authenticated APIs, `/api/auth/me`, and
`POST /api/auth/logout` without email access.

Demo JWTs use a separate secret, issuer, audience, explicit HS256 algorithm,
30-minute lifetime, and a demo marker. Every authenticated request rechecks
session version and the reserved identity/role/student link against the database.
Using a regular-format token for a reserved identity is rejected. Regular
accounts cannot log in through the demo endpoint, and regular login still sends
an email code. Reserved demo identities cannot use normal login, verification,
registration, or password reset to gain unrestricted access or change their
shared passwords. Operator reset remains the credential rotation mechanism.

The demo administrator may read only `/api/admin/overview` and
`/api/admin/accounts` (GET/HEAD), filtered to explicit synthetic identifiers.
All demo admin writes, unlocks, exports, and unrecognized admin paths are denied
at the backend before handlers execute. Existing student/MyCAPS role checks deny
admin access there. The demo student cannot access the admin API.

The dedicated login has a separate 60-request/15-minute per-IP rate limit and
rejects browser logins from another origin. Failed demo attempts do not update
the shared account lockout counters, avoiding a public account-wide lockout.
Regular account lockouts/rate limits are unchanged. Rate-limit state is currently
in memory; shared classroom IPs and multiple instances need deployment review.
No proxy trust setting is guessed; configure it narrowly for the chosen host
before publishing so client IP limits work correctly. Logout clears the browser
cookie using the existing flow; copied JWTs expire within 30 minutes or can be
revoked through operator reset/session-version changes.

## Phase 2 verification

    npm run test:demo
    npm run demo:verify:auth

Auth/admin unit HTTP tests use an in-memory Prisma substitute and captured mail;
they never access PostgreSQL or send email. They cover the regular MFA path,
single-use codes, lockout/recovery, demo-only credentials, disabled mode, expiry,
revocation, tampering, downgrade rejection, rate limiting, and backend admin
scoping/write denial. Live checks use ONLY the local demo database, start the
actual server in enabled/disabled modes with ephemeral signing keys, and remove
their fictional isolation sentinels afterward. They advance the demo student's
session version to verify revocation but do not reset the audit or planner.

Live checks passed for both logins, production cookie flags, all existing student
read APIs and MyCAPS retrieval, ownership filtering, read-only admin access,
expired/revoked/downgraded sessions, logout, and disabled-mode rejection. No Gmail
credentials were supplied to the test servers. Browser login controls, per-browser
planner changes, public hosting, and final browser smoke tests await later phases.
