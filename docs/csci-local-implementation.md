# CSCI local implementation report

This change is local to `feature/demo-environment`. No commit, push, deployment, Render action, Prisma schema edit, or migration was performed. Existing unrelated modified/untracked files were retained.

## Implementation

No deviations from the approved local implementation scope were required. Unknown academic conditions remain conservative and are listed below.

The fixed `csci-2026-27-demo-v1` evaluator reads the two authored fictional transcripts, not generated audit snapshots. It calculates unique earned/enrolled units, weighted GPAs, exclusive major allocation, GE/designations, institutions, residency, and academic eligibility. The compatibility adapter preserves the existing page response envelopes. Imported-account handlers and their source-status/GPA/prerequisite utilities remain unchanged.

Authenticated demo requests now evaluate the canonical transcript for the session's student. `POST /api/student/run-audit` and `POST /api/mycaps/preview` accept only `includePlanned` and `plans`. They never create database records. Client-supplied identities, grades, credits, or academic decisions are not trusted. Demo planner mutations on other server endpoints remain forbidden. Admin authorization and regular password/email verification code were not modified.

Dashboard retains the simplified design, adds a separate exempt category, and displays computed GPA. Degree Audit distinguishes earned, enrolled, planned, actual deficits, projected deficits, and actual versus conditional coverage. Run Program reevaluates with or without the current browser plan. MyCAPS starts empty, supports temporary edits and evaluation, and keeps plans isolated by browser session and student. The new storage namespace deliberately discards historical preloaded V2 plans; login/logout clear both namespaces.

## Calculated acceptance results

| Metric | Alex | Jordan |
|---|---:|---:|
| Earned units | 108 | 33 |
| Enrolled units | 9 | 13 |
| Projected units without plans | 117 | 46 |
| Actual unit shortfall | 12 | 87 |
| Projected unit shortfall | 3 | 74 |
| Overall / CSUSB GPA | 387/108 = 3.583333… | 113/33 = 3.424242… |
| Major GPA | 276/77 = 3.584415… | 80/24 = 3.333333… |
| Earned major units | 77 | 24 |
| Enrolled major units | 9 | 10 |
| Projected major shortfall | 3 | 55 |
| Initial planned courses | 0 | 0 |

Alex's CSE 5010 in Fall 2027 raises projected units to 120 and closes the projected major deficit. Actual earned units remain 108 and GPAs are unchanged. Removing it restores 117 projected units. Actual academic eligibility remains false while enrollment is unfinished; projected coverage is conditional, never graduation approval. Jordan's CSE 4310, CSE 4600, and CSE 5160 eligibility is pending completion of currently enrolled prerequisites before the target term.

## Files in this implementation

New files:

- `academic/catalog.js`
- `academic/terms.js`
- `academic/transcripts.js`
- `academic/allocate-major.js`
- `academic/evaluate-prerequisites.js`
- `academic/evaluate.js`
- `academic/present-audit.js`
- `academic/rules/demo-policy.js`
- `academic/rules/csci-2026-27-v1.js`
- `services/studentAudit.js`
- `demo/academic-fixtures.js`
- `scripts/updateDemoAcademics.js`
- `scripts/startLocalDemo.js`
- `tests/academic.test.js`
- `tests/academicApi.test.js`
- `tests/academicUpdate.test.js`
- `docs/csci-local-implementation.md`

Modified files (some already had changes before this task; those changes were retained):

- `demo/setup.js`: recognize owned V3 academic snapshots; refuse reset back to V2.
- `routes/student.js`, `routes/mycaps.js`: early demo-only evaluator dispatch after authentication.
- `package.json`: evaluator/API/updater tests and local startup/update scripts.
- `scripts/packageDemo.js`: allowlist the new runtime academic/service modules.
- `public/LoginUI/DegreeAudit.html`, `public/LoginUI/DegreeAudit.js`: actual/projected details, computed reports, exempt status.
- `public/LoginUI/DemoPlanner.js`: separate empty-plan session namespace and server preview passthrough.
- `public/LoginUI/Login.js`, `public/LoginUI/StudentShell.js`: clear old/new demo plans on account transitions.
- `public/LoginUI/MyCAPS.html`, `public/LoginUI/MyCAPS.js`: temporary server evaluation and per-course eligibility.
- `public/LoginUI/RemainingRequirements.js`: distinguish demo catalog options from imported patterns.
- `public/LoginUI/RunDegreeAudit.html`, `public/LoginUI/RunDegreeAudit.js`: actual Run Program with optional plans.
- `public/LoginUI/StudentDashboard.js`: show exemptions separately in the existing chart.
- `public/LoginUI/StudentShell.css`: exempt status colors.
- `tests/helpers/demoHttp.js`: mount protected student handlers in the in-memory HTTP harness.
- `tests/demoBrowser.test.js`: preserve login/isolation/admin coverage and update academic acceptance checks for the canonical transcripts and empty plans.

Existing V1/V2 fixtures/tests remain available for upgrade and imported-utility regression coverage. They are historical fixtures, not the evaluator's source of truth. No dependencies were added.

## Verification

- Full regression suite: `npm test`: **72 passed, 0 failed, 0 skipped** (the original 55 plus 17 academic/API/update tests). The final fixture metadata cleanup was followed by another passing 14-test evaluator/updater run.
- Actual installed Chrome: `npm run test:demo:browser`: **1 comprehensive workflow passed, 0 failed, 0 skipped**; temporary local server and local demo DB only. All three accounts signed in by manually entering displayed credentials and clicking Sign In. Selection alone made no login request.
- Browser coverage: wrong password, dashboards, full audit, coursework, remaining requirements, settings, empty plans, add/edit/remove/reset, reload persistence, same-account second-browser isolation, cross-student isolation, direct-write denial, admin account visibility/restrictions, logout, expired session, mobile login width, Run Program including/excluding plans, Alex's 120-unit projection and reversal. Browser JavaScript errors: none.
- API tests: expected numerical responses, compatible envelopes, own-audit IDs, foreign audit 404, both empty baselines, preview validation, rejected supplied identity, conditional eligibility, admin/anonymous/expired-session denial, and no permanent writes.
- Pure tests: expected GPAs/units, allocation/AI alternatives, distinct WI/upper WI, exemptions, configurable GE policy, duplicate units, F/unknown grades, term order, minimum grade, prerequisite chains, corequisites, senior standing, 120 units with missing requirements, and transcript immutability.
- Updater tests: inspection-only behavior, credential preservation, atomic replacement, idempotence, ownership/drift/target refusal, injected failure rollback, intentional rollback, and GPA snapshot serialization tolerance.
- Local DB: inspected target and complete known fixture signatures; performed update with deliberate rollback; applied the academic update; repeated it and received `already current`, with account records unchanged.
- `node scripts/packageDemo.js`: 89 allowlisted runtime files prepared under ignored `dist/demo-release`; no environment files, private data, or personal scripts included.
- `git diff --check`: passed (Git also reports pre-existing LF/CRLF normalization notices).

Initial sandboxed HTTP tests were blocked with local-network EACCES errors; rerunning with local-network permission passed. The first idempotence check safely refused a final-digit GPA snapshot mismatch. Prisma JSON serialization was rounding the final floating-point digit; comparison now normalizes only GPA snapshot summaries to 12 decimal places. Canonical evaluator arithmetic and API GPA precision were not changed. A dedicated regression test ensures meaningful GPA changes still fail comparison.

Private imported-audit regression fixtures were read locally by the existing tests. They were not used to construct the synthetic transcripts, copied into the demo DB, or included in release artifacts. Ordinary emailed verification is tested with the existing captured-mail harness, not a real Gmail delivery.

## Database changes and safety

The updater validates exactly local `localhost`/`127.0.0.1:5432/mypaws_redo_demo`, owner `mypaws_demo_owner`, public schema; then checks `current_database()`, ownership, known audit/plan content, and all three account records in a transaction. It takes an advisory transaction lock before writes. Unexpected rows or edits cause rollback/refusal, not deletion.

Only the existing two synthetic audit graphs, their owned initial plans, and their student program labels were replaced. Existing deterministic account/student/audit/plan IDs remain. Alex, Jordan, and Demo Admin account records, password hashes, and credentials were preserved. No original solo database, remote database, migrations, or other student records were changed. Every public demo read/run uses canonical files; generated snapshots are compatibility data only.

The initial stored plans are empty. Per-visitor edits remain in `sessionStorage` and are never persisted to shared PostgreSQL. Regular accounts retain their existing planner APIs. Preview runs do not rotate/revoke account sessions; restarting the local server uses fresh ephemeral signing secrets, so sign in again after a restart.

## Policies and limitations

- Area 4 History/Government, exemption of additional lower social science, and UD-4 remain provisional owner-supplied policies. Configure `requireArea4`, `exemptAdditionalLowerSocial`, and `requireUD4` in `academic/rules/demo-policy.js`; policy changes need a reviewed ruleset/snapshot update.
- Default synthetic earned/major eligibility permits the initial A/B records only. Grade points are configurable; unsupported grade eligibility stays unverified. This does not impose a universal C minimum. Specific prerequisite minima remain separate.
- Limited catalog only; no transfer/AP credit, repeated attempts, substitutions, waivers, quarter equivalencies, additional majors, or catalog years.
- CSE semester prerequisite conditions were reconciled with the [official CSE listing](https://catalog.csusb.edu/coursesaz/cse/). Senior standing uses the [Registrar classification](https://www.csusb.edu/registrar/registration/class-level). The [physics listing](https://catalog.csusb.edu/coursesaz/phys/) supports PHYS 2510L's prerequisite/corequisite check. First-physics laboratory listings disagree about corequisites; PHYS 2500L planning eligibility stays unverified. CSE 5700/5720 and any unlisted prerequisites remain unverified, not unrestricted.
- Unknown consent, placement, or prerequisite conditions cannot be satisfied by a client assertion. Unverified/blocked planned courses remain visible but do not contribute projected units or requirement coverage.
- Canonical completed coursework is accepted as the fictional academic record; planner checks do not retroactively invalidate earned transcript credit based on today's partial prerequisite catalog.
- Official PAWS cross-verification remains outstanding. Planned successful completion/current GPA is a projection, not enrollment permission, future grades, administrative graduation clearance, or an approved academic plan.
- No deployed build was tested or updated. The existing hosted startup still uses historical idempotent demo setup; a separate reviewed, credential-preserving remote academic update and deployment procedure is needed before hosting this version. The local updater intentionally refuses remote URLs.
- Chrome smoke artifacts are local and ignored: `dist/demo-smoke/student-dashboard.png`, `student2-dashboard.png`, `student-projected-audit.png`, `student2-projected-audit.png`, both `*-audit-top.png`, `admin-dashboard.png`, `mobile-login.png`.

## Local startup and demonstration

From PowerShell:

```powershell
Set-Location C:\Users\luzmi\source\repos\mypaws-redo-solo
npm run demo:start:local
```

Open Chrome at `http://localhost:3002/LoginUI/Main.html`. The current preview is already running there. If another local preview is already using port 3002, stop that preview with Ctrl+C in its terminal before restarting. Do not use the older preview on port 3001 to review this redesign.

The launcher reads the existing ignored `.env.demo.local`, verifies its local demo target, explicitly enables demo mode and credential publication, uses ephemeral independent signing secrets, and starts the app. It never runs setup/reset/migration. PostgreSQL must already be running; no installation or reseeding is required for this prepared workspace. No passwords are committed in these instructions.

1. Choose **Student Demo**, select **Alex**, enter the displayed demo email and password, and click **Sign In**. Review Dashboard, Degree Audit, Coursework, and Remaining Requirements.
2. In MyCAPS, add **CSE 5010**, **Fall 2027**. Click **Evaluate my plan**: earned 108, projected 120, overall GPA 3.583.
3. Open **PAWS → Run / manage audits**. Select **Include my planned courses**, then **Run Program**. Compare earned/enrolled/planned/deficit values. Run again with the checkbox off to see projected 117. Remove the plan and confirm the same reversal.
4. Log out. Choose **Jordan** and sign in with the displayed credentials. Start with an empty planner; add CSE 4310, CSE 4600, or CSE 5160 for Spring 2027 and evaluate to see conditional prerequisite eligibility.
5. Log out. Choose **Admin Demo**, enter its displayed credentials, and sign in. Only the two fictional student accounts are visible; administration stays read-only.
6. Use a second Chrome profile or Incognito window to confirm that the same demo student's browser plan starts empty and does not share edits.

Optional local academic inspection: `npm run demo:academics:inspect`. Explicit local update: `npm run demo:academics:update` (already applied; now a verified no-op). Do not use `demo:reset` for this academic version. To exercise deliberate rollback, use `node scripts/updateDemoAcademics.js --apply --rollback`.

Before any deployment: approve the academic policies and local review, inspect/backup the remote synthetic environment, prepare its separate safe update, review only intended branch files, and obtain explicit deployment approval. Nothing has been staged or committed here.

## Working tree at completion

Branch: `feature/demo-environment`. No files staged. The following includes preserved changes from earlier work, not only this implementation. Environment files and generated `dist/` artifacts remain ignored.

```text
 M .env.example
 M demo/.env.example
 M demo/README.md
 M demo/config.js
 M demo/fixture.js
 M demo/runtime.js
 M demo/setup.js
 M docs/demo-access.md
 M docs/demo-deployment.md
 M package.json
 M public/LoginUI/DegreeAudit.html
 M public/LoginUI/DegreeAudit.js
 M public/LoginUI/Demo.css
 M public/LoginUI/Demo.js
 M public/LoginUI/DemoPlanner.js
 M public/LoginUI/Login.js
 M public/LoginUI/Main.html
 M public/LoginUI/MyCAPS.html
 M public/LoginUI/MyCAPS.js
 M public/LoginUI/RemainingRequirements.js
 M public/LoginUI/RunDegreeAudit.html
 M public/LoginUI/RunDegreeAudit.js
 M public/LoginUI/StudentDashboard.html
 M public/LoginUI/StudentDashboard.js
 M public/LoginUI/StudentShell.css
 M public/LoginUI/StudentShell.js
 M render.yaml
 M routes/admin.js
 M routes/demo.js
 M routes/mycaps.js
 M routes/student.js
 M scripts/packageDemo.js
 M scripts/provisionDemo.js
 M scripts/setupDemo.js
 M scripts/startDemoDeployment.js
 M scripts/verifyDemoAuth.js
 M scripts/verifyDemoDatabase.js
 M tests/demoAdmin.test.js
 M tests/demoAuth.test.js
 M tests/demoBrowser.test.js
 M tests/demoFixture.test.js
 M tests/demoPlanner.test.js
 M tests/demoSetup.test.js
 M tests/helpers/demoHttp.js
 M tests/helpers/liveDemo.js
?? academic/
?? demo/academic-fixtures.js
?? demo/students.js
?? docs/audit-validation.md
?? docs/csci-local-implementation.md
?? docs/demo-v2-update.md
?? docs/official-audit-comparison.md
?? docs/srs-coverage.md
?? public/LoginUI/Dashboard.css
?? public/LoginUI/Planner.css
?? public/LoginUI/Planner.js
?? public/LoginUI/ProgressCharts.css
?? public/LoginUI/ProgressCharts.js
?? scripts/createLocalAdmin.js
?? scripts/createStudent3.js
?? scripts/inspectAllowedCourses.js
?? scripts/inspectCourseAttempts.js
?? scripts/inspectCourseOptions.js
?? scripts/inspectCourseStatuses.js
?? scripts/inspectDemoUpgrade.js
?? scripts/startLocalDemo.js
?? scripts/testStudentLockout.js
?? scripts/updateDemoAcademics.js
?? scripts/verifyAccountInterface.js
?? scripts/verifyAuditImports.js
?? scripts/verifyPlannerInterface.js
?? scripts/verifyRunningAudit.js
?? scripts/verifyStudentInterface.js
?? services/
?? tests/academic.test.js
?? tests/academicApi.test.js
?? tests/academicUpdate.test.js
```
