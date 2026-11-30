# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-11-30 ("approve funnel spec"). Pushing needs a separate OK.
Changed on 2026-11-30 at the owner's instruction: "client tabs should be part
of Insights and not separate tab and push to prod". -->

## 1. Feature Name
Client funnel and client insights for Sales & Client Service

## 2. Problem
The Sales & Client Service view lists tasks. It does not show where each client
stands, which clients need attention, or what is waiting on them. Plane has no
client or sales-stage field: client names are written into item titles.

## 3. User Story
As a sales or client-service lead, I want a funnel and a summary for each
client, so that I can see what to follow up today.

## 4. Scope
### In Scope
- A `Clients` sub-tab inside `Insights`, shown only when Workspace is
  `Sales & Client Service`; there is no separate top-level tab
- A sales funnel, a servicing funnel and one summary per client

### Out of Scope
- Deal value, revenue, win rate, time in a stage, history over time
- Changing anything in Plane
- The daily email and AI-written text
- Other workspace views

## 5. Functional Requirements
FR-001: Each item's client is found from its title. A server setting,
`PLANE_CLIENTS`, lists client names and their other spellings. The longest
listed name that starts the title, as whole words and ignoring case, wins.
FR-002: A title that matches no listed name takes the text before `<>` or
`MOM`, and is marked `Unconfirmed`. With neither, it goes under `No client`.
FR-003: A client with an item in the `Existing Clients Requirements` module is
a servicing client. Every other client is a sales client.
FR-004: Sales funnel stages, in order: Meeting, Demo, Documentation and
compliance, Integration, Live. A `Stage: <name>` label on an item sets its
stage. Otherwise the stage is suggested from the title, first match wins:
`Training` = Live; `Demo` = Demo; `Infosec`, `Documentation`, `Checklist`,
`Vendor Code` or `Onboarding` = Documentation and compliance; `Integration`,
`API` or `Use Case` = Integration; a meeting note = Meeting.
FR-005: A sales client is counted once, at the furthest stage of its items that
are not cancelled. A client with none is shown as `No stage`. Suggested stages
are marked `Suggested`.
FR-006: The servicing funnel counts every item of servicing clients except
meeting notes, from any module: Requested (backlog or to do), In progress, Waiting on client
(label `Pending: Client`, unless done), Done.
FR-007: Each client's summary shows: sales or servicing, stage, open work,
overdue items with days, items due today or in the next 7 days, items waiting
on the client, urgent and high items, open items with no owner or no due date,
number of meeting notes, and the date of the latest update.
FR-008: Clients are ordered: overdue, then due soon, then waiting on client,
then by name. A client can be opened to see its items with links to Plane.
FR-009: Choosing a funnel stage shows only the clients or items counted there.

## 6. Business Rules
BR-001: Items in the `Minutes of Meeting` module are meeting notes. They are
not open work and cannot be overdue.
BR-002: A client with an item labelled `Client Dropped` is listed as dropped
and is left out of both funnels.
BR-003: No client name is written in code, tests, specs or logs. The
repository is public.

## 7. User Journey
A lead picks `Sales & Client Service`, opens `Insights`, then `Clients`, sees both funnels, and
works down the client list from the most urgent.

## 8. Edge Cases
- `PLANE_CLIENTS` missing: FR-002 applies to every item
- Same client written two ways: both spellings listed under one name
- Item with no module: treated as work, not a meeting note
- Unknown `Stage:` label: ignored, the suggestion applies
- No items: the tab says there are no clients to show
- A Sales module that Plane fails to return: the tab says module data is
  unavailable and groups nothing

## 9. Data Requirements
Uses the issue data the dashboard already loads. Nothing new is stored.

## 10. API Requirements
`/api/issues` (signed in only) adds each item's client name, and says
`clientDataIncomplete` when a Sales module lookup failed. No other change.
(Amended and approved by the owner 2026-11-30, after review.)

## 11. Acceptance Criteria
AC-001: `Clients` appears only inside `Insights`, and only in
`Sales & Client Service`.
AC-002: Client matching follows FR-001 and FR-002.
AC-003: Both funnels follow FR-003 to FR-006 and BR-001 to BR-002.
AC-004: Each client summary has the FR-007 figures and FR-008 order.
AC-005: Stage choice follows FR-009 and works with a keyboard.
AC-006: Works in both themes and at 375px, with loading and empty states.
AC-007: Rules have automated tests with made-up client names; type check and
production build pass; no new dependency; no extra Plane requests.

## 12. Non-Functional Requirements
- Security: shown only to signed-in users, as the rest of the dashboard
- Performance: no extra Plane requests

## 13. Dependencies
The owner adds `PLANE_CLIENTS` in Render. Module and label names are those used
in Plane on 2026-11-30; renaming them changes the results.

## 14. Open Questions
None. The recommended stages and suggested stages with label overrides were
approved with this spec.

## 15. Definition of Done
Every acceptance criterion is verified, and the owner has checked the client
list on the live site.
