# FEATURE SPECIFICATION

Status: Done
<!-- Done again 2026-12-08: the owner confirmed SaaS shows in the live Project filter (AC-007, on the owner's word).
     Approved by the owner on 2026-12-08, with SaaS items in the daily email accepted.
     Was Done 2026-12-08 (the owner reported `SAASWORKSP` added to Render `PLANE_PROJECT_IDENTIFIERS`;
     AC-006 taken on the owner's word).
     Reopened 2026-12-08 at the owner's request ("Remove Saas from workspace and add under project"):
     see section 16. -->

## 16. Change of 2026-12-08: SaaS moves from the Workspace selector to the Project filter
- The "SaaS Workspace" choice is removed from the Workspace selector (four choices again).
  FR-001, FR-002, BR-002, BR-003 and AC-001, AC-002, AC-004 above no longer apply.
- `SAASWORKSP` stays in the loaded project list, so its items still appear in All, in the
  daily email, and as a choice in the dashboard's **Project** filter (built from the loaded items).
- Late non-bug SaaS items stay in the "other" group of Overdue (no Delayed Features rule for them).
- New AC-007: no Workspace choice is named "SaaS Workspace"; All still contains `SAASWORKSP` items.
- Done again when AC-007 is verified and the Project filter lists SaaS on the live site.

## 1. Feature Name
SaaS Workspace choice in the Workspace selector

## 2. Problem
The SaaS project (`SAASWORKSP`) has no dashboard of its own. PlanX does not even
load it today (`specs/features/project-allowlist` keeps it excluded).

## 3. User Story
As a PlanX user, I want a "SaaS Workspace" choice, so that every number and list I
see is about the SaaS project only.

## 4. Scope
### In Scope
- A fifth choice in the Workspace selector, after Product & Development:

  | Choice | Plane projects (identifiers) |
  |---|---|
  | SaaS Workspace | `SAASWORKSP` |

- The same four tabs, limited to that project (same behaviour as every other choice)
- Update `specs/features/workspace-selector/SPEC.md` (five choices) and
  `specs/features/project-allowlist/SPEC.md` (`SAASWORKSP` is no longer excluded)

### Out of Scope
- New measures, cards or charts
- Treating SaaS late items as Delayed Features (they appear as ordinary overdue items;
  Product & Development keeps that rule)
- Changing the daily email's content (but see section 13)

## 5. Functional Requirements
FR-001: The selector offers five choices; PlanX still opens on All.
FR-002: SaaS Workspace limits lists, tab counts, header total, Anomaly and Insights
to `SAASWORKSP`, by the same rules as every other choice.
FR-003: Items in `SAASWORKSP` also appear in All.

## 6. Business Rules
BR-001: Matched by identifier, ignoring case.
BR-002: Only items labelled `Bug` count as bugs in this choice (as in Product).
BR-003: Late open items in this choice go to the "other" group of the Overdue tab,
not to Delayed Features or Delayed Bugs.

## 7. User Journey
A user picks SaaS Workspace: the header total, tab counts, lists, Anomaly and
Insights now cover the SaaS project only.

## 8. Edge Cases
- `SAASWORKSP` not in `PLANE_PROJECT_IDENTIFIERS` or not visible to the Plane key:
  the choice is listed and shows 0
- No items: the existing empty messages

## 9. Data Requirements
Nothing stored.

## 10. API Requirements
No code change. `/api/issues` already returns every allowed project.

## 11. Acceptance Criteria
AC-001: SaaS Workspace shows `SAASWORKSP` items only, on all four tabs.
AC-002: A late non-bug `SAASWORKSP` item is in "other", never in features or bugs.
AC-003: A `SAASWORKSP` item appears in All.
AC-004: The existing selector checks still pass; the view tests cover the new choice.
AC-005: Type check, lint and production build pass.
AC-006 (live): after Render lists `SAASWORKSP`, the choice shows the project's items.

## 12. Non-Functional Requirements
Same as the Workspace selector. A view, not access control.

## 13. Dependencies
- Render `PLANE_PROJECT_IDENTIFIERS` must add `SAASWORKSP`, and the Plane key must see it.
- **Side effect:** the daily email reads the same list, so once `SAASWORKSP` is added
  the team's digests and anomaly emails include SaaS items too. The owner must accept
  this or keep SaaS out of the email in a separate change.

## 14. Open Questions
None. The owner accepted on 2026-12-08 that SaaS items also enter the daily email.

## 15. Definition of Done
Every acceptance criterion verified; AC-006 only after the Render change.
