# Final usability and What-If Degree Audit report

Local branch: feature/demo-environment. This report supersedes the earlier partial-Jordan-plan findings in student-experience-refinement.md. No schema changes, migrations, academic-record updates, credential changes, additional accounts, commits, staging, pushes, deployments, Render changes, or remote database operations were performed. Existing local work remains in place.

## Student experience

The standard audit uses completed/enrolled courses only; personal plans are not read by its GET endpoint. Run What-If Audit is available in MyCAPS and Run Degree Audit without a new main navigation item. The What-If page reads the current student-bound browser plan and reevaluates the full academic audit through the existing authenticated nonpersistent endpoint on every visit. It does not save a report or overwrite the standard audit.

What-If has a muted purple header/accent, purple planned-course records, purple planned segments and a clear heading. Completed requirements remain green, enrollment is amber, planned coverage is purple and remaining requirements are red. Actual status fields remain unchanged; a separate expectedStatusCode presents plan-covered requirements. One introductory explanation applies to the report. Complete/incomplete coverage uses the requested exact summary messages. Invalid/duplicate plans cannot produce successful coverage; unknown courses/invalid input receive an actionable error. A direct link returns to MyCAPS.

Exempt requirements remain in the underlying rules/API but are excluded from applicable/completed/outstanding counts and charts, and hidden under Requirements Not Applicable to Your Major. Remaining Requirements excludes them and consolidates recommendations by course, so HIST 1460 appears once with its overlapping GE and American Institutions uses. Individual audit requirements remain distinct. Names such as U.S. History, U.S. Constitution, California Government and Upper-Division Arts / Humanities replace internal labels.

Planner rows show course information and catalog units, with compact pencil/trash SVG buttons, descriptive accessible names/tooltips, 44-pixel minimum targets and keyboard focus styling. Semester headings show unit totals and recurring subtle Spring teal, Fall amber, Summer gold and Winter slate borders. Suggested and personal plans remain separate; personal baselines are empty. Add Course, suggested-plan actions, Run What-If Audit and secondary Reset Plan remain available. Save/edit/remove messages prompt a fresh What-If run. All personal edits stay in browser-session storage.

Terminology: Completed Units; Enrolled Units; Planned Units; Projected Total Units; Units Remaining; Units Remaining After Your Plan; Still Needed; Expected to Be Satisfied. Singular/plural course and unit explanations are corrected. Student pages retain the existing visual identity and layouts; login remains the only student-facing class-demo identification.

## Verified academic information and sources

Verification date: 2026-11-23. Catalog searches returned the 2026–27 edition. Several direct catalog requests returned HTTP 403; official-domain indexed course descriptions/PDF results supplied the matching text. No third-party prerequisite statements were used.

| Course(s) | Verified condition | Official source |
|---|---|---|
| CSE 5700 | CSE 2020 and CSE 2130 | [CSE catalog](https://catalog.csusb.edu/coursesaz/cse/) |
| CSE 5720 | CSE 2020 | [CSE catalog](https://catalog.csusb.edu/coursesaz/cse/) |
| ES 1000, ES 2200 | No course-specific prerequisite stated | [Ethnic Studies catalog](https://catalog.csusb.edu/coursesaz/es/) |
| HIST 1460 | No course-specific prerequisite stated; U.S. History/Constitution coverage | [History catalog](https://catalog.csusb.edu/coursesaz/hist/) |
| PSCI 2030 | No course-specific prerequisite stated; Constitution/state/local government coverage | [Political Science catalog](https://catalog.csusb.edu/coursesaz/psci/) |
| CAL 3300 | No course-specific prerequisite stated; upper GE conditions still apply | [Arts and Letters catalog](https://catalog.csusb.edu/coursesaz/cal/) |
| MUS 3670 | No course-specific prerequisite stated; upper GE conditions still apply | [Music course descriptions PDF](https://catalog.csusb.edu/coursesaz/mus/mus.pdf) |
| SSCI 3000, SSCI 3001 | No course-specific prerequisite stated; upper GE conditions still apply | [Social Sciences catalog](https://catalog.csusb.edu/coursesaz/ssci/) |
| MATH 2320 | MATH 2220 and MATH 2310, C− or better | [Mathematics catalog](https://catalog.csusb.edu/coursesaz/math/) |

Verified-no-course-prerequisite entries have an explicit verifiedNone marker and return verifiedNoCoursePrerequisites; missing catalog rules remain unverified. Consent and placement are not automatically satisfied. The unverified PHYS 2500L rule remains unverified; it does not block either student's already recorded coursework.

Upper GE planning requires 60 units before the target semester plus required lower-division written/oral communication and quantitative reasoning. Earlier enrolled/planned coursework qualifies only conditionally; invalid or out-of-season planned prerequisites cannot supply standing or unlock later courses. The supported CSCI ruleset's existing critical-thinking exemption is retained rather than silently adding a new degree requirement. This exemption's application to the university-wide foundation policy remains a modeled program exception requiring official PAWS/advising cross-verification. Sources: [CSUSB-hosted CSU GE executive order](https://www.csusb.edu/sites/default/files/CSU%20General%20Education%20Breadth%20Requirements-%20Executive%20Order%20-EO-%201100.pdf), [Registrar class levels](https://www.csusb.edu/registrar/registration/class-level), and the [current GE program](https://catalog.csusb.edu/general-education-program/). The executive order is an older policy document; current campus enforcement of exceptions is not claimed to have been independently certified.

Season guidance was reconciled against page 3 (PDF page index 2) of the [official Computer Science roadmap](https://www.csusb.edu/sites/default/files/upload/file/Computer%20Science%20Engineering%20Semester%20Roadmaps%20-%20Undergrad.pdf). Modeled Spring courses: CSE 3100, 4310, 5000, 5120/5140/5160, 4880, 5250. Modeled Fall courses: CSE 4010, 4550, 4600, 5700, 5720. Other courses have no confirmed season restriction in the limited catalog, so their placement remains an availability assumption. The roadmap is dated 2019 and is not a live section schedule. Its outdated credits/prerequisites do not override current catalog conditions or the approved transcript units. The planner and What-If validation enforce the modeled seasons; direct prerequisite checking reports availability separately from academic prerequisites. Existing enrolled records are not retroactively invalidated.

No GPA formula, earned-unit formula, major/elective allocation, requirement threshold, source-status interpretation for imported records, or transcript was rewritten. The evaluator change is confined to rejecting out-of-season planned rows before projected coverage. New eligibility checks feed the existing projected-unit/requirement evaluation.

## Generated plans and What-If results

### Alex

Current enrollment: CSE 4880 (3 units); CSE 5250 (3 units); CSE 5700 (3 units).

| Semester | Courses (units) | Semester units | Projected total |
|---|---|---:|---:|
| Fall 2027 | CSE 5010 (3) | 3 | 120 |

Baseline: 108 completed + 9 enrolled = 117 projected units, with no personal plan.

Accepted suggestion: completed 108; enrolled 9; planned 3; projected total 120; units remaining after plan 0; projected major units 89/89. Overall/CSUSB GPA remains 3.583; major GPA remains 3.584. All applicable requirements expected to be satisfied: true. Remaining requirements: 0. Estimated completion: Fall 2027, assuming successful completion and course availability. Actual academic eligibility remains false; no graduation is declared.

### Jordan

Current enrollment: CSE 2130 (3 units); MATH 2310 (4 units); MATH 2265 (3 units); ENG 1210 (3 units).

| Semester | Courses (units) | Semester units | Projected total |
|---|---|---:|---:|
| Spring 2027 | CSE 3100 (4); PHYS 2510 (4); PHYS 2510L (1); CSE 4100 (3); CSE 4310 (3) | 15 | 61 |
| Fall 2027 | CSE 4010 (4); CSE 4550 (3); CSE 4600 (3); CSE 5700 (3); CSE 5720 (3) | 16 | 77 |
| Spring 2028 | CSE 5000 (3); CSE 5250 (3); CSE 5120 (3); HIST 1460 (3); MUS 3670 (3) | 15 | 92 |
| Fall 2028 | PSCI 2030 (3); ES 1000 (3); SSCI 3000 (3); CSE 4200 (3); CSE 4610 (3) | 15 | 107 |
| Spring 2029 | CSE 4880 (3); CSE 5010 (3); CSE 5100 (3); MATH 2320 (4) | 13 | 120 |

Baseline: 33 completed + 13 enrolled = 46 projected units, with no personal plan.

Accepted suggestion: completed 33; enrolled 13; planned 74; projected total 120; units remaining after plan 0; projected major units 89/89. Overall/CSUSB GPA remains 3.424; major GPA remains 3.333. All applicable requirements expected to be satisfied: true. Remaining requirements: 0. Estimated completion: Spring 2029, assuming successful completion and course availability. Actual academic eligibility remains false; no graduation is declared.

## Testing

- npm test: 82 passed, 0 failed, 0 skipped. All 77 prior test cases remain, plus five What-If/rule tests. Old assertions expecting unknown CSE 5700 eligibility and Jordan's incomplete plan were updated for the newly verified information; coverage was not deleted. Existing imported-audit, authentication/email verification, session, ownership, admin and database-write restriction tests pass.
- Added coverage: verified no-prerequisite vs unknown rules; upper GE standing/foundations; roadmap season rejection; complete Jordan coverage; standard-versus-What-If separation; requirement-level planned statuses; exempt count exclusion; readable consolidated history recommendations; invalid/duplicate coursework; unchanged actual units/GPAs; reevaluation and removal.
- npm run test:demo:browser: 2 comprehensive Chrome workflows passed, 0 failed/skipped. Both students accept suggestions and run complete purple What-If reports, return to unchanged standard reports, and see incomplete coverage after plan removal. Both workflows retain editing/moving, semester/course/all-plan additions, alternatives, duplicate prevention, session isolation, logout, expired sessions and read-only admin checks.
- Browser reviews include eight student pages, mobile overflow checks, accessible icon names/tooltips, 44-pixel targets and keyboard focus and updated semester layouts. Screenshots under ignored dist/student-refinement/ include each student's what-if report and desktop/mobile planner. A viewport What-If screenshot is also in dist/demo-smoke/student-audit-top.png. No browser JavaScript errors were observed.
- npm run demo:package: 92 allowlisted runtime files packaged locally. git diff --check passed. No remote action followed.
- An initial updated-plan test exposed 13 elective units after a four-unit major course was used for free units. The planner now prefers a suitable non-major course for the final free-unit gap, preserving its existing 12-unit elective allocation test and yielding MATH 2320 as Jordan's four-unit free elective. No allocation calculation was changed.

## Files in this refinement

New:

- academic/student-presentation.js
- public/LoginUI/AuditReport.js
- tests/whatIf.test.js
- docs/final-usability-what-if.md

Modified (existing local edits preserved):

- academic/catalog.js
- academic/evaluate-prerequisites.js
- academic/evaluate.js (planned-season validation only)
- academic/suggest-plan.js
- academic/present-audit.js
- services/studentAudit.js
- package.json
- public/LoginUI/Coursework.js
- public/LoginUI/DegreeAudit.html
- public/LoginUI/DegreeAudit.js
- public/LoginUI/MyCAPS.html
- public/LoginUI/MyCAPS.js
- public/LoginUI/RemainingRequirements.js
- public/LoginUI/RunDegreeAudit.html
- public/LoginUI/RunDegreeAudit.js
- public/LoginUI/StudentDashboard.js
- public/LoginUI/StudentShell.css
- tests/academic.test.js
- tests/academicApi.test.js
- tests/suggestedPlan.test.js
- tests/demoBrowser.test.js
- tests/suggestedPlanBrowser.test.js

The runtime packager already recursively includes new academic/public modules and required no source change. Existing unrelated files, including previously modified Render files, were not edited by this task.

## Limitations and local review

The public class demo remains a fixed CSCI scenario, not an official PAWS/enrollment or live class-offering service. Provisional Area 4/UD-4 policies, the critical-thinking program exception, unknown unlisted course conditions and season assumptions remain documented. Both generated plans are complete under the configured supported rules, not an assertion of official administrative graduation clearance or guaranteed future offerings. No actual future GPA is predicted.

Open Chrome at http://localhost:3002/LoginUI/Main.html. The updated local preview is left running against the existing mypaws_redo_demo database. Choose Alex or Jordan, enter the displayed credentials and click Sign In. Follow Dashboard → Degree Audit → Remaining Requirements → MyCAPS. Add the suggested plan, then select Run What-If Audit. Return using Adjust MyCAPS Plan, edit/remove courses and rerun. Opening the standard Degree Audit shows the unchanged baseline. A separate browser context starts with an empty personal plan.

For a later restart from C:\Users\luzmi\source\repos\mypaws-redo-solo, run npm run demo:start:local. It starts only the app and never seeds, migrates or resets a database. No database-writing commands were run in this task; original solo and public Render databases were untouched. No secrets are included in this report.
