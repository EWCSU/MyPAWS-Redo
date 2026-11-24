# Deployment and acceptance testing

The existing application is deployed at [mypaws-class-demo.onrender.com](https://mypaws-class-demo.onrender.com).

| Item | Verified configuration |
| --- | --- |
| Repository | Stjarnaluzka/mypaws-redo-solo |
| Branch | feature/demo-environment |
| Application commit | d029b86b9daa75f0237df7fce3d79db06d7ff822 |
| Web service | mypaws-class-demo |
| Database service | mypaws-demo-db |
| Database/schema | mypaws_redo_demo / public, canonical V3 snapshots |
| Platform | Render Free, Oregon, one web instance, PostgreSQL 16.16 |
| Auto-Deploy | Off |
| Blueprint Auto Sync | No, confirmed in the dashboard |
| External database access | Disabled; empty IP allowlist |
| Private presentation verification | Disabled |

These values record the verified release, not continuous monitoring. This documentation update does not deploy a different application commit.

## Build and startup

```text
Node: 24.11.1
Build: npm ci --include=dev && npx prisma generate && node scripts/packageDemo.js
Start: node dist/demo-release/scripts/startDemoDeployment.js
Health: /api/health
```

Express listens on Render's `PORT`. The health endpoint checks database connectivity. Demo runtime sets Prisma's URLs to the isolated database before clients are created, and derives application origins from `RENDER_EXTERNAL_URL` unless explicitly overridden. Production cookies use Secure, HttpOnly, and SameSite=Lax; one trusted forwarding hop supports client-IP limits.

The hosted entry point validates the target, applies existing migrations, runs idempotent setup, and checks synthetic ownership before listening. It does not reset accounts or replace V3 audits on ordinary restarts. **Retain the existing `DEMO_DATABASE_WRITE_APPROVED` setting for exactly the demo database:** this approved startup path requires it even after an upgrade. It is an application guard, not a temporary PostgreSQL privilege grant.

The packager produces 99 allowlisted runtime files at the verified application revision. It excludes actual environment files, private data, backups, tests, development reports, the legacy admin application, and real-data import tools. Inspect `dist/demo-release/manifest.json`; do not copy the entire workspace into the runtime.

## Environment variable names

```text
NODE_VERSION
NODE_ENV
DEMO_ENABLED
DEMO_DATABASE_URL
DEMO_DATABASE_WRITE_APPROVED
DEMO_PUBLISH_CREDENTIALS
DEMO_TRUST_PROXY_HOPS
JWT_SECRET
DEMO_JWT_SECRET
DEMO_STUDENT_PASSWORD
DEMO_STUDENT2_PASSWORD
DEMO_ADMIN_PASSWORD
DEMO_PRESENTATION_ENABLED
```

Keep demo access and publication of only the shared synthetic credentials enabled. Keep private presentation disabled. SMTP is not required. Preserve existing passwords and signing secrets; changing password variables alone does not update stored hashes. The public config fails closed if the values do not match.

Render supplies `PORT` and `RENDER_EXTERNAL_URL`. Optional `APP_BASE_URL`/`CLIENT_ORIGIN` overrides must match the actual HTTPS origin. Keep the database's internal URL for the existing Render service. Do not import an entire local `.env`, upload Gmail/presentation secrets, or use the solo database URL. The historical `DEMO_DATA_UPGRADE_APPROVED` flag is unnecessary on current V3 data.

## Future approved redeployment

1. Run the regression and local browser suites, package the runtime, and review the intended release and manifest. Publish only to the personal feature branch.
2. Preserve the existing services/database/public URL and disable automatic deployment/sync. Review schema and data compatibility separately; a code deploy is not a database upgrade.
3. If data maintenance is required, follow the [backup, inspection, upgrade, and rollback safeguards](final-release.md) before deployment. The current database is already V3; do not replay the historical migration chain or reset it.
4. Review only the required environment keys. Use **Save only** to stage configuration; values take effect with the next deployment. Preserve existing credentials.
5. In the existing web service, use **Manual Deploy → Deploy a specific commit** for the reviewed revision. Resume the existing service first if it was suspended for maintenance. Do not create replacement resources or select a paid plan without separate approval.
6. Monitor build/start logs until Render reports the selected commit **live**. Confirm HTTP 200 at `/api/health` and the three intended account labels from `/api/demo/config` without logging credential values.
7. Run acceptance testing. On failure, stop further changes and use a compatible code/data recovery plan; a code-only rollback does not reverse database writes.

## Acceptance testing

For the prepared local demo, run `npm test` and `npm run test:demo:browser`. The local suite includes a mocked private-mail workflow. The legacy `demo:verify:auth`/`demo:verify:db` scripts perform V2 database writes and are not routine V3 checks.

For an approved public acceptance run:

```powershell
$env:DEMO_SMOKE_URL='https://mypaws-class-demo.onrender.com'
node --test tests/demoBrowser.test.js tests/suggestedPlanBrowser.test.js
Remove-Item Env:DEMO_SMOKE_URL
```

Use installed Chrome, or configure `BROWSER_EXECUTABLE`. These two workflows passed against the deployed release. They manually enter credentials and public codes for all three accounts, verify academic pages and suggestions, standard/What-If separation, planner add/edit/move/remove/reset, browser/student isolation, read-only admin denials, logout, and invalid-session rejection. They do not need database credentials or signing keys and do not persist planner changes to PostgreSQL.

Additional deployment acceptance verified incorrect-code rejection, no session before verification, public screen delivery, rejected private authorization, inaccessible private files, fictional-only public identities, and exact overall/major GPAs. The private-presentation browser case is local-only and uses captured mail. See [release results](final-release.md).

## Hosting limitations

The current free database expires **December 23, 2026, at 2:49 PM Pacific**. Arrange an approved continuation/data-retention plan before then. Free instances can sleep/restart, pending in-memory verification challenges are lost on restart, and Free SMTP ports are blocked. Keep the verified backups private; free PostgreSQL does not provide managed backup/PITR. No paid resources were introduced.

Sources: [Render Free](https://render.com/docs/free), [environment settings](https://render.com/docs/configure-environment-variables), [deployments](https://render.com/docs/deploys), [PostgreSQL backups](https://render.com/docs/postgresql-backups), and [Blueprint fields](https://render.com/docs/blueprint-spec).
