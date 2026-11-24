# Student experience refinement — local implementation

Branch: feature/demo-environment. No staged changes, commits, pushes, deployment, Render actions, database updates, schema changes, or migrations in this refinement. The existing evaluator, transcript data, academic policies, authentication, credentials, student ownership and administrator authorization remain unchanged. Existing local work was preserved.

## UI refinements

Removed repeated student-page demonstration banners, developer explanations, source metadata wording and repetitive PAWS warnings. Login retains the class-demo identification and credential selection. Dashboard retains GPA/status chart/navigation and now derives Next Steps from audit deficits; both Dashboard and Remaining Requirements link directly to MyCAPS's Suggested Graduation Plan. No detailed unit/GPA breakdown was added to Dashboard. Degree Audit retains earned/enrolled/planned/projected details; Coursework uses readable relative terms. Remaining Requirements shows concise deficits, course options, prerequisites and Add to MyCAPS. MyCAPS uses the current layout and student-portal styles, with readable semester tables and stacked mobile rows.

Suggested plans are separate from personal plans. Both personal baselines remain empty. Course, semester and whole-plan actions use atomic browser-session insertion, skip duplicates across semesters, preserve existing edits, and never call a permanent planner-write endpoint. Eligible alternatives are checked as replacements through the existing evaluator. Personal editing, removal, reset and projected-progress evaluation remain available.

## Algorithm

A deterministic bounded greedy search advances Spring/Fall from the student's existing scenario term. It uses outstanding evaluator requirements and catalog candidates, prioritizes courses unlocking required major requirements, then lower division, upper division, AI, overlapping GE/designations, major electives and finally free units. It accepts a course/corequisite bundle only when the unchanged evaluator confirms satisfied or conditional eligibility. Earlier planned coursework may unlock a later semester; same-semester prerequisites do not. Senior standing must be reached before the seminar term. Known catalog term constraints are respected; absent offering information is explicitly an assumption, not a claim about actual availability. The workload cap is 16 units, with smaller final or blocked semesters.

The search stops when full projected academic coverage is confirmed or the bounded search cannot resolve the remaining catalog/prerequisite conditions. It does not assume missing prerequisite rules mean unrestricted eligibility. A completion term is displayed only for a complete conditional plan. Every unresolved requirement is returned as a blocker. Alternatives must preserve all previously covered requirements, unique unit accounting, prerequisite eligibility and workload capacity.

## Actual generated plans

### Alex

Currently enrolled: CSE 4880 — Ethics Senior Seminar (3 units); CSE 5250 — Parallel Algorithms and Programming (3 units); CSE 5700 — Compilers (3 units).

| Semester | Courses | Units | Projected total |
|---|---|---:|---:|
| Fall 2027 | CSE 5010 — Theory of Computation (3) | 3 | 120 |

Final calculated projection: earned 108; enrolled 9; planned 3; projected 120; projected total-unit shortfall 0; projected major units 89; projected major-unit shortfall 0. Actual overall/CSUSB GPA 3.583; actual major GPA 3.584. Actual academic eligibility: false; conditional projected coverage: true. Completion estimate: Fall 2027.

### Jordan

Currently enrolled: CSE 2130 — Machine Organization (3 units); MATH 2310 — Applied Linear Algebra (4 units); MATH 2265 — Statistics with Applications (3 units); ENG 1210 — Humanities and Writing (3 units).

| Semester | Courses | Units | Projected total |
|---|---|---:|---:|
| Spring 2027 | CSE 3100 — Digital Logic (4); PHYS 2510 — General Physics II (4); PHYS 2510L — General Physics II Lab (1); CSE 4100 — Computer Networking and Security (3); CSE 4310 — Algorithm Analysis (3) | 15 | 61 |
| Fall 2027 | CSE 4010 — Contemporary Computer Architecture (4); CSE 4550 — Software Engineering (3); CSE 4600 — Operating Systems (3); CSE 5000 — Formal Languages and Automata Theory (3); CSE 5120 — Artificial Intelligence (3) | 16 | 77 |
| Spring 2028 | CSE 5250 — Parallel Algorithms and Programming (3); CSE 4200 — Computer Graphics (3); CSE 4610 — Advanced Operating Systems (3); CSE 5010 — Theory of Computation (3); CSE 5100 — Advanced Computer Architecture (3) | 15 | 92 |
| Fall 2028 | CSE 4880 — Ethics Senior Seminar (3) | 3 | 95 |

Final calculated projection: earned 33; enrolled 13; planned 49; projected 95; projected total-unit shortfall 25; projected major units 83; projected major-unit shortfall 6. Actual overall/CSUSB GPA 3.424; actual major GPA 3.333. Actual academic eligibility: false; conditional projected coverage: false. Completion estimate: not available — unresolved requirements.

Remaining requirements (overlapping requirements do not represent separate degree-unit counts):

- Compilers: 3 units; CSE 5700: Confirm prerequisites with an advisor
- Database Systems: 3 units; CSE 5720: Confirm prerequisites with an advisor
- GE 6: 1 courses; ES 1000: Confirm prerequisites with an advisor; ES 2200: Confirm prerequisites with an advisor
- GE UD-3: 1 courses; CAL 3300: Confirm prerequisites with an advisor; MUS 3670: Confirm prerequisites with an advisor
- Area 4 — U.S. History and Constitution: 1 courses; HIST 1460: Confirm prerequisites with an advisor
- Area 4 — California Government: 1 courses; PSCI 2030: Confirm prerequisites with an advisor
- GE UD-4: 1 courses; SSCI 3000: Confirm prerequisites with an advisor; SSCI 3001: Confirm prerequisites with an advisor
- US-HISTORY: 1 courses; HIST 1460: Confirm prerequisites with an advisor
- US-CONSTITUTION: 1 courses; HIST 1460: Confirm prerequisites with an advisor; PSCI 2030: Confirm prerequisites with an advisor
- CA-GOVERNMENT: 1 courses; PSCI 2030: Confirm prerequisites with an advisor
- 120 earned degree units: 25 units; Additional earned units are needed.

Jordan's plan is deliberately **partial**, not a complete graduation path: 95 projected units leave 25 units and 6 major units unresolved. CSE 5700/5720 and the missing GE/institutions course options have unverified eligibility in the preserved catalog. The remaining GE/institutions requirements can overlap; they must not be added as independent credit totals. Once the 6 major units and five three-unit GE/institutions courses are confirmed, another four degree units would still be needed. No extra courses or eligibility rules were invented to close that gap. Verify and approve the missing catalog/prerequisite information before promising a complete Jordan plan. Alex's three-unit elective does provide complete projected coverage at 120 units, conditional on current enrollment and planned coursework being passed; he is never displayed as already graduated.

No unsupported alternative GE course is labeled eligible. Known eligible elective and AI alternatives are selectable; other options retain prerequisite review guidance. Provisional GE Area 4/UD-4 policy and official PAWS cross-verification remain documented in docs/csci-local-implementation.md and academic/rules/demo-policy.js, rather than repeated across student pages.

## Files changed in this refinement

New:

- academic/suggest-plan.js
- tests/suggestedPlan.test.js
- tests/suggestedPlanBrowser.test.js
- docs/student-experience-refinement.md

Modified (prior changes retained):

- academic/present-audit.js
- services/studentAudit.js
- package.json
- public/LoginUI/StudentShell.js
- public/LoginUI/StudentShell.css
- public/LoginUI/StudentDashboard.html
- public/LoginUI/StudentDashboard.js
- public/LoginUI/DegreeAudit.html
- public/LoginUI/DegreeAudit.js
- public/LoginUI/RunDegreeAudit.html
- public/LoginUI/RunDegreeAudit.js
- public/LoginUI/RemainingRequirements.html
- public/LoginUI/RemainingRequirements.js
- public/LoginUI/Coursework.html
- public/LoginUI/Coursework.js
- public/LoginUI/MyCAPS.html
- public/LoginUI/MyCAPS.js
- public/LoginUI/DemoPlanner.js
- public/LoginUI/Main.html
- public/LoginUI/Settings.html
- tests/demoPlanner.test.js
- tests/demoBrowser.test.js

No changes to academic/evaluate.js, academic/evaluate-prerequisites.js, academic/catalog.js, either transcript, Prisma files, imported-audit utilities, authentication handlers, demo accounts, or admin permissions. Suggested plans are generated through authenticated GET /api/mycaps/suggested-plan; student ownership comes only from the existing session. Admin and anonymous access are denied, and non-GET mutations remain forbidden. Regular imported-account routes are unchanged. No dependencies were added.

## Tests and review

- npm test: 77 passed, 0 failed, 0 skipped, including all 72 existing tests. The added tests cover deterministic suggestions, ordering, corequisite grouping, workloads, senior standing, AI/elective allocation, GE/designation coverage, complete Alex coverage, insufficient catalog handling, alternatives, unchanged actual units/GPA, authenticated ownership, empty baselines, mutation/admin denial and atomic duplicate-free bulk insertion.
- npm run test:demo:browser: both comprehensive workflows passed. The original three-account workflow retains authentication, own/foreign audit checks, admin denial, logout, expired sessions, Run Program and planner isolation. The new Alex/Jordan workflow checks suggestions, alternative selection, single-course/semester/entire-plan insertion, duplicate prevention, edit/remove/reset, browser-session isolation, empty server plans, meaningful Next Steps, terminology review across eight student pages, and mobile layout. No browser JavaScript errors.
- Browser test assertions were updated for the concise prerequisite wording and the new login/reset labels. The first alternative selected in the test was a valid four-unit elective, so its 121-unit projection was correct; the 120-unit scenario now explicitly selects a three-unit alternative. These initial test assertion failures were resolved without changing academic calculations.
- Desktop/mobile MyCAPS screenshots reviewed locally; saved under ignored dist/student-refinement/.
- npm run demo:package prepares 90 allowlisted runtime files locally. No secrets, private data, environment files or personal scripts are included. Nothing was deployed.

## Local preview

Open http://localhost:3002/LoginUI/Main.html in Chrome. Select Student Demo and Alex or Jordan, enter the credentials shown, and click Sign In. Follow View Suggested Graduation Plan from Dashboard. Try a single course, an entire semester, an eligible alternative and Add entire plan to MyCAPS. Evaluate the personal plan, then edit/remove/reset. A different browser context starts with an empty personal plan. Demo Admin remains read-only.

The updated preview is left running on port 3002 using the existing isolated local mypaws_redo_demo database. To start it again later from this workspace, run npm run demo:start:local. That launcher does not seed, migrate or reset any database. The original mypaws_redo_solo database and all remote resources remain untouched.
