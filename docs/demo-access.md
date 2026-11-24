# Class demo access

The existing public site is https://mypaws-class-demo.onrender.com. The refined
two-student implementation is local and has NOT been deployed automatically.

Choose Alex, Jordan, or Demo Admin. Read the labeled credentials, type BOTH email
and password into the empty fields, and select Sign In. Selection alone neither
fills inputs nor sends authentication requests. The submitted credentials are
verified through /api/demo/login. Manually enter the six-digit code displayed
on the verification screen, then select Verify & Continue. Public demo login
sends no email. Private presentation verification remains disabled by default.
See [final release instructions](final-release.md) for the current release status.

| Account | Email | Access |
| --- | --- | --- |
| Alex Demo | student@mypaws-demo.invalid | Own academic records and browser-session planner |
| Jordan Demo | student2@mypaws-demo.invalid | Own academic records and browser-session planner |
| Admin Demo | admin@mypaws-demo.invalid | Synthetic student overview/list, read-only |

Passwords are not committed. Local operators obtain them from ignored
.env.demo.local; hosted values are in the Render service environment. With
DEMO_PUBLISH_CREDENTIALS=true, only shared synthetic login codes are displayed
after hash verification. Never reuse private passwords. Database/signing secrets
are never returned to the browser.

The Dashboard shows name/program, overall GPA, one audit-section status graphic,
Next Steps, and four academic links. It makes no graduation-percentage or
academic-standing inference; standing is omitted because the API lacks it.
Detailed CSUSB/major GPA and units are under Latest audit academic details on
Degree Audit, explicitly separate from any historical report selected there.

Alex: 108 completed, 9 in-progress and 3 missing units; overall GPA 3.574.
Jordan: 33 completed, 13 in-progress and 74 missing units; overall GPA 2.988.
All source values reconcile with fictional course ledgers. Official PAWS accuracy
remains pending cross-verification; this is not an official graduation result.

MyCAPS edits survive reloads within the tab/browser session, never write to the
shared database, and never change audit status. Reset restores that student's
baseline. Login/logout clears the plan; separate browser contexts are isolated.
Same-browser tabs continue to share their authentication cookie.

Admin cannot unlock, modify, delete, export or read student academic pages.
Backend restrictions apply to direct requests too. Regular account login,
Gmail verification, lockouts and password recovery are unchanged.
