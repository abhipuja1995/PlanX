# FEATURE SPECIFICATION

Status: Done
<!-- Done 2026-12-09: checked live on the signed-in site with Project = SaaS Workspace; Overall, Overdue,
     Anomaly, MOM, Deprecated and Insights respected it and counts matched; cleared, counts returned (AC-007).
     Approved by the owner on 2026-12-09 ("approve filters"). Supersedes specs/features/meeting-notes-tab FR-005
     and specs/features/deprecated-list FR-005 (both said the dashboard filters do not apply). -->

## 1. Feature Name
Dashboard filters apply on every tab

## 2. Problem
The filter panel (Project, Created by, Assignee, Module, Cycle, Priority, State, Created
from/to) is only shown on Overall and Overdue. Anomaly, Insights, MOM and Deprecated ignore
it, and the Overall tab count ignores it too. A user who narrows to one project still sees
everything on the other tabs.

## 3. User Story
As a PlanX user, I want the filters I choose to apply on every tab, so that every list,
count and chart shows the same slice of work.

## 4. Scope
### In Scope
- The filter panel is shown on all six tabs; one set of filters, kept when switching tabs.
- Overall, Overdue, Anomaly, Insights (Summary and Clients), MOM and Deprecated all read the
  filtered list (still inside the chosen Workspace).
- Every tab count follows the filters (Overdue already does).
- Filter choices (people, states, modules, cycles) also come from deprecated items, so the
  Deprecated tab has choices to pick.
- The AI text in Insights is cleared when the filters change (as it is when the Workspace changes).

### Out of Scope
- The daily email (it never used the dashboard filters).
- Client health (Google Sheet figures, not issues): unchanged.
- The MOM and Deprecated title/key search boxes: unchanged, they narrow further.
- New filters.

## 5. Functional Requirements
FR-001: Filters are visible on every tab and keep their values when the tab changes.
FR-002: Each tab's list and figures use the filtered issues; Deprecated and MOM split
the filtered issues the same way they split the unfiltered ones today.
FR-003: Each tab count equals what its tab shows under the current filters.
FR-004: Changing a filter clears AI-written Insights text.
FR-005: With no filter set, every tab shows exactly what it shows today.

## 6. Business Rules
BR-001: Filters apply after the Workspace choice (Workspace limits, then filters narrow).
BR-002: Filtering never moves an item between tabs; Deprecated and meeting notes stay out of
Overall, Overdue, Anomaly and Insights.

## 7. User Journey
A user picks Project: SaaS Workspace and State: In Progress. Every tab then shows only those
items and its count matches.

## 8. Edge Cases
- Filters match nothing on a tab: that tab's existing empty message.
- A filter value exists only among deprecated items: it is still offered.

## 9. Data Requirements
Nothing stored or fetched; the same issues are re-sliced in the browser.

## 10. API Requirements
None.

## 11. Acceptance Criteria
AC-001: With a project filter set, Overall, Overdue, Anomaly, Insights, MOM and Deprecated each
show only that project's items.
AC-002: Every tab count matches its list under the filters.
AC-003: With no filters, all counts and lists equal today's.
AC-004: Deprecated and meeting-note items never appear on tabs they do not belong to.
AC-005: Changing a filter clears AI text on Insights.
AC-006: Tests cover the shared filtering and the tab splits; type check, lint and build pass.
AC-007 (live): the owner sets a filter and sees it respected on all six tabs.

## 12. Non-Functional Requirements
Filtering stays in the browser and must not slow the page noticeably at about 400 issues.

## 13. Dependencies
`specs/features/workspace-selector`, `specs/features/project-filter-all-projects`,
`specs/features/overdue-split`, `specs/features/meeting-notes-tab`, `specs/features/deprecated-list`.

## 14. Open Questions
None. Defaults chosen: filters apply to all six tabs, counts follow filters, Client health unchanged.

## 15. Definition of Done
Every acceptance criterion verified; AC-007 only after the deploy.
