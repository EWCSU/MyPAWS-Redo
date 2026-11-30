# Project Documentation

## Purpose and scope

Our goal is to make degree planning easier for CSUSB students. The public version focuses on the Computer Science B.S. program and uses a fixed 2026-2027 demo ruleset. Alex and Jordan are fictional students, not copies of real transcripts.

## How the application works

The frontend uses HTML, CSS, and JavaScript. Node.js and Express handle requests, authentication, and academic calculations. Prisma connects the backend to PostgreSQL.

| File or folder | Purpose |
| --- | --- |
| `public/LoginUI/` | Student and account pages |
| `academic/transcripts.js` | Fictional coursework for Alex and Jordan |
| `academic/catalog.js`, `academic/terms.js`, `academic/rules/` | Courses, terms, and degree rules |
| `academic/suggest-plan.js` | Suggested semester plans |
| `services/studentAudit.js` | Connects academic calculations to the student APIs |
| `demo/academic-fixtures.js` | Generated academic snapshots for database compatibility |

The demo calculates results from coursework rather than using stored audit statuses as its source of truth. Existing imported-audit features remain separate and are not used to create public student records.

## Degree audit and planning

The audit checks major courses, general education, designations, American Institutions, GPA, residency, and total units. The configured major requires 89 units, and the degree requires at least 120. A course can satisfy more than one requirement when allowed, but its earned units are counted only once. Required major courses cannot also fill the major elective requirement.

GPA is calculated by weighting grades by course units. Enrolled and planned courses do not contribute to actual GPA or earned units. Requirements that do not apply to the major are excluded from progress counts.

The planner prioritizes remaining prerequisites and degree requirements, groups corequisites, considers modeled course seasons and standing, and limits suggested workloads to 16 units per semester. Earlier planned courses may conditionally unlock later courses. Missing or unverified conditions are not treated as automatic approval.

## Example student results

| Metric | Alex | Jordan |
| --- | ---: | ---: |
| Completed units | 108 | 33 |
| Enrolled units | 9 | 13 |
| Overall GPA | 3.583 | 3.424 |
| Major GPA | 3.584 | 3.333 |
| Completed major units | 77 | 24 |
| Planned units in full suggestion | 3 | 74 |
| Projected total with suggestion | 120 | 120 |

Alex is enrolled in CSE 4880, CSE 5250 and CSE 5700. His suggestion is CSE 5010 (3 units) in Fall 2027.

Jordan is enrolled in CSE 2130, MATH 2310, MATH 2265 and ENG 1210. His suggested plan is:

| Semester | Courses | Units |
| --- | --- | ---: |
| Spring 2027 | CSE 3100, PHYS 2510, PHYS 2510L, CSE 4100, CSE 4310 | 15 |
| Fall 2027 | CSE 4010, CSE 4550, CSE 4600, CSE 5700, CSE 5720 | 16 |
| Spring 2028 | CSE 5000, CSE 5250, CSE 5120, HIST 1460, MUS 3670 | 15 |
| Fall 2028 | PSCI 2030, ES 1000, SSCI 3000, CSE 4200, CSE 4610 | 15 |
| Spring 2029 | CSE 4880, CSE 5010, CSE 5100, MATH 2320 | 13 |

Both full suggestions cover the configured requirements if coursework is completed successfully and available. Actual graduation eligibility remains false for both students.

## Security and data storage

Passwords and verification codes are hashed. A session is issued only after successful server-side verification. Codes expire, are single-use, and have attempt and resend limits. Student identity comes from the authenticated session. The backend enforces student ownership and read-only demo administration.

Public demo plans are stored in the browser session rather than saved permanently to PostgreSQL. What-If evaluations do not overwrite standard audits. Public deployment uses a dedicated synthetic database and a restricted runtime package that excludes private files and secrets.

## Testing

The deployed application revision `d029b86b9daa75f0237df7fce3d79db06d7ff822` passed 92 local regression cases, three local Chrome workflows, and two live Chrome workflows. Testing covered academic calculations, prerequisite ordering, plan changes, audit separation, authentication, student isolation, and administrator restrictions. Additional live checks covered invalid codes and private-file protection. The database upgrade was also rehearsed against a restored backup.

Some private imported-audit cases skip on a fresh checkout without their private inputs. The private email browser workflow used captured mail; Gmail accepted one separate local test message, but real inbox receipt and code entry were not independently verified. Documentation changes are not a new application test run.

## Limitations

The demo does not support every major, catalog year, transfer/AP credit, repeat, substitution, or waiver. Some GE policies are provisional, including Area 4 and upper-division social science choices and the critical-thinking foundation exception. PHYS 2500L planning conditions remain unverified. Unknown conditions are not automatically approved. Course seasons come from a roadmap, not live registration availability. This is not an official PAWS report or administrative graduation decision.

## Academic sources

- [CSUSB Computer Science B.S.](https://catalog.csusb.edu/colleges-schools-departments/natural-sciences/computer-science-engineering/computer-science-bs/)
- [General Education](https://catalog.csusb.edu/general-education-program/)
- [CSE](https://catalog.csusb.edu/coursesaz/cse/), [Math](https://catalog.csusb.edu/coursesaz/math/), [Physics](https://catalog.csusb.edu/coursesaz/phys/)
- [Ethnic Studies](https://catalog.csusb.edu/coursesaz/es/), [History](https://catalog.csusb.edu/coursesaz/hist/), [Political Science](https://catalog.csusb.edu/coursesaz/psci/)
- [Arts and Letters](https://catalog.csusb.edu/coursesaz/cal/), [Music](https://catalog.csusb.edu/coursesaz/mus/mus.pdf), [Social Sciences](https://catalog.csusb.edu/coursesaz/ssci/)
- [Registrar class levels](https://www.csusb.edu/registrar/registration/class-level)
- [Computer Science roadmap](https://www.csusb.edu/sites/default/files/upload/file/Computer%20Science%20Engineering%20Semester%20Roadmaps%20-%20Undergrad.pdf) (2019 roadmap, used for modeled seasons rather than current credits or prerequisites)
- [CSU GE executive order](https://www.csusb.edu/sites/default/files/CSU%20General%20Education%20Breadth%20Requirements-%20Executive%20Order%20-EO-%201100.pdf) (older policy reference, not independent confirmation of current exceptions)

The reviewed catalog conditions include CSE 5700 requiring CSE 2020 and CSE 2130, CSE 5720 requiring CSE 2020, and MATH 2320 requiring MATH 2220 and MATH 2310 with C- or better. The reviewed ES 1000/2200, HIST 1460, PSCI 2030, CAL 3300, MUS 3670 and SSCI 3000/3001 descriptions state no course-specific prerequisites. Upper-division GE still has modeled foundation and 60-unit conditions. Official advising confirmation remains necessary for provisional exceptions.

Preserve the project's applicable licenses, upstream attribution, logo provenance, and any course-required disclosures. See the main README for attribution.
