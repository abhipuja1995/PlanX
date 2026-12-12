# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-12-12 ("approve client report"). Answers taken 2026-12-12. -->

## 1. Feature Name
Client report email for Sales & Client Service

## 2. Problem
Sales and Client Service see each client's standing only by opening the dashboard's
Clients tab. Nobody gets a client-by-client summary in their inbox before the weekend
client reviews.

## 3. User Story
As a Sales or Client Service team member, I want a Friday email with every client's
standing and the sales funnel, so that I know who needs a call before the week ends.

## 4. Scope
### In Scope
- `GET /api/client-report` (same secret header as `/api/mailer`), with `?dry=1` and
  `?catchup=1`
- Reuse `buildClientView` in `lib/client-funnel.ts` for the numbers and the funnels, on the
  items of the Sales & Client Service projects only (the workspace view `sales`)
- cron-job.org: Friday 18:00 IST send, 18:10 and 18:20 IST catch-up (needs
  `mailer-never-missed` built first), failure alert on
- Tests for what goes in each section

### Out of Scope
- Client health (the sheet-based ratings) and the other workspace views
- AI text, attachments, charts as images (bars are plain HTML)
- Changing the Clients tab or the daily mails
- Editing client names or the list (still `PLANE_CLIENTS`)

## 5. Functional Requirements
FR-001: One email, not one per client. Part A, one block per client (not dropped): name,
sales stage (marked "suggested" when from the title), open items, overdue items (with days
past due), items waiting on the client, urgent or high items, closed in the last 7 days,
and the last update date. Clients with overdue items come first, then due within 7 days,
then waiting, then the rest (the same order as the Clients tab).
FR-002: Part B, the funnels: the sales funnel (Meeting, Demo, Documentation and compliance,
Integration, Live, No stage) with the client names in each stage, and the service funnel
(Requested, In progress, Waiting on client, Done) with item counts. Same rules as the tab.
FR-003: A final block lists the items with no client, as a count and the oldest 10 (key
and title), so naming gaps are visible.
FR-004: Recipients: every workspace member who is an assignee of at least one item in the
Sales & Client Service projects, plus the addresses in the Render setting
`CLIENT_REPORT_TO` (comma separated; the owner named five on 2026-12-12, the same five as
`WEEKLY_REPORT_TO`). An address in both gets one mail. Addresses are never written in the
repo (public) or in a log.
FR-005: Subject: `Client report: <n> clients, <m> overdue, <w> waiting on client — <date>`.
Body uses the daily mail's look.
FR-006: `?dry=1` sends nothing and returns counts only. `?catchup=1` skips anyone who got a
client report in the last 4 hours and answers 502 when Brevo's list cannot be read (as
`mailer-never-missed` FR-002 and FR-003).
FR-007: Meeting notes are not counted as open or overdue work (as in the Clients tab).

## 6. Business Rules
BR-001: Counts follow `buildClientView`; the email never has its own idea of "open" or
"overdue".
BR-002: Client names come from `PLANE_CLIENTS` and `Client:` labels, as on the dashboard.
With no list set, the email says so in one line at the top and shows only labelled clients.
BR-003: The secret is never written in the repo, a log or chat. Logs carry counts only.

## 7. User Journey
Friday 18:00 IST the report is built and queued. Each person opens one email: the clients
needing action at the top, then the funnels, then the unnamed items. A missed send is
covered at 18:10 and 18:20.

## 8. Edge Cases
- A client with only meeting notes: listed with 0 open and the meeting count
- A dropped client (`Client Dropped` label): left out of part A, as in the tab
- No Sales & Client Service items at all: no mail, `?dry=1` shows 0
- Extra recipient who is also a member: one mail

## 9. Data Requirements
Reads the same Plane data as `/api/issues` (labels, modules, states, assignees, dates). The
route builds the client fields with the same `parseClients` and `clientOf` code. Closed in
the last 7 days needs `completed_at`; to be checked against the Plane reply before build
(same open point as `weekly-report`). No new storage.

## 10. Acceptance Criteria
AC-001: Each client block shows the numbers `buildClientView` gives for a fixed sample (unit
test).
AC-002: Clients are ordered overdue, due soon, waiting, rest (unit test).
AC-003: Dropped clients and meeting notes are left out of part A and the open counts (unit
test).
AC-004: Items with no client appear in the last block, oldest first, at most 10 (unit test).
AC-005: `?dry=1` returns counts and no names or addresses; no secret gives 401.
AC-006 (live): the numbers in a `?dry=1` call match the dashboard's Clients tab for the Sales
& Client Service view; the first real send reaches the owner and Brevo shows Delivered.
