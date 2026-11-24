# Historical record: initial student experience and suggested planner

This record describes the earlier suggested-plan milestone. It is not the deployed-state guide or an operational runbook. Current plans, rules, and verified results are in [Student workflow and What-If Audit](final-usability-what-if.md), the [academic architecture](csci-local-implementation.md), and the [release record](final-release.md).

## Retained design decisions

- Keep detailed academic data on the relevant pages, with a minimal Dashboard and contextual next-step links.
- Separate generated suggestions from initially empty personal plans.
- Add courses, semesters, or whole suggestions atomically to browser-session storage; skip duplicates without discarding existing edits.
- Evaluate alternatives as replacements so they retain prerequisite ordering, requirement coverage, unit uniqueness, and workload limits.
- Use deterministic bounded planning with explicit blockers instead of treating unknown prerequisite rules as unrestricted.
- Preserve permanent imported-account planner behavior while denying persistent demo mutations.

The initial planner could not complete Jordan's plan because some course prerequisites and availability information were unresolved. That result was a historical catalog-coverage limitation, not a current academic result. Verified course conditions and season modeling subsequently resolved it; the current suggestion reaches 120 units and covers the configured requirements. Superseded semester tables are omitted to avoid presenting them as current advice.

## Historical validation

At this milestone, 77 local regression cases and two local Chrome workflows passed. They covered suggestions, ordering, corequisites, workload bounds, standing, major/elective allocation, GE/designations, alternatives, unchanged actual units/GPA, ownership, empty personal baselines, duplicate-free insertion, and browser isolation. These counts describe that milestone only; the completed release has broader coverage.

Academic references and current limitations are consolidated in the [source guide](final-usability-what-if.md#academic-sources). This historical summary does not replace official catalog or advising verification.
