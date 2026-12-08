# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-11-28. -->

## 1. Feature Name
Project allowlist

## 2. Problem
The dashboard and daily email load every project the Plane API key can see.
Only some of those projects should appear for now.

## 3. User Story
As the PlanX owner, I want to choose which Plane projects PlanX includes,
so that the dashboard and daily email cover only those.

## 4. Scope
### In Scope
- Dashboard data (`/api/issues`, normal, `enrich=1` and `refresh=1`)
- Daily email data (`/api/mailer`, send and `dry=1`)
- The same list for every signed-in user and every email recipient

### Out of Scope
- Per-person project access
- Fetching more than 250 issues per project (see
  `specs/bugs/issue-250-limit/BUG.md`)
- The mailer workflow's deployment URL
- Other changes to the mailer or insights endpoints
- UI changes

## 5. Functional Requirements
FR-001: `PLANE_PROJECT_IDENTIFIERS` holds a comma-separated list of project
identifiers. Initial value: `CLIENTPROJ,QCRCAFIXES,AGENTWORKS,BUILDER`.
Changed by the owner on 2026-11-28 to
`CLIENTPROJ,QCRCAFIXES,AGENTWORKS,PLATFORMEN,LEGAL,JATAYU` (`BUILDER` removed;
`SAASWORKSP` stayed excluded). Changed on 2026-12-08: `SAASWORKSP` is added to the
list (`specs/features/saas-workspace`). Where the acceptance criteria say "four
projects", read "the listed projects".
FR-002: Both routes keep only listed projects, using one shared function.
FR-003: Filtering happens before any per-project request to Plane.

## 6. Business Rules
BR-001: A project not on the list is excluded, including projects added later.
BR-002: Matching ignores case and surrounding spaces.
BR-003: If the variable is missing or empty, both routes return an error and
no project data. The mailer sends nothing.

## 7. User Journey
A user signs in and sees issues, totals, tabs and the project filter for the
listed projects only. Changing the list means changing the variable and
redeploying or restarting the service.

## 8. Edge Cases
- Missing or empty variable: BR-003
- Spaces, lower case, repeated or trailing commas: accepted
- A listed project the key cannot see: show the others and log a warning
  naming the missing identifier
- No listed project is visible: return an error, not an empty dashboard
- Plane request failure: existing behavior is unchanged

## 9. Data Requirements
Uses the `identifier` field of each Plane project. Nothing new is stored.

## 10. API Requirements
Response formats are unchanged. The configuration errors above return HTTP 500
with the existing `{ "error": "..." }` shape.

## 11. Acceptance Criteria
AC-001: With the initial value, `/api/issues` returns issues and project filter
options from those four projects only, in all three request modes.
AC-002: A mailer dry run lists issues from those four projects only.
AC-003: No per-project Plane request is made for an unlisted project.
AC-004: With the variable missing or empty, both routes return an error and the
mailer queues no email.
AC-005: The shared function has a small automated check covering BR-001,
BR-002 and the edge cases, with no new dependency.
AC-006: Type check and production build pass.

## 12. Non-Functional Requirements
- Performance: no additional Plane requests
- Security: filtering is done on the server. It limits what PlanX returns; it
  does not reduce what the API key can read in Plane
- Reliability: configuration mistakes are visible, never "show everything"
- Accessibility and scalability: no change

## 13. Dependencies
`PLANE_PROJECT_IDENTIFIERS` must be set on every deployment before this code
is deployed there. Mailer verification uses `dry=1` only.

## 14. Open Questions
None. Approval pending.

## 15. Definition of Done
Every acceptance criterion must be verified.
