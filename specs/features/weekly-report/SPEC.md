# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-12-12 ("approve weekly"). Answers taken 2026-12-12. -->

## 1. Feature Name
Weekly report email

## 2. Problem
The team gets overdue and incomplete-data mails every day but no weekly picture: what
was closed, what is slipping, and how this week and this month compare with the last.
The dashboard's Weekly Report tab is an on-screen, AI-assisted view; nothing arrives
in anyone's inbox.

## 3. User Story
As a team member, I want one email every Monday with the team's week and my own
tasks, so that I see where we stand and whether we are improving without opening the
dashboard.

## 4. Scope
### In Scope
- `GET /api/weekly` (same secret header as `/api/mailer`), `?dry=1` and `?catchup=1`
- One email per person (see FR-001), built from the same Plane data and project scope
  as the daily mailer (`PLANE_PROJECT_IDENTIFIERS`)
- Team summary, weekly chart, individual task table with bars, comparison blocks
- cron-job.org: Monday 10:00 IST send, 10:10 and 10:20 IST catch-up (needs
  `mailer-never-missed` approved and built first), failure alert on
- Tests for the numbers and the week and month windows

### Out of Scope
- AI text (numbers only), PDF or attachments, charts as images (bars are plain HTML)
- Data-gap section (owner dropped it; the daily escalation mail already covers it)
- Changing the dashboard's Weekly Report tab
- Per-project reports

## 5. Functional Requirements
FR-001: Recipients: every workspace member who is an assignee of at least one counted
item (open now, or closed in this month or last month). Each gets the same team part
and their own part. Members with no items get nothing.
FR-012: Extra recipients: the addresses in the Render setting `WEEKLY_REPORT_TO`
(comma separated; the owner named five on 2026-12-12) also get the report with the team
part only (no personal part), whether or not they have items. The addresses are never
written in the repo (public) or in a log. An address in both lists gets one mail with
its personal part. A malformed address is skipped and counted, not fatal.
FR-002: Team summary: Created, Closed, Open now, Overdue now, each for the report week
with the change from the week before (number and percent).
FR-003: Weekly chart: for each of the 7 days, created and closed counts as two bars
(inline HTML table bars, readable without images or scripts).
FR-004: Individual chart: a table of every recipient with bars for Assigned (open + closed
in the week), Open, Delayed (open and past due date) and Closed in the week. Rows sorted
by Delayed, highest first. The reader's own row is marked.
FR-005: Task health for the reader: counts of their Assigned, Open, Delayed and Closed,
with their overdue items listed (up to 10, oldest due date first, days past due shown
as "5d").
FR-006: Comparison blocks: this week against last week, and month-to-date against the
same days of the previous month (Created, Closed, Overdue now at end of period).
FR-007: Window: the report week is the last full Monday to Sunday in IST before the send.
Month-to-date is the 1st of the send month 00:00 IST to the send time. Last month-to-date
is the 1st of the previous month to the same day and time (capped at that month's end).
FR-008: Counted items exclude meeting notes (`isMeetingNote`), items in a Deprecated
state, and cancelled items.
FR-009: `?dry=1` sends nothing and returns counts only (no names or addresses).
FR-010: `?catchup=1` skips anyone who already got a weekly report in the last 4 hours
(same rule and failure answer as `mailer-never-missed` FR-002 and FR-003).
FR-011: Subject: `📊 Weekly report: <n> closed, <m> overdue — week of <date>`. Body uses
the daily mail's look.

## 6. Business Rules
BR-001: Closed means the item's state group is completed and `completed_at` is inside the
window. Created uses `created_at`. Overdue now is open with `target_date` before today.
BR-002: Overdue at the end of last week is rebuilt from `created_at`, `completed_at` and
`target_date` (open at that moment and past due). Items cancelled earlier cannot be dated,
so they are left out of both sides.
BR-003: The secret is never written in the repo, a log or chat. Logs carry counts only.

## 7. User Journey
Monday 10:00 IST the report is built and queued. Each person opens one email: team
numbers and chart at the top, the table of everyone, then their own health and overdue
items. A missed send is covered at 10:10 and 10:20.

## 8. Edge Cases
- First day of the month on a Monday: month-to-date covers that morning only; the
  comparison is the 1st of last month at the same time
- Fewer than 7 days of data in the month: bars still shown, percent change shown as "n/a"
  when the earlier number is 0
- A person with 0 open and 0 closed: still listed if they had items last month
- Brevo refuses a mail: one retry (as the daily mailer), then logged by count only

## 9. Data Requirements
Reads Plane issues, states and workspace members already used by the daily mailer. Needs
`completed_at` and `created_at` on each issue (`created_at` is already read in
`app/api/issues/route.ts`; `completed_at` to be checked against the Plane reply before
build). No new storage.

## 10. Acceptance Criteria
AC-001: Week and month windows are right across a month change, a year change and a
31-day to 28-day step (unit tests).
AC-002: Created, Closed, Open now and Delayed counts match a fixed sample (unit test).
AC-003: Meeting notes, Deprecated and cancelled items are not counted (unit test).
AC-004: Percent change shows "n/a" when the earlier number is 0 (unit test).
AC-005: `?dry=1` returns counts and no names or addresses.
AC-006: A call without the secret answers 401.
AC-007 (live): a `?dry=1` call matches the dashboard's counts for the same week within the
rules above; the first real send reaches the owner and a Brevo log shows Delivered.
