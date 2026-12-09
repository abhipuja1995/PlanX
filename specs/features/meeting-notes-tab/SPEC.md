# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-11-30: "Approved and Publish". -->

## 1. Feature Name
Meeting notes (MOM) in their own tab, not counted as anomalies

## 2. Problem
Minutes of meeting are stored as Plane items. They have no dates or owner, so
the dashboard and the daily email report them as anomalies.

## 3. User Story
As a lead, I want meeting notes listed on their own, so that anomalies show only
real work that is missing information.

## 4. Scope
### In Scope
- A top-level `MOM` tab listing meeting notes
- Leaving meeting notes out of the `Anomaly` tab and its count, the Insights
  `Anomalies` and `No Due Date` cards, and the incomplete-data daily email

### Out of Scope
- Counts and lists in `Overall`, `Overdue` and other Insights figures
- Creating or editing notes; the text inside a note
- The Clients view, which already treats notes separately

## 5. Functional Requirements
FR-001: An item is a meeting note if it is in the `Minutes of Meeting` module,
or its title contains the word `MOM` or the words `Minutes of Meeting`,
ignoring case.
FR-002: The `MOM` tab shows the notes of the chosen workspace view, with a count.
Each row has the item key and title (linking to Plane), client where known,
project, state, creator and created date. Newest first.
FR-003: With no notes in the view, the tab says so.
FR-004: Notes are left out of the places listed under In Scope.
FR-005: ~~The dashboard filters do not apply to the `MOM` tab.~~ Superseded 2026-12-09 by
`specs/features/filters-all-tabs`: the dashboard filters now apply to the `MOM` tab.

## 6. Business Rules
BR-001: Nothing changes in Plane.

## 7. User Journey
A lead opens `MOM` to read the meetings, and opens `Anomaly` to fix work items.

## 8. Edge Cases
- Module data still loading or unavailable: the title rule still applies, and
  the tab says that the list may be incomplete
- A word such as `Momentum` in a title does not make it a note

## 9. Data Requirements
Uses data already loaded. The daily email does not load modules, so it uses the
title rule only.

## 10. API Requirements
No change.

## 11. Acceptance Criteria
AC-001: The tab meets FR-002, FR-003 and FR-005 in every workspace view.
AC-002: No meeting note is counted or listed in any place named in section 4.
AC-003: The email's other digests are unchanged.
AC-004: Both themes, 375px and keyboard work.
AC-005: The rule has automated tests; type check and production build pass; no
new dependency and no extra Plane requests.

## 12. Non-Functional Requirements
No change.

## 13. Dependencies
None.

## 14. Open Questions
None blocking. Recommended and open to change: also leave notes out of the daily
email's incomplete-data digest; keep them in `Overall`.

## 15. Definition of Done
Every acceptance criterion is verified.

## 16. Review and tests (2026-11-30)
Tests in `tests/unit/notes-and-deprecated.test.mjs` failed before the code; all
tests, type check and build passed. Browser, made-up data: notes only in `MOM`,
none in `Anomaly`; contrast in both themes; 375px. TypeScript review: one medium
finding (no warning when a Sales module failed), fixed and not reviewed again.
Known limit: a failed module lookup outside Sales is not flagged, so a note
known only by its module could be missed there.
