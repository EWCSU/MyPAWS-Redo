# Deployment Guide

## Run locally

Install Node.js 24.11.1, npm, Git and PostgreSQL 16. Chrome is needed for browser testing. From PowerShell:

```powershell
git clone https://github.com/EWCSU/MyPAWS-Redo.git
cd MyPAWS-Redo
git switch feature/demo-environment
npm.cmd ci
npx.cmd prisma generate
```

Follow the [local database setup guide](../demo/README.md) before starting the demo. Use a dedicated local demo database and ignored `.env.demo.local` file. Do not overwrite an existing database or environment file.

```powershell
npm.cmd run demo:start:local
```

Open http://localhost:3002/LoginUI/Main.html. The launcher checks the isolated database without resetting, seeding, or migrating it. Ordinary `npm start` uses the regular application environment and is not a replacement for the demo launcher.

## Current hosted application

The [live demo](https://mypaws-class-demo.onrender.com/) runs on Render. The verified deployment is still linked to the personal repository `Stjarnaluzka/mypaws-redo-solo`, branch `feature/demo-environment`, application commit `d029b86b9daa75f0237df7fce3d79db06d7ff822`. Copying documentation or code to the team repository does not change that connection.

| Setting | Value at verified release |
| --- | --- |
| Web service | `mypaws-class-demo` |
| Database service | `mypaws-demo-db` |
| Database | `mypaws_redo_demo`, PostgreSQL 16.16, V3 data |
| Auto-Deploy | Off |
| Blueprint Auto Sync | No |
| External database access | Disabled |
| Private presentation | Disabled |

Build command:

```sh
npm ci --include=dev && npx prisma generate && node scripts/packageDemo.js
```

Start command:

```sh
node dist/demo-release/scripts/startDemoDeployment.js
```

Health endpoint: `/api/health`. The package excludes private records, secrets, tests and maintenance artifacts. The hosted startup checks the database, applies existing migrations and runs guarded idempotent setup.

## Environment settings

Set values only in ignored local files or private hosting settings. Do not publish passwords, signing keys, mail credentials or connection strings.

| Purpose | Variables |
| --- | --- |
| Runtime | `NODE_VERSION`, `NODE_ENV` |
| Demo | `DEMO_ENABLED`, `DEMO_DATABASE_URL`, `DEMO_PUBLISH_CREDENTIALS`, `DEMO_TRUST_PROXY_HOPS` |
| Startup guard | `DEMO_DATABASE_WRITE_APPROVED` |
| Session security | `JWT_SECRET`, `DEMO_JWT_SECRET` |
| Demo accounts | `DEMO_STUDENT_PASSWORD`, `DEMO_STUDENT2_PASSWORD`, `DEMO_ADMIN_PASSWORD` |
| Private presentation | `DEMO_PRESENTATION_ENABLED` (false publicly) |

Keep the existing internal database URL, passwords and signing secrets. The production startup guard must remain set to the approved demo database name, `mypaws_redo_demo`. The temporary operator upgrade approval is separate and not needed for routine V3 deployment. Render supplies `PORT` and `RENDER_EXTERNAL_URL`. Do not import a regular or solo database environment into the hosted demo.

## Testing and redeployment

```powershell
npm.cmd test
npm.cmd run test:demo:browser
npm.cmd run demo:package
```

Use the prepared isolated database for local browser tests. Set `BROWSER_EXECUTABLE` if necessary. Review the package manifest before deploying. For an approved live acceptance run:

```powershell
$env:DEMO_SMOKE_URL='https://mypaws-class-demo.onrender.com'
node --test tests/demoBrowser.test.js tests/suggestedPlanBrowser.test.js
Remove-Item Env:DEMO_SMOKE_URL
```

These live tests do not need database credentials. The legacy `demo:verify:auth` and `demo:verify:db` scripts write V2 data and should not be used for routine V3 checks.

For an approved application update, keep automatic deploy/sync off, check code and database compatibility, save any necessary configuration without deploying, then use Manual Deploy to deploy the reviewed commit. Check logs, health, all three logins and student/admin workflows. Documentation-only updates do not need a deployment.

## Database maintenance

The hosted database is already V3. Do not replay earlier upgrades or reset it. Before any separately approved database changes, verify the target and ownership, create a private backup with compatible PostgreSQL tools, restore and compare it in an isolated server, and rehearse the update and rollback. Suspend the web service before incompatible transitions or destructive recovery. Preserve account hashes and signing secrets. Remove temporary external access and operator approval when finished. A code rollback does not undo database writes.

The verified release used PostgreSQL 16.16 backup and restore tools and a maintenance-only 180-second transaction window. The older 16.15 tools and ordinary 30-second update window caused issues. Keep the original detailed maintenance runbook and verified backups privately; this short guide is not a substitute for that runbook. Never use a database reset as recovery.

## Email and hosting limitations

The public demo displays a generated code instead of sending email. Private Alex email verification is optional for local use and disabled publicly. Its separate authorization and Gmail settings belong only in ignored configuration. Render Free blocks SMTP ports, so public login does not depend on mail. Pending verification codes are held in server memory and are cleared on restart; shared networks may encounter rate limits.

The free web service may sleep after inactivity. The recorded database expiration is December 23, 2026, at 2:49 PM Pacific. Arrange continued hosting and private backup retention before then.

References: [Render deployment](https://render.com/docs/deploys), [environment settings](https://render.com/docs/configure-environment-variables), [free service limitations](https://render.com/docs/free), [database backups](https://render.com/docs/postgresql-backups), [database access controls](https://render.com/docs/postgresql-creating-connecting#restricting-external-access), [PostgreSQL compatibility note](https://www.postgresql.org/message-id/E1xQQFr-000000003OT-3txh@gemulon.postgresql.org).
