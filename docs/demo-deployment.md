# Deployment and redeployment

For this finalized release, use [Final release and safe redeployment](final-release.md).
It supersedes the older V2-only procedure below and includes the canonical V3
academic update, backup/rollback, and default-disabled presentation verification.

**Existing public deployment:** https://mypaws-class-demo.onrender.com.
For the proposed two-student refinement, follow [the guarded v2 upgrade
instructions](demo-v2-update.md). This update has not been deployed and needs
owner approval before public database or hosting changes. Visitors now type the
displayed shared credentials; the chooser no longer fills credential inputs.

## Platform

`render.yaml` defines a NEW free Node.js web service and NEW free PostgreSQL 16
instance in Oregon. Database name is exactly `mypaws_redo_demo`; its network is
internal-only (`ipAllowList: []`). Use `create_new` for Blueprint planning. Never
adopt an existing resource or point the demo at `mypaws_redo_solo`.

Source: the owner's personal `Stjarnaluzka/mypaws-redo-solo` repository, branch
`feature/demo-environment`. No team repository or `main` push is required.
Automatic deployment is off; future deployments are deliberate/manual.

The free database expires after 30 days and the free web service can sleep after
inactivity. Free-tier limits and account requirements are controlled by Render;
do not upgrade or authorize charges automatically. Check the expiration shown
in the dashboard before the class presentation. Sources:
[free instances](https://render.com/docs/free),
[Blueprint fields](https://render.com/docs/blueprint-spec),
[web services](https://render.com/docs/web-services).

## Build/start configuration

- Node: 24.11.1.
- Build: `npm ci --include=dev && npx prisma generate && node scripts/packageDemo.js`.
- Start: `node dist/demo-release/scripts/startDemoDeployment.js`.
- Health: `/api/health`, including a live database query in demo mode.
- Port: Render's `PORT`; Express binds the platform's listening interface.
- TLS: Render's HTTPS endpoint. Production authentication cookies use Secure,
  HttpOnly, and SameSite=Lax. Render's external URL supplies the application's
  origin. The Blueprint configures one trusted proxy hop for client-IP limits.

The startup entry point validates the exact demo target, explicitly overrides
both Prisma URLs, applies only existing migrations, runs the idempotent setup,
and verifies synthetic account ownership before opening the HTTP listener.
It never resets the database on startup and never changes regular `.env`.
The ordinary `npm start` command does not run migrations or seed anything.

`scripts/packageDemo.js` builds a positive-allowlist runtime directory. It omits
all environment files, private-data, audit ZIPs, backups, personal documentation,
the old admin application, and real-data import/inspection scripts. The generated
`dist/demo-release/manifest.json` lists exactly what runs. `dist` remains ignored.
Do not replace this with a recursive copy of the entire local workspace.

## Environment

The Blueprint generates independent random `JWT_SECRET`, `DEMO_JWT_SECRET`,
`DEMO_STUDENT_PASSWORD`, `DEMO_STUDENT2_PASSWORD`, and `DEMO_ADMIN_PASSWORD`; none are source literals.
It references the NEW database's internal URL as `DEMO_DATABASE_URL` and sets:

    DEMO_ENABLED=true
    DEMO_PUBLISH_CREDENTIALS=true
    DEMO_DATABASE_WRITE_APPROVED=mypaws_redo_demo
    DEMO_TRUST_PROXY_HOPS=1
    NODE_ENV=production

`APP_BASE_URL` and `CLIENT_ORIGIN` default to `RENDER_EXTERNAL_URL` in demo mode.
If using another domain/host, set both explicitly to its HTTPS origin and set
the exact proxy-hop count for that host. Connection pools default to two
connections per Prisma client for this small demonstration deployment.

Do not configure Gmail credentials, solo database credentials, backups, or real
student imports on this service. The runtime needs only synthetic accounts.
Credential rotation requires operator reset against the approved demo database;
changing password environment variables alone does not overwrite existing hashes.
The public credential endpoint fails closed if hashes and runtime codes differ.

## First deployment

1. Connect Render and select the intended workspace. Review the NEW free
   resources in the Blueprint plan. Do not approve a paid plan or adoption.
2. Push the tested changes only to the personal demo branch, plan `render.yaml`,
   and approve that reviewed plan. Account verification/Git-provider connection
   may require a manual owner action in Render.
3. Wait for deployment to be live, then open its actual HTTPS URL and run the
   public smoke test below. Do not call an untested deployment complete.

## Tests

    npm test
    npm run demo:verify:auth
    npm run test:demo:browser

The regression suite includes the existing private-fixture tests when available;
fixtures themselves are never uploaded. Local auth/browser tests use only
`.env.demo.local` and the isolated local demo database. No Gmail is contacted.
The browser runner uses `playwright-core` and an installed Chrome browser.
On Windows it defaults to standard Chrome; elsewhere supply `BROWSER_EXECUTABLE`
or install Chrome. Screenshots are written to ignored `dist/demo-smoke`.

For the actual public site (substitute its tested origin):

    # PowerShell
    $env:DEMO_SMOKE_URL='https://YOUR-DEMO.onrender.com'
    npm run test:demo:browser

Public smoke tests use the published shared credentials. They do not need the
database URL or signing keys and do not write to PostgreSQL. They cover both
roles, login/logout, wrong credentials, dashboard GPA, audit, remaining
requirements, coursework, settings, MyCAPS create/edit/delete/reset, independent
browser contexts, admin restrictions, stale-cookie rejection, and mobile layout.
Cryptographic expiry, revocation, and unchanged regular MFA are tested locally.

## Future changes

Continue on `feature/demo-environment`. Run the regression/browser tests and
`npm run demo:package`; review the manifest and staged diff for private data.
Commit only authorized application/demo files and push to the personal branch.
Trigger a manual deploy for this demo service, wait for live status, then rerun
the public smoke test. Do not modify the original local application environment,
the solo database, the team repository, or any unrelated live service.
