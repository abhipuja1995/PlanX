# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-12-05 ("approve"). Asked for on 2026-12-04: "Jatayu and legal also should be part of Product & Development". -->

## 1. Feature Name
Legal and Jatayu inside the Product & Development workspace

## 2. Problem
The `Product & Development` workspace shows only `AGENTWORKS` and `PLATFORMEN`.
The Legal (`LEGAL`) and Jatayu (`JATAYU`) projects are loaded by PlanX but appear
only under `All`. Extends `specs/features/workspace-selector` and
`specs/features/overdue-split`.

## 3. User Story
As a lead, I want Legal and Jatayu work in the Product & Development workspace,
so that I see all product-side work and its late items in one place.

## 4. Scope
### In Scope
- `Product & Development` includes `LEGAL` and `JATAYU`, besides `AGENTWORKS`
  and `PLATFORMEN`
- On `Overdue`, their open, non-bug items with a past Due Date count as Delayed
  Features, like `AGENTWORKS` and `PLATFORMEN`

### Out of Scope
- Changing the other workspaces (`Sales & Client Service`, `Bugs`, `All`)
- The daily email
- New measures, cards or charts
- Letting PlanX read more projects (that is `PLANE_PROJECT_IDENTIFIERS`)

## 5. Functional Requirements
FR-001: In the `Product & Development` workspace every tab, number and list
covers `AGENTWORKS`, `PLATFORMEN`, `LEGAL` and `JATAYU`.
FR-002: An open ticket in `LEGAL` or `JATAYU` that is not a bug and has a past
Due Date appears under Delayed Features on `Overdue`, not under Other Overdue.
FR-003: A ticket labelled `Bug` in `LEGAL` or `JATAYU` stays a bug.

## 6. Business Rules
BR-001: Only the identifiers `LEGAL` and `JATAYU` are added. Matching ignores
case, as for the other projects.
BR-002: Bug rules are unchanged: only `QCRCAFIXES` is all bugs; elsewhere a
ticket is a bug when labelled `Bug`.

## 7. User Journey
A lead picks `Product & Development` and sees Legal and Jatayu tickets next to
Agent Workspace and Platform Engineering ones, and their late items under
Delayed Features.

## 8. Edge Cases
- A project not listed in `PLANE_PROJECT_IDENTIFIERS` or not visible to the Plane
  key never loads, so the workspace stays as it is for that project
- A ticket in `LEGAL` with the `Bug` label: Overdue Bugs, not Delayed Features
- Done or cancelled tickets stay out of Overdue

## 9. Data Requirements
None. No new Plane requests.

## 10. API Requirements
None.

## 11. Acceptance Criteria
AC-001: Automated tests, with the existing style: `Product & Development` keeps
`LEGAL` and `JATAYU` tickets and still drops `CLIENTPROJ`, `QCRCAFIXES` and other
projects.
AC-002: A late, non-bug `LEGAL` or `JATAYU` ticket is a Delayed Feature; with the
`Bug` label it is an Overdue Bug.
AC-003: Type check, lint on changed files, all tests and the production build
pass.

## 12. Non-Functional Requirements
No change.

## 13. Dependencies
`PLANE_PROJECT_IDENTIFIERS` in Render must list `LEGAL` and `JATAYU`, and the
Plane key must see both. The 2026-11-28 allowlist change names them, but the
live value has not been checked.

## 14. Open Questions
None. FR-002 is a recommendation; say if Legal and Jatayu should instead sit
under Other Overdue.

## 15. Definition of Done
Every acceptance criterion is verified and the workspace is checked on the live
site.
