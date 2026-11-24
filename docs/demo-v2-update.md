# Two-student update — deployment review

Historical V2 report. The current release also requires the canonical V3 academic
update. Follow [final release instructions](final-release.md) rather than deploying
from this historical report alone. Its earlier test counts are historical.

## Current status

Implementation and testing are local on feature/demo-environment. No public
database writes/resets, deployments, environment changes or other hosting
mutations were performed. The solo database and existing students, calculation
utilities, Prisma schema and migrations are unchanged. Unrelated local work is
preserved. Updated source has not been pushed or deployed.

The public health/config endpoints responded and still advertise the original
two recognized identities. Hosted SQL inspection was blocked by the database's
internal-only allowlist; no access rules were changed. The full hosted graph has
NOT been independently certified. Upgrade validation checks it before any write.

## Exact steps after owner approval

1. Review/commit the tested changes on the personal demo branch; keep automatic
   deployment off. Push only feature/demo-environment when authorized to publish
   the update. Never push main or the team repository.
2. Keep the existing database URL, first-student/admin passwords and signing
   secrets. Add an independent generated DEMO_STUDENT2_PASSWORD (16+ characters,
   72 UTF-8 bytes maximum, with letters and digits). Do NOT run demo:reset.
3. Run scripts/inspectDemoUpgrade.js from a trusted internal Render context if
   available, with DEMO_DATABASE_URL supplied. It is read-only and checks target,
   ownership and exact known legacy academic data, without printing records or
   secrets. Do not open the database allowlist simply to run it externally.
4. After owner approval, set DEMO_DATA_UPGRADE_APPROVED=v2 and manually deploy the
   reviewed feature-branch commit using the EXISTING build/start commands.
   Startup runs complete preflight inside the transaction BEFORE replacing any
   data. Unexpected records or graph drift cause rollback and failed startup.
5. The transaction preserves original student/admin IDs, emails and password
   hashes. It replaces ONLY the known v1 synthetic audit and owned plan, renames
   that fictional display name to Alex Demo, adds Jordan Demo with a separate
   account/audit/plan, and invalidates old first-student sessions. No other data
   changes. Subsequent starts are idempotent. No new migrations are introduced.
6. Verify all three accounts and ownership on the actual public site:

       $env:DEMO_SMOKE_URL='https://mypaws-class-demo.onrender.com'
       npm run test:demo:browser

   The v2 public smoke test requires the approved v2 deployment; do not run it
   against unchanged v1 and treat the missing third account as a local defect.
7. After a successful upgrade, remove the temporary upgrade flag during an
   approved configuration change. Retain the new student password for runtime
   publication. Future normal startups do not require an upgrade flag.

Build: npm ci --include=dev && npx prisma generate && node scripts/packageDemo.js

Start: node dist/demo-release/scripts/startDemoDeployment.js

No paid plan, new service, or database is required. The local Blueprint adds a
second generated password for future syncs; merely editing it changes nothing
on Render until explicitly applied.

## Validation

Tests reconcile both ledgers, weighted grades, source statuses, plausible term
loads, plan coverage, unique IDs, regular MFA/lockout/recovery, admin scoping,
explicit upgrade approval, unchanged passwords, drift refusal, rollback and
idempotency. Actual browser logins manually type credentials for both students
and admin, assert no login request on selection, check dashboards/GPA, academic
pages/details, foreign-audit rejection, planner add/edit/delete/reset, independent
browser contexts, admin denials, logout and expired sessions. Screenshots are in
ignored dist/demo-smoke.

## Files updated for this refinement

- demo/fixture.js, students.js (new), config.js, setup.js, runtime.js, .env.example,
  README.md.
- public/LoginUI/Main.html, Demo.js, Demo.css, Dashboard.css (new),
  StudentDashboard.html, StudentDashboard.js, DegreeAudit.html, DegreeAudit.js.
- routes/demo.js, routes/admin.js.
- scripts/setupDemo.js, inspectDemoUpgrade.js (new), startDemoDeployment.js,
  packageDemo.js, provisionDemo.js, verifyDemoAuth.js, verifyDemoDatabase.js.
- tests/demoFixture.test.js, demoSetup.test.js, demoAuth.test.js,
  demoAdmin.test.js, demoPlanner.test.js, demoBrowser.test.js,
  tests/helpers/demoHttp.js. The pre-existing liveDemo.js change is preserved.
- render.yaml, docs/demo-access.md, docs/demo-deployment.md, this new report.

## Final results for this refinement

- npm test: 55 passed, 0 failed, 0 skipped (including the existing audit fixtures).
- Chrome: the full three-account manual-login workflow passed through the
  packaged deployment startup command, including academic details, ownership,
  planner isolation/reset, admin denials, expiration and logout.
- Local auth integration: passed. Local database integration: passed, including
  serialized reruns, rollback and reset. Final local counts: 3 accounts, 2
  students, 2 audits, 46 requirements, 78 subrequirements, 53 audit-course rows,
  25 allowed-course rules, 2 plans and 25 planned courses.
- Release: 78 allowlisted source/runtime input files; secrets and private
  student data excluded. Prisma-generated engine cache files from local runtime
  testing are recognized as generated artifacts, not copied source inputs.
- Syntax and Git whitespace checks passed. Protected schema, migration, audit,
  GPA, prerequisite and regular-authentication files have no changes.
- Public health/config: read-only check returned HTTP 200 and the original two
  recognized identities. No v2 public deployment or public database update was
  performed. Full hosted preflight and public v2 smoke verification remain
  approval-gated deployment steps.
