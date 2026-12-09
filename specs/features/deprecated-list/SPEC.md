# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-11-30: "Approved and Publish". -->

## 1. Feature Name
Deprecated tickets in their own list

## 2. Problem
Deprecated tickets stay in the dashboard with live work. They are listed in
`Overall`, and those with missing details are counted as anomalies.

## 3. User Story
As a lead, I want deprecated tickets out of my lists and figures, and listed on
their own, so that I see only live work and can still look one up.

## 4. Scope
### In Scope
- Taking deprecated tickets out of `Overall`, `Overdue`, `Anomaly`, `Insights`
  (cards, charts, reports and Clients), tab counts, the total in the header and
  the filter choices
- A top-level `Deprecated` tab listing them

### Out of Scope
- Changing anything in Plane
- Other cancelled tickets
- The daily email, which already leaves out cancelled and completed tickets

## 5. Functional Requirements
FR-001: A ticket is deprecated when its state name starts with `Deprecat`,
`Depricat` or `Depreciat`, or is spelled `Depriciated`, ignoring case and spaces
at either end.
FR-002: Deprecated tickets appear only in the `Deprecated` tab.
FR-003: The tab shows those of the chosen workspace view, with a count. Each row
has the ticket key and title (linking to Plane), project, creator, assignee,
created date and last updated date. Most recently updated first.
FR-004: With none in the view, the tab says so.
FR-005: A search box in the tab filters the list by key or title. ~~The dashboard
filters do not apply there.~~ Superseded 2026-12-09 by `specs/features/filters-all-tabs`:
the dashboard filters now apply to this tab too, and the search narrows further.

## 6. Business Rules
BR-001: Only the Plane state decides. A title or label that mentions
deprecation does not.

## 7. User Journey
A lead sees live work in every other tab, and opens `Deprecated` to find an old
ticket.

## 8. Edge Cases
- A live ticket whose parent is deprecated: it stays in the live lists
- A deprecated ticket that is also a meeting note: it is listed as deprecated

## 9. Data Requirements
Uses data already loaded.

## 10. API Requirements
No change.

## 11. Acceptance Criteria
AC-001: No deprecated ticket is counted or listed anywhere named in section 4.
AC-002: The tab meets FR-003 to FR-005 in every workspace view.
AC-003: Both themes, 375px and keyboard work.
AC-004: The rule has automated tests; type check and production build pass; no
new dependency and no extra Plane requests.

## 12. Non-Functional Requirements
No change.

## 13. Dependencies
The state name used in Plane on 2026-11-30 (`Depriciated`).

## 14. Open Questions
None blocking. Recommended and open to change: the one ticket in the `Cancelled`
state stays in the live lists as today.

## 15. Definition of Done
Every acceptance criterion is verified, and the counts match Plane on the live
site.

## 16. Review and tests (2026-11-30)
Tests in `tests/unit/notes-and-deprecated.test.mjs` failed before the code; all
tests, type check and build passed. Browser, made-up data: none in `Overall`,
`Overdue`, `Anomaly` or the state filter; tab, search and empty states; contrast;
375px. TypeScript review: no place found that can still include one; one low
spelling finding, fixed with a test. Note: client flags come from live tickets,
so a client whose only `Client Dropped` or requirements ticket is deprecated
loses that flag in the Clients view.
