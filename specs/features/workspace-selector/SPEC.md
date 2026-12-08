# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-11-28. -->

## 1. Feature Name
Workspace selector

## 2. Problem
Sales and client service, bug tracking and product development are mixed in one
dashboard. The existing Project filter only changes the Overall and Overdue
lists, not Anomaly, Insights, tab counts or the issue total.

## 3. User Story
As a PlanX user, I want to switch between dashboards for each area of work, so
that every number and list I see is about that area only.

## 4. Scope
### In Scope
- A "Workspace" selector in the dashboard header with one choice at a time:

  | Choice | Plane projects (identifiers) |
  |---|---|
  | All | every project PlanX loads |
  | Sales & Client Service | `CLIENTPROJ` |
  | Bugs | `QCRCAFIXES` |
  | Product & Development | `AGENTWORKS`, `PLATFORMEN`, `LEGAL`, `JATAYU` |
  | SaaS Workspace | `SAASWORKSP` (added 2026-12-08, `specs/features/saas-workspace`) |

  Changed by the owner on 2026-11-28: Platform Engineering (`PLATFORMEN`)
  replaced Builder, which was removed from the project list. Changed on
  2026-12-05: `LEGAL` and `JATAYU` added (`specs/features/product-view-legal-jatayu`).

- The same four tabs in every choice, limited to its projects
- A bug rule for the Bugs choice

### Out of Scope
- New measures, cards or charts (including sales or client-service measures)
- Switching between Plane workspaces (only `cr-product` is configured)
- Per-person access: every signed-in user can pick every choice
- The daily email
- Changing the choices without a code change
- Remembering the choice after a page reload, or putting it in the URL
- Plane requests and server routes

## 5. Functional Requirements
FR-001: The selector offers the choices above (five since 2026-12-08). PlanX opens on All.
FR-002: The choice limits everything computed from issues: lists, tab counts,
the header total, Anomaly and every Insights view, including AI text and what
is sent to generate it.
FR-003: The other filters offer only values found in the current choice. The
Project filter stays and offers only that choice's projects.
FR-004: Switching choices clears the other filters and any AI text generated
for the previous choice. The current tab stays open.
FR-005: Refresh, the 30-minute auto-refresh and background loading of cycle and
module data keep the current choice.

## 6. Business Rules
BR-001: Projects are matched by identifier, ignoring case.
BR-002: In Bugs, every item counts as a bug, with or without the `Bug` label,
in all bug figures, including the `Bug` row of the Insights tags card.
BR-003: In the other choices, including All, only items labelled `Bug` count as
bugs, as today.
BR-004: A loaded project that belongs to no named choice appears in All only.

## 7. User Journey
A user signs in and sees All. They pick Bugs: the header total, tab counts,
lists, Anomaly and Insights now cover Bot QC and Issue Fixes only. They pick All
to see everything again.

## 8. Edge Cases
- A choice with no issues: totals show 0 and the existing empty messages appear
- A choice whose project is not in `PLANE_PROJECT_IDENTIFIERS`: still listed,
  shows 0
- Switching while AI text is loading: text for the previous choice never
  appears under the new one
- Switching while data is loading or after a load error: no new behavior beyond
  the existing loading and error messages

## 9. Data Requirements
Uses the `project_identifier` already on every issue. Nothing is stored.

## 10. API Requirements
No change.

## 11. Acceptance Criteria
AC-001: Each choice shows issues from its projects only, on all four tabs.
AC-002: Header total and tab counts match the current choice.
AC-003: Filter choices, including Project, come from the current choice only,
and switching clears selected filters.
AC-004: In Bugs, an item without the `Bug` label counts in bug figures; in All
it does not.
AC-005: AI text from one choice is never shown under another.
AC-006: The choice survives a manual refresh.
AC-007: The selector works with a keyboard, has a visible label and focus
state, and fits a phone-width screen.
AC-008: Choice filtering and the bug rule have an automated check with no new
dependency. Type check and production build pass.

## 12. Non-Functional Requirements
- Performance: switching makes no new requests to Plane
- Security: a view, not access control. The browser already holds all allowed
  projects' data
- Accessibility: AC-007
- Design: matches the existing dashboard style
- Reliability and scalability: no change

## 13. Dependencies
Builds on the project allowlist and pagination fix (not yet committed). AI text
needs `XAI_API_KEY`, as today.

## 14. Open Questions
None. Approval pending.

## 15. Definition of Done
Every acceptance criterion must be verified.
