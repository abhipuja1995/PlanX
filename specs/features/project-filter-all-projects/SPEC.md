# FEATURE SPECIFICATION

Status: Done
<!-- Approved by the owner on 2026-12-09 ("approve project filter").
     Done 2026-12-09: checked live, "SaaS Workspace" is listed in the Project filter (AC-006). -->


## 1. Feature Name
Project filter lists every project of the chosen Workspace, even with no issues

## 2. Problem
The dashboard's Project filter is built from the loaded issues
(`filterChoices` in `lib/dashboard-views.ts`). A project with no issues never appears,
so "SaaS Workspace" (`SAASWORKSP`) is missing although it is allowed. `/api/issues`
already returns every allowed project in `filters.projects`, but the page ignores it.

## 3. User Story
As a PlanX user, I want the Project filter to list each project of the Workspace I am
in, so that I can see a project exists even when it has no issues yet.

## 4. Scope
### In Scope
- The Project filter lists every allowed project that belongs to the chosen Workspace
  (All: every allowed project), whether or not it has issues.
- `/api/issues` adds each project's `identifier` to `filters.projects` so the page can
  match projects to the Workspace.

### Out of Scope
- Changing the other filters (Created by, Assignee, Module, Cycle, Priority, State).
- Telling the user when Plane's key cannot see a project (that stays a Render log line).
- Any change to which projects load (`PLANE_PROJECT_IDENTIFIERS`).

## 5. Functional Requirements
FR-001: Project filter options = allowed projects in the chosen Workspace, de-duplicated by id.
FR-002: Choosing a project with no issues shows the existing empty messages.
FR-003: Projects that do have issues behave exactly as today.
FR-004 (added 2026-12-09 after the owner's screenshot): the filter dropdown is tall enough to show
at least ten options without scrolling (it was 220 px, six rows, with a hidden scrollbar on Mac,
so later projects such as SaaS Workspace looked missing). Applies to all seven filters.

## 6. Business Rules
BR-001: Workspace membership is by identifier, ignoring case (same rule as `issuesInView`).

## 7. User Journey
A user opens All and the Project filter: SaaS Workspace is listed even with no issues.
Picking it shows the empty message.

## 8. Edge Cases
- A project the Plane key cannot see is not in `filters.projects`, so it still does not
  appear. That is a Plane or Render setting, not this change.
- Older cached API replies without `identifier`: fall back to today's behaviour.

## 9. Data Requirements
Nothing stored. One extra field (`identifier`) per project in the existing reply.

## 10. API Requirements
`GET /api/issues`: `filters.projects[]` becomes `{ id, name, identifier }`. Additive.

## 11. Acceptance Criteria
AC-001: With a project that has no issues, All lists it in the Project filter.
AC-002: In a Workspace, the filter lists only that Workspace's projects.
AC-003: Projects with issues are listed once, as before.
AC-004: Existing tests pass; a new test covers AC-001 to AC-003.
AC-005: Type check, lint and production build pass.
AC-006 (live): "SaaS Workspace" shows in the Project filter. If it still does not, the Plane
key cannot see the project (add the key's account to it in Plane).

## 12. Non-Functional Requirements
No extra Plane calls. Same cache headers.

## 13. Dependencies
`specs/features/workspace-selector`, `specs/features/project-allowlist`.

## 14. Open Questions
None.

## 15. Definition of Done
Every acceptance criterion verified; AC-006 only after the deploy.
