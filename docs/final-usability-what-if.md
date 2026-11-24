# Student workflow, academic sources, and What-If examples

This is the current student-workflow and academic-source guide for the deployed CSCI demo. Architecture is documented separately in [Academic architecture](csci-local-implementation.md); operational and test status is in the [release record](final-release.md).

## Student experience

The standard audit uses completed/enrolled courses only; personal plans are not read by its GET endpoint. Run What-If Audit is available in MyCAPS and Run Degree Audit without a new main navigation item. The What-If page reads the current student-bound browser plan and reevaluates the full academic audit through the existing authenticated nonpersistent endpoint on every visit. It does not save a report or overwrite the standard audit.

What-If has a muted purple header/accent, purple planned-course records, purple planned segments and a clear heading. Completed requirements remain green, enrollment is amber, planned coverage is purple and remaining requirements are red. Actual status fields remain unchanged; a separate expectedStatusCode presents plan-covered requirements. One introductory explanation applies to the report. Complete/incomplete coverage uses concise requirement-level summaries. Invalid/duplicate plans cannot produce successful coverage; unknown courses/invalid input receive an actionable error. A direct link returns to MyCAPS.

Exempt requirements remain in the underlying rules/API but are excluded from applicable/completed/outstanding counts and charts, and hidden under Requirements Not Applicable to Your Major. Remaining Requirements excludes them and consolidates recommendations by course, so HIST 1460 appears once with its overlapping GE and American Institutions uses. Individual audit requirements remain distinct. Names such as U.S. History, U.S. Constitution, California Government and Upper-Division Arts / Humanities replace internal labels.

Planner rows show course information and catalog units, with compact pencil/trash SVG buttons, descriptive accessible names/tooltips, 44-pixel minimum targets and keyboard focus styling. Semester headings show unit totals and recurring subtle Spring teal, Fall amber, Summer gold and Winter slate borders. Suggested and personal plans remain separate; personal baselines are empty. Add Course, suggested-plan actions, Run What-If Audit and secondary Reset Plan remain available. Save/edit/remove messages prompt a fresh What-If run. All personal edits stay in browser-session storage.

Terminology: Completed Units; Enrolled Units; Planned Units; Projected Total Units; Units Remaining; Units Remaining After Your Plan; Still Needed; Expected to Be Satisfied. Singular/plural course and unit explanations are corrected. Student pages retain the existing visual identity and layouts; login remains the only student-facing class-demo identification.

## Academic sources

Sources were reviewed November 23, 2026, against the 2026–2027 catalog using official-domain descriptions and indexed official PDFs. They describe the configured teaching ruleset, not live registration availability.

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

Out-of-season planned rows are rejected before projected coverage. Prerequisite and season checks feed projected evaluation without modifying actual GPA, earned units, or imported source decisions.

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

## Validation and limitations

Both complete suggestions and standard/What-If separation passed local and deployed Chrome workflows. The completed release passed 92 local regression cases; see the [verified results](../README.md#testing-and-verified-release) for scope and private-fixture conditions.

The public demo remains an unofficial, entirely fictional CSCI teaching scenario. Provisional GE policies, the critical-thinking foundation exception, limited prerequisite coverage, and season assumptions remain subject to official PAWS/advising cross-verification. Planned coverage is conditional and does not predict future GPA, guarantee offerings, or declare graduation.
