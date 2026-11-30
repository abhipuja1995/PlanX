# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-11-30 ("approved"). Pushing needs a separate OK. -->

## 1. Feature Name
Filter icon in the navigation bar on phones

## 2. Problem
On a phone the dashboard filters are stacked and fill the whole screen, so the
issues are far down the page. The tab bar also runs off the screen.

## 3. User Story
As a PlanX user on a phone, I want a filter icon in the navigation bar, so that
I see issues first and open the filters only when I need them.

## 4. Scope
### In Scope
- At widths below 640px: a filter icon button in the tab bar that shows and
  hides the existing filters
- A count of active filters on the icon
- Keeping the icon in view while the tabs scroll sideways

### Out of Scope
- Tablet and desktop layout
- New or changed filters and filtering rules
- A full-screen or bottom-sheet filter panel
- Other changes to the phone layout

## 5. Functional Requirements
FR-001: On a phone the filters start hidden.
FR-002: The icon shows and hides them below the tab bar.
FR-003: The icon shows how many filters are active, so hidden filters are never
a surprise.
FR-004: Hiding the filters keeps their values.
FR-005: The icon appears only on tabs that have filters (Overall and Overdue).

## 6. Business Rules
BR-001: Which issues are shown does not change.

## 7. User Journey
A user opens PlanX on a phone and sees the tabs and issues. They tap the filter
icon, pick a project, and tap the icon again. The icon shows 1.

## 8. Edge Cases
- The screen grows past 640px: the filters show as on desktop
- Switching tabs: filter values are kept, as today

## 9. Data Requirements
Nothing new is stored.

## 10. API Requirements
No change.

## 11. Acceptance Criteria
AC-001: At 375px, Overall and Overdue load with filters hidden and the icon
visible without scrolling the tab bar.
AC-002: The icon meets FR-002 to FR-004.
AC-003: Anomaly and Insights have no filter icon.
AC-004: At 640px and wider the dashboard is unchanged.
AC-005: The button has an accessible name that includes the active count, says
whether the filters are shown, works with a keyboard, is at least 44px square,
and is readable in both themes.
AC-006: Type check, tests and production build pass; no new dependency.

## 12. Non-Functional Requirements
Showing or hiding filters makes no new requests.

## 13. Dependencies
Dark and light themes (specs/features/theme-switching).

## 14. Open Questions
None.

## 15. Definition of Done
Every acceptance criterion is checked at phone and desktop width in both themes.
