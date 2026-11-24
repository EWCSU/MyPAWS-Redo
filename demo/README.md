# Two-student fictional demonstration

All academic data is independently invented. Existing GPA, audit-status and
prerequisite utilities, Prisma schema, and migrations are unchanged.

| Profile | Email | Completed | In progress | Remaining | Overall GPA |
| --- | --- | ---: | ---: | ---: | ---: |
| Alex Demo — near graduation | student@mypaws-demo.invalid | 108 | 9 | 3 | 3.583 |
| Jordan Demo — earlier in the degree | student2@mypaws-demo.invalid | 33 | 13 | 74 | 3.424 |
| Read-only admin | admin@mypaws-demo.invalid | — | — | — | — |

The canonical ledgers are in `academic/transcripts.js`. Each suggested plan
reaches 120 projected units and covers the configured applicable requirements.
Personal MyCAPS plans start empty and remain isolated by browser session and
student. Enrolled/planned courses never contribute actual GPA or earned units.
The historical V1/V2 fixtures remain only for guarded upgrades and regression
testing; they are not the current academic evaluator's source of truth.
See [final release instructions](../docs/final-release.md) for validation and
the required hosted V1 → V2 → V3 data upgrade before redeployment.
Major titles/units reference the public [CS-BS catalog](https://catalog.csusb.edu/colleges-schools-departments/natural-sciences/computer-science-engineering/computer-science-bs/)
and [CSE courses](https://catalog.csusb.edu/coursesaz/cse/).

## Configuration

The runtime is disabled unless DEMO_ENABLED=true. DEMO_DATABASE_URL must name
mypaws_redo_demo, schema public. It never falls back to the solo URL. Keep
regular .env and mypaws_redo_solo unchanged. Demo runtime overrides both Prisma
URLs before clients are created.

Supply DEMO_STUDENT_PASSWORD, DEMO_STUDENT2_PASSWORD, DEMO_ADMIN_PASSWORD and a
separate DEMO_JWT_SECRET through ignored local or hosted secrets. Passwords need
16 characters minimum, 72 UTF-8 bytes maximum, and letters/digits. With explicit
DEMO_PUBLISH_CREDENTIALS=true, the chooser displays only these verified public
synthetic login codes. Visitors type them into EMPTY inputs and submit Sign In.
Account selection never authenticates. Regular emailed-code login is unchanged.
Public demo accounts manually enter a six-digit on-screen code before a session
is issued. Public demo authentication sends no email. Private presentation mode
is retained but disabled by default and is unnecessary for the class demo.

## Setup and guarded upgrade

Setup is transactional, serialized by an advisory lock, and idempotent. It rejects
mixed databases, unexpected ownership and identity collisions. Ordinary reruns
preserve existing passwords, audits and plan edits; only new accounts get hashes.

Preview without connecting:

    node --env-file=.env.demo.local scripts/setupDemo.js

Read-only target/ownership/legacy academic-graph preflight:

    node --env-file=.env.demo.local scripts/inspectDemoUpgrade.js

After target and upgrade approval:

    node --env-file=.env.demo.local scripts/setupDemo.js --apply --upgrade-v2

Writes require DEMO_DATABASE_WRITE_APPROVED=mypaws_redo_demo. The upgrade accepts
only the exact known v1 synthetic academic graph. It replaces that demo audit
and its owned plan, updates its fictional name, and adds the second fictional
student/account/audit/plan. Original student/admin IDs, emails and password hashes
are retained; the first student's old sessions are revoked. Further v2 reruns do
not duplicate data or revoke sessions again. Unexpected graph drift aborts all
writes. No public reset/upgrade endpoint exists.

The V2 step alone is not the final upgrade. Inspect, rehearse, and apply the V3
academic update as described in the final release instructions. The hosted V2
startup flag is unnecessary once the operator has completed the upgrade.
Do not use demo:reset for an update: reset deliberately restores BOTH fixture
plans/audits and rotates shared credentials. No new migrations are introduced.

MyCAPS uses the same interface with user-bound sessionStorage. Edits survive
reloads but never write to the shared database or change audit status. Login and
logout clear the session plan; reset restores the current student's baseline.
Different browser contexts remain independent. Tabs share the login cookie.
Admin may read only the explicit synthetic accounts; writes/exports/unlocks and
student academic APIs are denied. Demo session security remains unchanged.

## Validation and release

    npm test
    npm run test:demo:browser
    npm run demo:package

The legacy demo:verify:auth/db scripts perform database-writing V2 setup and are
not part of final V3 release verification. Use the regression and Chrome suites
above. Release packaging excludes environment files,
private-data, audit ZIPs, backups and real-data import scripts. See
[upgrade/redeployment instructions](../docs/final-release.md) and
[visitor access](../docs/demo-access.md). Public changes require owner approval.
