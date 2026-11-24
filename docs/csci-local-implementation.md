# Computer Science academic architecture

The deployed demo uses the fixed `csci-2026-27-demo-v1` ruleset for a fictional Computer Science, B.S. scenario. This guide describes the current architecture; earlier implementation-session status and file inventories are superseded by the [release record](final-release.md).

## Academic data and evaluation

`academic/transcripts.js` contains the two independently authored fictional ledgers. `academic/catalog.js`, `academic/terms.js`, and `academic/rules/` define supported courses, term ordering, requirement thresholds, and explicit provisional policies. The evaluator calculates unique earned/enrolled units, weighted GPAs, exclusive major/elective allocation, GE/designations, American Institutions, residency, and actual/projected academic eligibility.

`services/studentAudit.js` adapts evaluator results to the existing student API envelopes. Demo routing occurs after authentication and derives the student from the session, not client-supplied identity. `POST /api/student/run-audit` and `POST /api/mycaps/preview` accept only plan-preview inputs; they never create academic records. Foreign audit IDs, supplied grades/credits/decisions, and permanent demo planner mutations are rejected.

Regular imported-account handlers continue using `utils/auditLogic.js`, `utils/auditGpa.js`, and `utils/prerequisites.js`. Imported source decisions remain distinct from the fixed demo evaluator. Private imported-audit regression inputs are not copied into the public environment or used to construct the fictional transcripts.

## Academic invariants

| Metric | Alex | Jordan |
| --- | ---: | ---: |
| Completed units | 108 | 33 |
| Enrolled units | 9 | 13 |
| Total before planned courses | 117 | 46 |
| Units remaining after current enrollment | 3 | 74 |
| Overall / CSUSB GPA | 387/108 = 3.583333… | 113/33 = 3.424242… |
| Major GPA | 276/77 = 3.584415… | 80/24 = 3.333333… |
| Completed major units | 77 | 24 |
| Enrolled major units | 9 | 10 |
| Initial personal planned courses | 0 | 0 |
| Complete suggested total | 120 | 120 |

Standard audits use completed/enrolled coursework only. A What-If Audit adds valid personal planned coursework, preserving actual units and GPA. Invalid, duplicate, out-of-season, or unverified planned courses cannot create successful projected coverage. Reaching 120 projected units alone is insufficient if another applicable requirement remains uncovered. Exempt requirements stay in the rules but are excluded from progress/completed/outstanding counts.

The [workflow and academic-source guide](final-usability-what-if.md) contains the complete current suggested plans, prerequisite references, season assumptions, and projected results.

## Suggested-plan architecture

`academic/suggest-plan.js` performs a deterministic bounded search over Spring/Fall terms. It prioritizes prerequisite-unlocking requirements, lower/upper major courses, AI alternatives, overlapping GE/designations, major electives, and remaining units. A course/corequisite bundle is accepted only when the evaluator confirms eligible or conditional coverage. Earlier planned coursework can unlock later terms; ordinary prerequisites cannot be moved into the same term. Senior standing precedes the seminar term, and workloads are bounded at 16 units.

Alternatives must preserve prior requirement coverage, unique unit accounting, prerequisite eligibility, and workload limits. Unresolved conditions are returned as blockers; unknown prerequisites never mean unrestricted eligibility. A completion term appears only when the projected plan is complete.

## Storage and snapshot compatibility

V3 snapshots in `demo/academic-fixtures.js` mirror canonical evaluation for compatibility with existing Prisma models. They are not the source of truth for demo calculations. Historical V1/V2 builders remain for upgrade recognition and regression tests.

The academic updater checks the exact target/schema, deterministic ownership, known audit/plan signatures, and account records. Writes use an advisory transaction lock and atomic replacement of only the known synthetic graphs/program metadata. Unexpected records or drift cause refusal. Original account IDs and hashes are retained; a V1→V2 upgrade also revokes old Alex sessions. V3 updates verify that account fields remain unchanged. See [maintenance safeguards](final-release.md) for remote procedure and transaction-window requirements.

Prisma's JSON serialization can round the last binary-floating-point digit in stored GPA summaries. Snapshot signatures normalize only those summaries to 12 decimal places. Transcript grades/units and evaluator arithmetic retain their original precision; meaningful academic differences still fail comparison. Regression coverage verifies this boundary.

Personal demo plans start empty and remain in student-bound `sessionStorage`; PostgreSQL never receives visitor planner edits. Login/logout clear demo plans. Same-browser tabs share authentication cookies; independent browser contexts isolate visitors. Regular accounts retain existing database-backed planner behavior.

## Academic limitations and sources

- `academic/rules/demo-policy.js` explicitly models provisional Area 4 History/Government and upper-division social-science requirements, with an additional lower-division social-science exemption. Changes need a reviewed ruleset/snapshot update.
- Initial synthetic grade eligibility uses the configured A/B records. Configurable grade points and course-specific prerequisite minima are separate; unsupported grade eligibility stays unverified.
- The limited catalog does not implement general transfer/AP equivalencies, repeats, substitutions, waivers, quarter conversions, other majors, or catalog years.
- Unknown consent/placement conditions cannot be cleared by client assertions. Recorded completed coursework is accepted as the fictional record rather than retroactively rechecked against a partial current prerequisite catalog.
- PHYS 2500L planning eligibility remains unverified because available laboratory descriptions disagree about corequisites. It does not invalidate already recorded coursework. CSE 5700/5720 conditions are verified in the current [source table](final-usability-what-if.md#academic-sources).
- Modeled roadmap seasons are not live section availability. The critical-thinking foundation exception and provisional GE policy still require official PAWS/advising cross-verification.
- Projected academic coverage is not enrollment permission, predicted grades, an approved academic plan, or administrative graduation clearance.

References: [Computer Science B.S.](https://catalog.csusb.edu/colleges-schools-departments/natural-sciences/computer-science-engineering/computer-science-bs/), [CSE](https://catalog.csusb.edu/coursesaz/cse/), [Mathematics](https://catalog.csusb.edu/coursesaz/math/), [Physics](https://catalog.csusb.edu/coursesaz/phys/), and [Registrar class levels](https://www.csusb.edu/registrar/registration/class-level).

## Validation

The release passed 92 local regression cases, three local Chrome workflows, two deployed Chrome workflows, and additional live numeric/security checks. Tests cover units/GPAs, allocation, prerequisites/corequisites, verified-none versus unknown rules, seasons, duplicate handling, standard/What-If separation, exemptions, coverage blockers, ownership, authentication, admin limits, update drift refusal, rollback, and idempotency. Private ZIP cases remain optional on fresh checkouts. Earlier milestone counts are historical; current results are in the [README](../README.md#testing-and-verified-release).
