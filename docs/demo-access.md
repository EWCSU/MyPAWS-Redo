# Public demo access

Open [MyPAWS Redo](https://mypaws-class-demo.onrender.com). No installation, registration, database setup, or inbox access is required.

1. Select **Alex**, **Jordan**, or **Demo Admin**.
2. Type the displayed email and password into the empty login fields and select **Sign In**.
3. Manually enter the six-digit code shown on the verification screen, then select **Verify & Continue**.
4. Log out when finished.

Selecting an account does not fill credentials, submit a login, or create a session. Public verification sends no email. Shared demo passwords are displayed by the application after server-side hash checks; their values are not committed.

| Account | Fictional login identity | Access |
| --- | --- | --- |
| Alex Demo | student@mypaws-demo.invalid | Own records and temporary personal plan |
| Jordan Demo | student2@mypaws-demo.invalid | Own records and temporary personal plan |
| Demo Admin | admin@mypaws-demo.invalid | Synthetic account overview/list, read-only |

| Student | Completed units | Enrolled units | Overall GPA | Major GPA | Suggested total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Alex | 108 | 9 | 3.583 | 3.584 | 120 |
| Jordan | 33 | 13 | 3.424 | 3.333 | 120 |

## Student workflow

Dashboard → Degree Audit → Remaining Requirements → MyCAPS → What-If Audit.

The standard audit includes completed and enrolled coursework only. In MyCAPS, review the separate Suggested Graduation Plan, add desired courses to the initially empty personal plan, and run a What-If Audit. Purple planned coverage reflects expected progress if coursework is completed successfully; it does not change actual GPA, earned units, or graduation status. Return to MyCAPS to edit the plan and rerun the report.

Personal edits survive reloads within the browser session and clear on login/logout or Reset Plan. Independent browser contexts isolate visitors; tabs share authentication cookies. Demo admin restrictions apply to direct backend requests as well as visible controls. It cannot modify accounts, unlock users, export records, or open student academic APIs.

## Scope and access limitations

All records are entirely fictional. The configured CSCI teaching ruleset is not an official CSUSB PAWS or graduation determination. Catalog coverage, season assumptions, and provisional policies are documented in the [academic guide](csci-local-implementation.md).

Codes expire after 10 minutes. Resend becomes available after 60 seconds. Repeated failed entries or requests are limited; shared networks can reach per-IP limits. Restarting the server clears pending codes and requires another sign-in. Private email presentation is disabled on the public deployment; regular-account email verification remains a separate flow.

The free service may take time to wake after inactivity. See [deployment status and limitations](demo-deployment.md).
