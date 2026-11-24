# Isolated fictional demo environment

The deployed application is available at [mypaws-class-demo.onrender.com](https://mypaws-class-demo.onrender.com). Visitors use the displayed Alex, Jordan, or Demo Admin credentials and manual on-screen verification. No local setup is required for visitors.

Current academic results and architecture are documented in the [project README](../README.md). The hosted database is already on V3. Historical V1/V2 fixtures exist for guarded upgrades and regression tests, not as current academic results.

## Existing local environment

With PostgreSQL running and the existing ignored `.env.demo.local` configured:

```powershell
npm ci
npx prisma generate
npm run demo:start:local
```

Open `http://localhost:3002/LoginUI/Main.html`. Startup does not seed, reset, or migrate. It accepts only the isolated local database `mypaws_redo_demo` on localhost:5432, owned by `mypaws_demo_owner`, with schema `public`. It never falls back to the regular database URL.

## Fresh local database installation

These steps are only for a new, dedicated local environment. Stop if the database, role, or credential file already exists. Do not run them against either existing application database or Render.

1. Install Node.js and PostgreSQL, then run `npm ci` and `npx prisma generate` from the repository root.
2. Connect to the local PostgreSQL maintenance database using an authorized administrator:

```powershell
psql -X -h localhost -p 5432 -v ON_ERROR_STOP=1 -U postgres -d postgres
```

Create the isolated role/database once; `\password` prompts privately:

```sql
CREATE ROLE mypaws_demo_owner LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
\password mypaws_demo_owner
CREATE DATABASE mypaws_redo_demo OWNER mypaws_demo_owner;
REVOKE ALL ON DATABASE mypaws_redo_demo FROM PUBLIC;
```

3. Exit psql with `\q`. Create `.env.demo.local` from the variable names in `demo/.env.example` only if the local file does not exist. Supply the isolated local connection URL and three independent synthetic account passwords. For these one-time setup writes, `DEMO_DATABASE_WRITE_APPROVED` must identify `mypaws_redo_demo`. Passwords require at least 16 characters, letters/digits, and at most 72 UTF-8 bytes. Never reuse personal passwords or commit configuration values.
4. Apply the existing migrations to this new local target. This command validates the local target before passing its URL to Prisma:

```powershell
node --env-file=.env.demo.local -e 'const {spawnSync}=require("node:child_process");const {localTarget}=require("./scripts/updateDemoAcademics");const c=localTarget(process.env);const r=spawnSync(process.execPath,[require.resolve("prisma"),"migrate","deploy"],{env:{...process.env,DATABASE_URL:c.url,DIRECT_URL:c.url},stdio:"inherit"});process.exit(r.status??1)'
```

5. Create the fictional starting fixtures, then inspect and apply the canonical V3 academic snapshots:

```powershell
node --env-file=.env.demo.local scripts/setupDemo.js --apply
npm run demo:academics:inspect
npm run demo:academics:update
npm run demo:academics:inspect
npm run demo:start:local
```

Check each command's exit status before continuing. The last academic inspection should report no pending updates. Existing account hashes are preserved on ordinary setup reruns. The public credential endpoint refuses mismatched environment passwords and stored hashes.

The Windows-only `scripts/provisionDemo.js` is a separate operator helper for an already-configured solo workspace. It reads existing administrator configuration, connects to the maintenance database, and creates only an absent demo role/database. It is not necessary for the manual fresh-install procedure above and must never be run over an existing demo environment.

## Safety and maintenance

- Demo records are entirely fictional. Keep real student exports, reviews, backups, and credentials private.
- Do not use `demo:reset` on V3; it is a historical reset path and is not an upgrade or credential-rotation procedure.
- Personal MyCAPS plans start empty and stay in student-bound browser-session storage. Shared PostgreSQL records are not edited by visitors.
- Demo admin access is server-enforced read-only and limited to the synthetic accounts.
- Public demo codes are visible challenges, not proof of inbox ownership. Regular accounts retain actual email verification.
- Local and hosted database updates need different target checks. Follow the [maintenance safeguards](../docs/final-release.md) for a separately approved remote operation.

See [testing and verified results](../README.md#testing-and-verified-release), [verification configuration](../docs/verification-and-presentation.md), and [Render deployment](../docs/demo-deployment.md).
