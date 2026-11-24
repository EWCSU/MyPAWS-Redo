# MyPAWS Redo

MyPAWS Redo is an unofficial CSUSB Software Engineering student project for exploring degree requirements and academic plans. The public demonstration supports a fixed **Computer Science, B.S. (CSCI), 2026–2027** teaching ruleset and two entirely fictional students. It is not an official PAWS report, registration system, or graduation decision.

**Live application:** [mypaws-class-demo.onrender.com](https://mypaws-class-demo.onrender.com)

## Public demo

Select **Alex**, **Jordan**, or **Demo Admin**. Type the credentials displayed for that account, select **Sign In**, and manually enter the six-digit code shown on the verification screen. Public demo authentication sends no email. Visitors need no installation, account registration, database access, or inbox access.

| Student | Completed units | Enrolled units | Overall GPA | Major GPA | Suggested plan total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Alex Demo | 108 | 9 | 3.583 | 3.584 | 120 |
| Jordan Demo | 33 | 13 | 3.424 | 3.333 | 120 |

Both suggested plans cover the applicable requirements under the configured ruleset, conditional on successful coursework and assumed availability. Planned courses do not change actual GPA or earned units. Personal plans start empty; suggestions must be added explicitly. All public academic records are synthetic and were not copied or anonymized from actual transcripts.

## Features

- Student Dashboard with GPA, requirement progress, and actionable next steps.
- Standard Degree Audit for completed and currently enrolled coursework.
- Remaining Requirements and Coursework views with readable requirement names.
- MyCAPS planning with course/semester editing, alternatives, duplicate prevention, and suggested graduation plans.
- Purple What-If Degree Audits that evaluate personal planned coursework against individual requirements, prerequisites, corequisites, residency, and unit thresholds.
- Student ownership checks and independent browser-session demo plans.
- Server-enforced, read-only demo administration limited to synthetic accounts.
- Existing regular-account password/email verification, recovery, lockout, and session protections.
- Optional private Alex email verification, disabled in the public deployment.

## Technology and architecture

Node.js 24.11.1, Express 5, Prisma 5, PostgreSQL 16, and a static HTML/CSS/JavaScript frontend. Authentication uses bcrypt, JSON Web Tokens, secure cookies, and rate limiting. Nodemailer/Gmail supports regular and optional private email verification. Node's test runner and Playwright with Chrome provide regression and browser coverage.

```text
Browser: public/LoginUI/
  -> Express routes and authentication middleware
  -> services/studentAudit.js: demo academic API adapter
  -> academic/: canonical fictional transcripts, catalog, evaluator, planner
  -> Prisma/PostgreSQL: identities and owned audit/plan snapshots
```

Demo requests derive student identity from the authenticated session. The evaluator reads `academic/transcripts.js`; stored V3 audit snapshots provide compatible database records, not the evaluator's source of truth. Demo MyCAPS edits remain in student-bound `sessionStorage`, and previews do not persist academic changes. Existing imported-account routes continue to use their source-status and GPA utilities.

The public deployment uses only `mypaws_redo_demo`. It must never point to `mypaws_redo_solo` or contain actual student imports. `scripts/packageDemo.js` builds an allowlisted runtime that excludes secrets, private data, tests, and development artifacts.

## Local installation and startup

Prerequisites: Node.js 24.11.1 with npm, PostgreSQL 16, and Chrome for browser tests. Use PostgreSQL **16.16 client tools and a compatible restore server** for the verified backup procedure.

```powershell
git clone https://github.com/Stjarnaluzka/mypaws-redo-solo.git
cd mypaws-redo-solo
git switch feature/demo-environment
npm ci
npx prisma generate
```

For an existing, configured local demo database and ignored `.env.demo.local`:

```powershell
npm run demo:start:local
```

Open [localhost:3002/LoginUI/Main.html](http://localhost:3002/LoginUI/Main.html). This launcher verifies the dedicated local database, enables public demo access, and starts the server without setup, migration, or reset. Restarting creates fresh local signing secrets and requires another sign-in.

For a fresh installation, follow the [isolated local database setup](demo/README.md) first. Do not overwrite existing environment files or seed an existing application database. Ordinary `npm start` reads the regular application environment; it is not a substitute for the isolated demo launcher. Regular/imported-account development needs its own authorized database and email configuration; real records must remain private.

## Environment variable names

Values belong in ignored local files or server-side hosting settings. No usable secrets are published in documentation.

| Purpose | Names |
| --- | --- |
| Regular database and authentication | `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET` |
| Application/runtime | `NODE_ENV`, `NODE_VERSION`, `PORT`, `APP_BASE_URL`, `CLIENT_ORIGIN` |
| Isolated demo | `DEMO_ENABLED`, `DEMO_DATABASE_URL`, `DEMO_JWT_SECRET`, `DEMO_PUBLISH_CREDENTIALS`, `DEMO_TRUST_PROXY_HOPS` |
| Shared synthetic credentials | `DEMO_STUDENT_PASSWORD`, `DEMO_STUDENT2_PASSWORD`, `DEMO_ADMIN_PASSWORD` |
| Guarded setup | `DEMO_DATABASE_WRITE_APPROVED`, `DEMO_DATA_UPGRADE_APPROVED` |
| Optional email/private presentation | `EMAIL_USER`, `EMAIL_PASS`, `DEMO_PRESENTATION_ENABLED`, `DEMO_PRESENTATION_EMAIL`, `DEMO_PRESENTATION_USE_SENDER`, `DEMO_PRESENTATION_ACCESS_KEY` |

Private presentation is disabled by default. Public verification needs no SMTP configuration. The local launcher generates its own independent signing secrets and reads only allowlisted presentation/mail settings from ordinary local configuration. See [verification modes](docs/verification-and-presentation.md) and [deployment configuration](docs/demo-deployment.md).

## Testing and verified release

```powershell
npm test
npm run test:demo:browser
npm run demo:package
```

The local Chrome suite requires the prepared isolated demo database and `.env.demo.local`. Configure `BROWSER_EXECUTABLE` if Chrome is not at the default Windows path. Private presentation browser tests use a captured mail transport and send no real email.

Verified for application commit `d029b86b9daa75f0237df7fce3d79db06d7ff822`:

- 92 regression cases passed locally, with no failures or skips in the prepared workspace.
- Three local Chrome workflows passed, including mocked private presentation verification.
- Two Chrome workflows passed against the actual deployed application, covering all three public accounts, academic pages, standard/What-If separation, complete suggestions, planner edits/isolation, read-only admin access, and logout.
- Additional live checks passed for incorrect verification codes, pending-session protection, fictional-only account identities, private-file protection, and exact student units/GPAs.
- The hosted V3 update passed credential-preservation and idempotency checks after a PostgreSQL 16.16 backup was restored and compared record-for-record.

Private imported-audit ZIPs are not distributed. Their conditional regression cases skip on a fresh checkout without those inputs; the 92-case result describes the prepared validation workspace. Screenshots and maintenance reports are ignored artifacts. Documentation-only changes do not constitute a new application test run.

For approved public acceptance testing, use the [two public browser workflows](docs/demo-deployment.md#acceptance-testing). The legacy `demo:verify:auth` and `demo:verify:db` helpers perform database-writing V2 setup and are not part of routine V3 validation.

## Current limitations

- The ruleset is a fixed teaching scenario, not complete support for all programs, catalog years, transfer/AP work, repeats, waivers, or official exceptions.
- Some GE policy choices remain provisional. Unknown course conditions remain unverified; roadmap seasons are not guaranteed offerings.
- Official PAWS cross-verification and administrative graduation clearance remain outside this demo's claims. Reaching 120 units alone does not establish academic coverage.
- Demo plans are temporary and clear on login/logout. Tabs share authentication cookies; independent browser contexts isolate visitors.
- Verification state is held in one server process. Restarting clears pending codes; multiple instances would need shared expiring state. Per-IP rate limits can affect visitors on a shared network.
- Render Free can sleep after inactivity and blocks outbound SMTP. Private email presentation is retained for local use and disabled publicly.
- The existing free database expires **December 23, 2026, at 2:49 PM Pacific**. Continuation requires a separately approved hosting/data-retention plan before expiration; no paid service has been selected.

## Documentation

- [Visitor access](docs/demo-access.md)
- [Academic architecture and limitations](docs/csci-local-implementation.md)
- [Student workflow, catalog sources, and suggested plans](docs/final-usability-what-if.md)
- [Verification modes](docs/verification-and-presentation.md)
- [Deployment and acceptance testing](docs/demo-deployment.md)
- [Release record and database maintenance safeguards](docs/final-release.md)
- Historical records: [V2 demo data](docs/demo-v2-update.md), [initial suggested-plan design](docs/student-experience-refinement.md)

## Attribution and disclosures

The project retains its upstream [EWCSU/MyPAWS-Redo](https://github.com/EWCSU/MyPAWS-Redo) history. Package manifests declare ISC; preserve applicable upstream and dependency license/copyright notices.

The logo contains embedded C2PA provenance identifying ChatGPT/gpt-image and OpenAI Media Service. That asset metadata is preserved. It describes image provenance, not a complete statement of application authorship. Retain any additional disclosures required by the course's academic policy.

Catalog citations and fictional-data/unofficial-project disclosures are part of the documentation. Main academic references are the [CSUSB Computer Science B.S. catalog](https://catalog.csusb.edu/colleges-schools-departments/natural-sciences/computer-science-engineering/computer-science-bs/) and the [course-specific sources](docs/final-usability-what-if.md#academic-sources).
