# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-11-28. -->

## 1. Feature Name
Overdue split: bugs, delayed features and cycle backlog

## 2. Problem
The Overdue tab mixes bugs, features and other work in one list, so bug count
and feature delay cannot be read separately. Work left over from ended cycles is
not shown there.

## 3. User Story
As a PlanX user, I want overdue bugs, delayed features and cycle backlog
counted separately, so that I can see each problem on its own.

## 4. Scope
### In Scope
- Sections with their own counts and lists on the Overdue tab
- One bug rule used by every view
- Leaving cancelled items out of the Overdue tab and "Total Open Bugs"

### Out of Scope
- Moving items to the next cycle, or any other change in Plane (PlanX only
  reads)
- Showing which cycle is "next"
- Features finished after their due date
- The daily email
- New cards or charts on other tabs

## 5. Functional Requirements
FR-001: The Overdue tab shows these sections in order, each with a count and a
list:

| Section | Contains |
|---|---|
| Overdue Bugs | open bugs past their due date |
| Delayed Features | open features past their due date |
| Other Overdue | other open items past their due date |
| Cycle Backlog | open items whose cycle has ended: bugs, features and others |

FR-002: Each section shows its count even when it is 0, with a short empty
message.
FR-003: The Overdue tab's count is the sum of the first three sections. Cycle
Backlog has its own count and is not added to it.
FR-004: The Workspace choice and the dashboard filters apply to all sections.
FR-005: The three overdue lists sort by most days overdue first. Cycle Backlog
sorts by oldest cycle end first and shows the cycle name and its end date.
FR-006: Cycle data arrives after the first load. Until then Cycle Backlog says
it is loading; if loading it fails, it says cycle data is unavailable. It never
shows 0 in either state.

## 6. Business Rules
BR-001 (bug): an item in Bot QC and Issue Fixes (`QCRCAFIXES`), or an item in
any project labelled `Bug`. This applies in every Workspace choice and every bug
figure. It replaces BR-002, BR-003 and the All part of AC-004 in the workspace
selector spec.
BR-002 (feature): an item in Agent Workspace (`AGENTWORKS`) or Platform
Engineering (`PLATFORMEN`) that is not a bug. (Changed by the owner on
2026-11-28: Platform Engineering replaced Builder.)
BR-003 (open): not completed and not cancelled. An item in a state named "Done"
counts as completed, as today.
BR-004 (ETA): the item's Due Date. It is past once that day is over. An item
with no Due Date is never overdue or delayed.
BR-005 (cycle backlog): an open item in a cycle whose end date has passed,
whatever its Due Date. If the item is moved to a later cycle in Plane, it leaves
the backlog.
BR-006: An item is in at most one of the three overdue sections. It can also be
in Cycle Backlog.
BR-007: "Total Open Bugs" counts open bugs only, so cancelled bugs are left out.
Other bug figures (this week, resolved, tags card) change only through BR-001.

## 7. User Journey
A user opens Overdue and reads four counts. In Bugs they see overdue bugs and
bug backlog. In Product & Development they see overdue bugs, delayed features
and the backlog from ended cycles.

## 8. Edge Cases
- Bug in Agent Workspace or Platform Engineering: Overdue Bugs, not Delayed
  Features
- Due today, or cycle ending today: not yet overdue or backlog
- No due date but cycle ended: Cycle Backlog only
- Parent and sub-item in different sections: each is counted once, in its own
  section
- No items in the current choice: all sections show 0 (subject to FR-006)

## 9. Data Requirements
Uses fields PlanX already loads: project identifier, labels, state, due date,
cycle and cycle end date. Nothing is stored.

## 10. API Requirements
No change.

## 11. Acceptance Criteria
AC-001: Each overdue item appears in exactly one of the first three sections
according to BR-001 and BR-002, and their counts add up to the Overdue tab
count.
AC-002: Cancelled and completed items appear in no section and not in "Total
Open Bugs".
AC-003: Cycle Backlog lists open items from ended cycles only, including items
with no or a future due date.
AC-004: An unlabelled Bot QC item counts as a bug in both All and Bugs.
AC-005: Sections follow the Workspace choice and the dashboard filters.
AC-006: While cycle data is loading or after it fails, Cycle Backlog shows that
state and no count.
AC-007: Rules BR-001 to BR-006 have an automated check with no new dependency.
Type check and production build pass.
AC-008: Section headings are readable by a screen reader as headings, and the
layout works at phone width apart from the existing table scrolling.

## 12. Non-Functional Requirements
- Performance: no new requests
- Security: no change
- Accessibility: AC-008
- Design: matches the existing dashboard style
- Reliability: known limit, existing behavior: if Plane fails for a single
  cycle, its items are silently missing from Cycle Backlog

## 13. Dependencies
Builds on the workspace selector, project allowlist and pagination fix (not yet
committed).

## 14. Open Questions
None. Approval pending.

## 15. Definition of Done
Every acceptance criterion must be verified.
