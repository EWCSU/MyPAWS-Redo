# Final release and safe redeployment

This release is prepared on `feature/demo-environment` in the personal
`Stjarnaluzka/mypaws-redo-solo` repository. Publishing this branch is authorized;
deployment, remote database writes, and Render configuration changes are not.
This guide supersedes the earlier V2-only deployment reports.

## Verified release behavior

- Direct Alex, Jordan, and Demo Admin buttons display the corresponding public
  credentials. Selecting an account leaves both login inputs empty and performs
  no authentication. The former Student Demo/Admin Demo labels were literal
  current UI labels, not a caching-only problem. Both students previously lived
  behind a second selector; this release removes that ambiguity.
- All three accounts require submitted credentials and manual six-digit
  on-screen verification. Public verification sends no email. Private Alex
  presentation verification is retained and defaults off, including in
  `render.yaml`. No Gmail variables are required for public demo operation.
- Alex: 108 completed units, 9 enrolled units, GPA 3.583; Jordan: 33 completed
  units, 13 enrolled units, GPA 3.424. Canonical academic records/calculations
  were not changed during final release preparation. Both generated suggestions
  reach 120 projected units and cover the configured applicable requirements.
- Standard audits exclude personal planned courses. What-If audits evaluate
  those courses without changing actual GPA, earned units, or stored records.
  MyCAPS edits stay in student-bound browser-session storage. Admin access is
  backend-enforced read-only and limited to the synthetic accounts.
- `npm test`: 92 passed, no failures or skips. Packaged-runtime Chrome suite:
  3 passed, covering all accounts, academic pages/audits, planner edits and
  isolation, authorization failures, logout, and verification. Tests run with
  real SMTP unavailable; the public no-mail assertion covers all three accounts.

## Security and publication boundary

Review covers all tracked and untracked source paths, and exact local secret
values are compared in memory without printing them. No local credential file,
actual personal email, presentation key, signing secret, database password,
private imported student export, or generated test artifact is selected.
The existing `.env.example` templates contain only placeholders/defaults;
they are not actual environment files. Fictional test URLs/passwords and the
public university advising mailbox are intentional nonsensitive test/contact
content. The commit uses a GitHub noreply author address.

Historical local documents `docs/audit-validation.md` and
`docs/official-audit-comparison.md` describe actual private student academic
circumstances. They remain local and are excluded from publication. Unrelated
local account-creation/import-inspection scripts also remain unstaged; no local
work is deleted. Private ZIP-based regression inputs remain ignored. Those
tests run locally; a fresh checkout without private inputs skips only those
private-fixture cases, rather than publishing the inputs.

`scripts/packageDemo.js` produces a positive-allowlist runtime with 99 files.
It includes all academic rules, canonical fictional transcripts, services,
verification modules, static assets, existing Prisma files, and guarded upgrade
tools. It excludes local configuration, private exports, documentation, test
artifacts, the legacy admin app, and real-data import tools. The packaged server
was exercised directly, without running migrations/setup against the local DB.

## Current hosted state and blockers

Read-only Render inspection confirmed the existing `mypaws-class-demo` service
uses the personal feature branch, the expected build/start commands below, and
automatic deployment **off**. Its database is `mypaws-demo-db`, PostgreSQL 16,
database `mypaws_redo_demo`, owner `mypaws_demo_owner`, in Oregon. Public health
is HTTP 200; public configuration still exposes only the original two account
roles. The hosted environment therefore needs the guarded two-student and
canonical-academic upgrade before final acceptance.

The database has an empty external IP allowlist. Hosted read-only SQL inspection
was blocked, so its exact academic version/graph is **not certified**. No network
rule was changed. Before any upgrade, obtain an approved trusted connection,
back up and inspect the actual database. Do not assume a code redeploy completes
the V3 data upgrade: hosted startup only applies existing migrations and the
idempotent historical setup; the V3 updater is an explicit separate operation.

Free Render web services do not provide shell/SSH or one-off jobs. For this
existing free service, the practical owner-operated procedure below requires
separate approval to temporarily allow only the operator's current public IP
as a `/32` in the database Networking settings. Never allow all public IPs.
Alternatively use an independently approved internal execution environment.
Do not open access, add services, or change plans just by following this guide.

The database currently expires December 23, 2026 (2:49 PM Pacific). Confirm its
current expiration before class. Free databases have no managed backups/PITR;
take a logical backup. SMTP is unnecessary while presentation mode is disabled.
Sources: [Free limitations](https://render.com/docs/free),
[PostgreSQL backup instructions](https://render.com/docs/postgresql-backups).

## Required Render environment variable names

Preserve existing values; never regenerate existing account passwords or signing
secrets during this update. Add a new independent Jordan password only if absent.

```text
NODE_VERSION
NODE_ENV
DEMO_ENABLED
DEMO_PUBLISH_CREDENTIALS
DEMO_TRUST_PROXY_HOPS
DEMO_PRESENTATION_ENABLED
DEMO_DATABASE_URL
DEMO_DATABASE_WRITE_APPROVED
JWT_SECRET
DEMO_JWT_SECRET
DEMO_STUDENT_PASSWORD
DEMO_STUDENT2_PASSWORD
DEMO_ADMIN_PASSWORD
```

Render supplies `PORT` and `RENDER_EXTERNAL_URL`; runtime derives the correct
Prisma URLs and public origin. `APP_BASE_URL`/`CLIENT_ORIGIN` are optional explicit
overrides and must match the site's HTTPS origin if present. Do not import the
local `.env` or point any variable at `mypaws_redo_solo`.
Keep `DEMO_PRESENTATION_ENABLED=false`. No `EMAIL_USER`, `EMAIL_PASS`,
`DEMO_PRESENTATION_EMAIL`, `DEMO_PRESENTATION_ACCESS_KEY`, or
`DEMO_PRESENTATION_USE_SENDER` is needed on Render. Do not upload private local
presentation configuration. The temporary `DEMO_DATA_UPGRADE_APPROVED` startup
flag is unnecessary when the explicit operator upgrade below has completed.

## Safe remote database upgrade — only after separate approval

1. Keep automatic deployment off. Confirm the service/database names and exact
   external hostname in the existing Render dashboard. Schedule a brief period
   with no class traffic. Obtain the separately approved restricted connection
   described above. Do not create or select a replacement database.
2. In this checkout, privately create ignored `.env.render.private`. Include the
   existing database's **external** connection URL as `DEMO_DATABASE_URL`, with
   database name `mypaws_redo_demo`, schema `public`, and TLS required. Include
   `DEMO_DATABASE_WRITE_APPROVED=mypaws_redo_demo`, existing first-student/admin
   password values, and Jordan's new password under their existing variable
   names. Jordan's password must have 16+ characters, letters/digits, and at most
   72 UTF-8 bytes. Copy that same new value to Render later; never replace the
   existing two passwords. Do not include ordinary `DATABASE_URL`/`DIRECT_URL`.
   Confirm `git check-ignore .env.render.private` succeeds.
3. Back up **before** any apply command, using PostgreSQL 16 client tools. The
   following command passes connection secrets through child environment only,
   suppresses subprocess error details, and refuses to overwrite a backup:

```powershell
node --env-file=.env.render.private -e "const fs=require('fs'),cp=require('child_process');const c=require('./demo/config').readConfig();const u=new URL(c.url);if(u.username!=='mypaws_demo_owner')throw Error('Unexpected owner');fs.mkdirSync('private-data/release-backups',{recursive:true});const f='private-data/release-backups/pre-final.dump';if(fs.existsSync(f))throw Error('Backup exists; preserve it');const env={...process.env,PGHOST:u.hostname,PGPORT:u.port||'5432',PGDATABASE:'mypaws_redo_demo',PGUSER:decodeURIComponent(u.username),PGPASSWORD:decodeURIComponent(u.password),PGSSLMODE:'require'};const r=cp.spawnSync('C:/Program Files/PostgreSQL/16/bin/pg_dump.exe',['-Fc','--no-owner','--no-acl','--file',f],{env,stdio:'pipe'});if(r.error||r.status!==0){console.error('Backup failed; do not upgrade');process.exit(1)}console.log('Private backup created');"
& 'C:/Program Files/PostgreSQL/16/bin/pg_restore.exe' --list private-data/release-backups/pre-final.dump > private-data/release-backups/pre-final.list
if ($LASTEXITCODE -ne 0) { throw 'Backup archive inspection failed' }
```

   The backup includes password hashes and must remain private. Verify nonzero
   size, retain a protected second copy, and rehearse restoring to a separately
   approved disposable database before the live upgrade. Do not restore into
   either local application database for rehearsal.
4. Inspect the hosted target without writing:

```powershell
node --env-file=.env.render.private scripts/inspectDemoUpgrade.js
```

   Stop if ownership, target, exact known legacy graph, or counts fail. Expected
   versions/counts: V1 has 2 users/1 student/1 audit; V2/V3 has 3/2/2. Unexpected
   data needs investigation, not reset or forced replacement.
5. **Only for V1**, upgrade the exact known synthetic V1 snapshot to V2:

```powershell
node --env-file=.env.render.private scripts/setupDemo.js --apply --upgrade-v2
```

   This transaction preserves existing account IDs/emails/password hashes,
   revokes old Alex sessions, upgrades only his verified fictional graph/name,
   and adds Jordan. It does not rotate credentials. If already V2/V3, skip it.
6. Inspect, rehearse with transaction rollback, then apply the V3 academic update:

```powershell
node --env-file=.env.render.private scripts/updateHostedAcademics.js
node --env-file=.env.render.private scripts/updateHostedAcademics.js --apply --rollback
node --env-file=.env.render.private scripts/updateHostedAcademics.js --apply
node --env-file=.env.render.private scripts/updateHostedAcademics.js
```

   Check each command's exit code before continuing. Inspection must report
   `inspection only`; rehearsal must report rollback; apply must report `updated`
   or `already current`. A successful repeated apply reports `already current`.
   Exact graph checks and advisory locking prevent drift/duplication. The update
   replaces only known synthetic academic graphs with the canonical V3 snapshots,
   leaves initial personal plans empty, and verifies every User field is unchanged
   inside the same transaction. It refuses an unexpected graph, account, target,
   or stored plan rather than destroying it. Both V2 and V3 are recognized.
7. After verification, remove the temporary operator IP rule and protect/remove
   the private external connection file. Do not run `demo:reset`, `db push`,
   `migrate reset`, or any account-creation/import script. No new migration is
   required. Keep the original backup until the new release is accepted.

### Rollback

V3 rehearsal and any failed V3 apply roll back their transaction automatically.
The V1→V2 step is a separate transaction; if a subsequent V3 step fails, stop and
do not deploy. The V2 intermediate state remains; it is not silently undone.

For complete rollback, obtain approval to pause the demo web service, verify the
same external hostname/database/owner, and restore the pre-upgrade dump using
`pg_restore --clean --if-exists --no-owner --no-acl --single-transaction --exit-on-error`
with PGHOST/PGPORT/PGDATABASE/PGUSER/PGPASSWORD/PGSSLMODE supplied privately as in
the backup command. Never put the URL/password in command arguments. This
deliberately replaces the demo database's objects/data with the backup, including
its original accounts and hashes; it must not target a mixed or solo database.
Resume the previous code version only after restoring and validating the original
counts and account access. A code-only Render rollback does not undo data changes.

After those rollback approvals and target checks, the exact restore command is:

```powershell
node --env-file=.env.render.private -e "const fs=require('fs'),cp=require('child_process');const c=require('./demo/config').readConfig();if(process.env.DEMO_DATABASE_WRITE_APPROVED!=='mypaws_redo_demo')throw Error('Missing approval');const u=new URL(c.url);if(u.username!=='mypaws_demo_owner')throw Error('Unexpected owner');const f='private-data/release-backups/pre-final.dump';if(!fs.existsSync(f))throw Error('Backup missing');const env={...process.env,PGHOST:u.hostname,PGPORT:u.port||'5432',PGDATABASE:'mypaws_redo_demo',PGUSER:decodeURIComponent(u.username),PGPASSWORD:decodeURIComponent(u.password),PGSSLMODE:'require'};const r=cp.spawnSync('C:/Program Files/PostgreSQL/16/bin/pg_restore.exe',['--clean','--if-exists','--no-owner','--no-acl','--single-transaction','--exit-on-error','--dbname','mypaws_redo_demo',f],{env,stdio:'pipe'});if(r.error||r.status!==0){console.error('Restore failed; keep service paused and investigate privately');process.exit(1)}console.log('Private demo backup restored');"
```

This restore command is destructive to that demo target and is documented for
recovery only; it was not executed during release preparation.

## Exact Render redeployment — only after separate approval

1. Finish the backup/inspection/upgrade above. Select the **existing**
   `mypaws-class-demo` service. Keep repository `Stjarnaluzka/mypaws-redo-solo`,
   branch `feature/demo-environment`, automatic deployments Off. Do not create a
   new Blueprint/service/database or change resource names/plans.
2. Preserve existing DB URL, passwords, and signing secrets. Add the matching
   Jordan password if needed. Set `DEMO_PRESENTATION_ENABLED=false`. Keep demo
   enabled/public credentials enabled, database write approval for exactly
   `mypaws_redo_demo`, and one proxy hop. Remove an obsolete V2 upgrade flag.
   Choose **Save only**; values become active on the next approved deploy.
3. Retain these exact commands/settings:

```text
Build: npm ci --include=dev && npx prisma generate && node scripts/packageDemo.js
Start: node dist/demo-release/scripts/startDemoDeployment.js
Health check: /api/health
```

4. Use **Manual Deploy → Deploy a specific commit**, selecting the finalized
   feature-branch commit reported in the release handoff. Do not select main,
   change passwords, sync a replacement Blueprint, or clear the database.
5. Confirm startup/migration/setup succeeds, `/api/health` returns HTTP 200, and
   `/api/demo/config` advertises the three intended labels. Open a fresh browser
   session or hard reload after deployment. Manually test each account through
   on-screen verification and logout, both audits and suggestions, planner
   edits/isolation, and admin restrictions. No inbox access should be needed.
6. Optional automated public browser acceptance, from PowerShell:

```powershell
$env:DEMO_SMOKE_URL='https://mypaws-class-demo.onrender.com'
node --test tests/demoBrowser.test.js tests/suggestedPlanBrowser.test.js
Remove-Item Env:DEMO_SMOKE_URL
```

   The private presentation browser case is intentionally a local fake-mail test
   and is not part of public deployment acceptance.

Sources: [environment save behavior](https://render.com/docs/configure-environment-variables),
[manual deployment](https://render.com/docs/deploys#manual-deploys),
[Blueprint configuration](https://render.com/docs/blueprint-spec).

## Local preview

`npm run demo:start:local` starts the isolated existing local demo DB without
setup/migration/reset. Open `http://localhost:3002/LoginUI/Main.html`. If port 3002
is already occupied by the preview, use the existing server or stop that specific
preview before restarting it. Do not use ordinary `npm start` for this demo
preview: it reads regular application configuration. Private presentation remains
off unless explicitly enabled through its separate ignored local configuration.
