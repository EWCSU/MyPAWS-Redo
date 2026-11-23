# MyPAWS Redo class demonstration

On the demo website, choose **Student Demo** or **Admin Demo**, then **Login**.
When public demo credentials are enabled, the shared credentials are filled in
from the server's runtime configuration. No account creation, Gmail access,
installation, import, or local database setup is needed by visitors.

Both accounts are fictional:

| Account | Email | Access |
| --- | --- | --- |
| Student Demo | student@mypaws-demo.invalid | Academic pages, display settings, browser-session MyCAPS |
| Admin Demo | admin@mypaws-demo.invalid | Synthetic account overview/list; read-only |

Passwords are never committed. For local operator access, read the two
`DEMO_*_PASSWORD` values in the Git-ignored `.env.demo.local` file. For hosted
access, they are generated and held in the Render service's environment settings.
With `DEMO_PUBLISH_CREDENTIALS=true`, the server intentionally makes ONLY those
two public demo passwords available to the login chooser after checking their
stored hashes. Database and signing credentials are never published.

The Student Dashboard shows 72 completed, 15 in-progress, and 33 remaining credits
out of an illustrative 120-credit curriculum. The source overall and major GPA
are 3.5. Degree Audit, Coursework, Remaining Requirements, MyCAPS, and Settings
use the existing interface. Academic data is entirely invented; official PAWS
accuracy is still pending cross-verification. This is not an official CSUSB audit.

MyCAPS changes stay in `sessionStorage` for that tab/browser session. They survive
reloads but do not write to PostgreSQL, change another visitor's plan, or change
audit status. Use **Reset demo plan** to restore the 11 starting planned courses.
Logging out/signing in starts again at the baseline. Separate browser contexts
have separate plans. Browsers may clone sessionStorage when duplicating a tab,
but subsequent edits remain independent. All tabs in a browser context share
the authentication cookie, so changing roles/logging out affects those tabs.

Demo Admin cannot unlock, modify, delete, export, or access student academic APIs.
Restrictions are enforced by the server even when requests are made directly.
Sessions expire after 30 minutes; sign in again through the chooser if needed.

Regular accounts retain their existing email-code login and password recovery.
The normal login option remains available; it does not grant access to the local
solo database through the demo deployment.
