# Deployed release and database maintenance

## Verified release record

MyPAWS Redo is deployed at [mypaws-class-demo.onrender.com](https://mypaws-class-demo.onrender.com).

- Application commit: `d029b86b9daa75f0237df7fce3d79db06d7ff822`, personal repository `Stjarnaluzka/mypaws-redo-solo`, branch `feature/demo-environment`.
- Render deployment: `dep-dc2luvetlv9c738h5rng`, confirmed live November 24, 2026.
- Existing services: `mypaws-class-demo` and `mypaws-demo-db`, Oregon. No replacement or paid resources were introduced.
- Database: PostgreSQL 16.16, `mypaws_redo_demo`, schema `public`, canonical V3 academic snapshots; 3 users, 2 students, 2 audits, and 2 initial empty plans.
- Original student/admin account IDs, login identities, roles, and password hashes were preserved. The documented V1→V2 transition revoked old Alex sessions. V3 preserved account fields and passed an idempotent rerun.
- All eight existing migration checksums matched the application commit. The release introduced no new schema migration.
- External database access is disabled again. Temporary local restore instances are stopped. Temporary operator write approval was not persisted.
- Auto-Deploy is Off. Blueprint Auto Sync is No as confirmed in the dashboard. Public verification is enabled; private presentation is disabled.

| Student | Completed | Enrolled | Overall GPA | Major GPA | Suggested total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Alex | 108 | 9 | 3.583 | 3.584 | 120 |
| Jordan | 33 | 13 | 3.424 | 3.333 | 120 |

Suggested coverage is conditional under the configured fictional ruleset. Actual GPA and earned units are independent of planned coursework. See the [academic sources and limitations](final-usability-what-if.md).

## Validation evidence

The application revision passed 92 local regression cases and three local Chrome workflows. Two public Chrome workflows passed against the actual deployment, covering all accounts, manual credentials/codes, academic pages, complete suggested plans, standard/What-If separation, planner edits and isolation, backend restrictions, logout, and invalid sessions. Additional live checks verified incorrect-code rejection, no authenticated session before verification, screen delivery, rejected private authorization, inaccessible private files, fictional-only identities, and exact units/GPAs.

The 92-case run included private imported-audit inputs available only in the prepared workspace. Those inputs are not published; related cases skip without them. The private-mail browser workflow uses captured mail. One separately authorized local Gmail probe was accepted by SMTP, but actual inbox receipt/code entry was not independently verified. No public authentication email was sent. Documentation changes do not constitute a new application test run.

## Backup and transaction compatibility

The successful backup was created with PostgreSQL **16.16** tools, restored into an isolated local **16.16** server, and compared record-for-record, including original account hashes and all eight migration records. Its SHA-256 was recorded and a matching second copy retained privately. The isolated clone also passed V1→V2→V3 upgrade, deliberate rollback, and idempotency rehearsals.

Two compatibility findings matter for future maintenance:

1. PostgreSQL 16.15 `pg_dump` emitted internal `pg_attver` options from the hosted 16.16 server; the older restore server rejected them. The archive decoded, but decoding alone did not establish restore usability. Fresh 16.16 tools and an actual restore rehearsal resolved the issue. Never strip unknown metadata to bypass validation.
2. The committed academic updater uses a 30-second transaction timeout. The hosted V3 rollback check took 31.6 seconds and the final apply took 30.7 seconds. An initial hosted attempt left a valid V2 intermediate state, which was recovered from the verified V1 backup while the web service was suspended. The successful retry used a **maintenance-only 180-second transaction window** and unchanged guarded update logic. No application timeout or academic calculation was changed.

Use compatible tools for `pg_dump`, `pg_restore`, `psql`, and the restoration server, not merely the same PostgreSQL major version. Separate portable binaries avoid changes to installed services or development databases. Verify executable versions and the running restore server's `server_version_num` before relying on a rehearsal. Sources: [PostgreSQL Windows binaries](https://www.postgresql.org/download/windows/) and [PostgreSQL compatibility notes](https://www.postgresql.org/message-id/E1xQQFr-000000003OT-3txh@gemulon.postgresql.org).

## Required maintenance safeguards

The hosted database is already V3. Routine redeployment does not require an academic update. Database writes, recovery, network changes, and new infrastructure require separate operator approval and an inspected target.

1. Confirm the existing Render database's hostname, database name, owner, PostgreSQL version, schema, migrations, synthetic ownership, academic version, and account identities. Stop on unexpected rows, mixed/private data, graph drift, missing migrations, or identity conflicts.
2. Keep automatic deployment and Blueprint sync off. Schedule maintenance without presentation traffic. Use only an approved internal connection or a temporary external allowlist entry for the operator's current IPv4 address with `/32`. Never permit `0.0.0.0/0`.
3. Store the external TLS URL and required account variables only in ignored `.env.render.private`. Do not import ordinary `.env`, put secrets in arguments/source/logs, or point to `mypaws_redo_solo`. Keep the existing Render application's internal URL unchanged.
4. Back up before any apply command, retain a protected second copy, and successfully restore/reconcile it in a separately approved isolated database. Do not use either existing local application database for rehearsal.
5. Rehearse the exact guarded update and rollback against that restored clone. Preserve existing account identities, hashes, signing secrets, student ownership, and admin restrictions. Stop on verification failures.
6. Suspend the existing web service before destructive recovery or incompatible data transitions. Keep the database running. Apply only the reviewed transition; do not reset/recreate a database, run `migrate reset`/`db push`, import private records, or replay V2 setup over unknown data.
7. Verify graph signatures, exact original account hashes, expected counts/metrics, and idempotency. Remove temporary operator approval and external access immediately afterward. Preserve the existing production startup write guard, which is required by the unchanged idempotent setup entry point.
8. Resume/deploy only a compatible reviewed application revision and complete live acceptance testing. A Render code rollback does not reverse database writes.

Private backups include account hashes and must remain outside Git, the public directory, and release artifacts. Retain protected copies until the release is accepted and follow an explicit retention policy. Existing local private reports are not public maintenance dependencies.

## Backup commands for approved Windows maintenance

Set `RELEASE_PG_BIN` to the separate portable 16.16 `bin` directory and `RELEASE_EXPECTED_HOST` to the existing database's external hostname from the dashboard. These are operator-process settings, not application configuration. Verify all four executable versions before connecting. Do not overwrite an existing backup.

```powershell
& (Join-Path $env:RELEASE_PG_BIN 'pg_dump.exe') --version
& (Join-Path $env:RELEASE_PG_BIN 'pg_restore.exe') --version
& (Join-Path $env:RELEASE_PG_BIN 'psql.exe') --version
& (Join-Path $env:RELEASE_PG_BIN 'postgres.exe') --version
node --env-file=.env.render.private -e 'const fs=require("fs"),path=require("path"),cp=require("child_process");const c=require("./demo/config").readConfig({DEMO_DATABASE_URL:process.env.DEMO_DATABASE_URL});const u=new URL(c.url);if(u.hostname!==process.env.RELEASE_EXPECTED_HOST||u.username!=="mypaws_demo_owner"||u.searchParams.get("sslmode")!=="require")throw Error("Target/TLS mismatch");const d="private-data/release-backups",f=d+"/before-next-release.dump";fs.mkdirSync(d,{recursive:true});if(fs.existsSync(f))throw Error("Preserve existing backup");const env={...process.env,PGHOST:u.hostname,PGPORT:u.port||"5432",PGDATABASE:"mypaws_redo_demo",PGUSER:decodeURIComponent(u.username),PGPASSWORD:decodeURIComponent(u.password),PGSSLMODE:"require"};const r=cp.spawnSync(path.join(process.env.RELEASE_PG_BIN,"pg_dump.exe"),["-Fc","--no-owner","--no-acl","--file",f],{env,stdio:"pipe",windowsHide:true,timeout:180000});if(r.error||r.status!==0){console.error("Backup failed; do not upgrade");process.exit(1)}console.log("Private backup created");'
& (Join-Path $env:RELEASE_PG_BIN 'pg_restore.exe') --list private-data/release-backups/before-next-release.dump > private-data/release-backups/before-next-release.list
if ($LASTEXITCODE -ne 0) { throw 'Archive inspection failed' }
Get-FileHash private-data/release-backups/before-next-release.dump -Algorithm SHA256
```

Archive listing and checksum checks are preliminary. Decode the complete archive privately, restore it into the approved temporary server with `--single-transaction --exit-on-error`, and compare every table and original account hash against a private pre-write snapshot. Confirm the restoration server reports version 16.16. Keep that server bound to localhost with private authentication and stop it when finished. Do not print data/hashes or treat a failed rehearsal as an acceptable backup.

## Inspection and guarded upgrades

For read-only ownership/version checks:

```powershell
node --env-file=.env.render.private scripts/inspectDemoUpgrade.js
node --env-file=.env.render.private scripts/updateHostedAcademics.js
```

The second command expects the existing three-account V2/V3 shape. Current V3 data should report inspection only with no pending academic updates. A legacy V1 environment has two accounts and needs a separately reviewed V1→V2 transition first; after a verified backup, `scripts/setupDemo.js --apply --upgrade-v2` performs that guarded transition and creates Jordan. It requires the exact demo write approval and all three account password variables. Ordinary reruns preserve existing hashes. The V2 transition and V3 update are separate transactions; failure in V3 does not undo an already committed V2 step.

For a separately approved remote V3 update, the following operator function retains target checks, transactions, advisory locks, drift checks, and credential-preservation logic while allowing a 180-second maintenance transaction window. It does not modify the committed updater or production runtime:

```powershell
function Invoke-ReviewedAcademicUpdate {
    param([switch]$Apply, [switch]$Rollback)
    if ($Rollback -and -not $Apply) { throw 'Rollback requires Apply' }
    $maintenanceFlags = @()
    if ($Apply) { $maintenanceFlags += '--apply' }
    if ($Rollback) { $maintenanceFlags += '--rollback' }
    node --env-file=.env.render.private -e 'const {readConfig}=require("./demo/config"),{update}=require("./scripts/updateDemoAcademics");const apply=process.argv.includes("--apply"),rollback=process.argv.includes("--rollback"),c=readConfig({DEMO_DATABASE_URL:process.env.DEMO_DATABASE_URL}),u=new URL(c.url);if(u.hostname!==process.env.RELEASE_EXPECTED_HOST||u.username!=="mypaws_demo_owner"||u.searchParams.get("sslmode")!=="require")throw Error("Target/TLS mismatch");if(apply&&process.env.DEMO_DATABASE_WRITE_APPROVED!=="mypaws_redo_demo")throw Error("Write approval missing");process.env.RUST_LOG="info";const {PrismaClient}=require("@prisma/client"),p=new PrismaClient({datasources:{db:{url:c.url}}}),transaction=p.$transaction.bind(p);p.$transaction=(fn,options)=>transaction(fn,{...options,timeout:180000});(async()=>{try{console.log(JSON.stringify(await update(p,{apply,rollback})))}catch(e){if(e.verifiedRollback)console.log("Rehearsal rolled back");else{console.error("Update refused or failed; sensitive details withheld");process.exitCode=1}}finally{await p.$disconnect()}})()' -- @maintenanceFlags
    if ($LASTEXITCODE -ne 0) { throw 'Maintenance stopped; inspect and recover before continuing' }
}
```

After inspection, backup validation, and isolated rehearsal, the approved order is inspection, deliberate rollback, apply, and verified no-op rerun. Temporarily set the operator-process write approval only for the write steps, restoring its previous value afterward:

```powershell
Invoke-ReviewedAcademicUpdate
$maintenanceApprovalBefore = $env:DEMO_DATABASE_WRITE_APPROVED
try {
    $env:DEMO_DATABASE_WRITE_APPROVED = 'mypaws_redo_demo'
    Invoke-ReviewedAcademicUpdate -Apply -Rollback
    Invoke-ReviewedAcademicUpdate -Apply
    Invoke-ReviewedAcademicUpdate -Apply
} finally {
    if ($null -eq $maintenanceApprovalBefore) {
        Remove-Item Env:DEMO_DATABASE_WRITE_APPROVED -ErrorAction SilentlyContinue
    } else {
        $env:DEMO_DATABASE_WRITE_APPROVED = $maintenanceApprovalBefore
    }
}
```

A final approved rerun must report `already current`, with all original account fields preserved by V3. These commands are not needed for the existing deployed V3 environment. Do not use historical `demo:reset` or database-writing legacy verifier scripts as routine checks.

## Recovery from a verified backup

Keep the web service suspended. Confirm the exact approved external hostname/database/owner and backup checksum. The following recovery replaces the demo database objects/data with the verified snapshot; it must never target a mixed or solo database. Supply explicit operator-process write approval only for this authorized recovery, then restore its prior value.

```powershell
node --env-file=.env.render.private -e 'const fs=require("fs"),path=require("path"),cp=require("child_process");const c=require("./demo/config").readConfig({DEMO_DATABASE_URL:process.env.DEMO_DATABASE_URL}),u=new URL(c.url);if(process.env.DEMO_DATABASE_WRITE_APPROVED!=="mypaws_redo_demo"||u.hostname!==process.env.RELEASE_EXPECTED_HOST||u.username!=="mypaws_demo_owner"||u.searchParams.get("sslmode")!=="require")throw Error("Recovery approval/target mismatch");const f="private-data/release-backups/before-next-release.dump";if(!fs.existsSync(f))throw Error("Backup missing");const env={...process.env,PGHOST:u.hostname,PGPORT:u.port||"5432",PGDATABASE:"mypaws_redo_demo",PGUSER:decodeURIComponent(u.username),PGPASSWORD:decodeURIComponent(u.password),PGSSLMODE:"require"};const r=cp.spawnSync(path.join(process.env.RELEASE_PG_BIN,"pg_restore.exe"),["--clean","--if-exists","--no-owner","--no-acl","--single-transaction","--exit-on-error","--dbname","mypaws_redo_demo",f],{env,stdio:"pipe",windowsHide:true,timeout:180000});if(r.error||r.status!==0){console.error("Restore failed; keep service suspended and investigate privately");process.exit(1)}console.log("Private demo backup restored");'
```

Compare every restored record and account hash to the pre-write snapshot, verify migration history and expected version/counts, then resume a compatible code version. Remove the temporary `/32` entry and temporary approval. If restoration or verification fails, keep the service suspended, preserve all backup/error artifacts privately, and stop further changes. Never continue deployment with an uncertified intermediate state.

The existing free database expires **December 23, 2026, at 2:49 PM Pacific**. An approved continuation and retention plan is required before expiration. See [deployment settings and acceptance testing](demo-deployment.md), [Render backup guidance](https://render.com/docs/postgresql-backups), and [external access controls](https://render.com/docs/postgresql-creating-connecting#restricting-external-access).
