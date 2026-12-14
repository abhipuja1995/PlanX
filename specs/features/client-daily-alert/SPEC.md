# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-12-14 ("approve daily client alert"). Answers taken 2026-12-14. -->

## 1. Feature Name
Daily client alert for Sales & Client Service

## 2. Problem
The Friday client report shows every client once a week. A client that went quiet on Monday,
slipped past a due date or got stuck before go-live is seen on Friday at the earliest.

## 3. User Story
As a Sales or Client Service team member, I want a short email every morning that lists only
the clients that need me today, so that a stuck client is noticed the same day.

## 4. Scope
### In Scope
- `GET /api/client-daily` (same secret header as `/api/mailer`), with `?dry=1` and `?catchup=1`
- Reuse `loadWorkspace`, `buildClientView` and `clientReport` on the Sales & Client Service
  projects, as `/api/client-report` does
- A new mail kind `clientdaily` in `lib/mail-kit.ts`, so the catch-up never mixes it up with the
  Friday `client` mail
- cron-job.org: every day 10:00 IST send, 10:10 and 10:20 IST catch-up, failure alert on
- Tests for who lands in the mail and for the empty day

### Out of Scope
- The Friday client report (stays as it is), the daily digest, the Clients tab
- Sales funnels, the "no client" block, AI text, attachments
- Client health (the sheet-based ratings)

## 5. Functional Requirements
FR-001: A client is listed when at least one of these is true (the mail names the reasons):
  a. **Quiet**: it has open work and its last update (`lastUpdate`) is more than 5 days ago.
  b. **Delayed**: it has at least one overdue open item (past its due date).
  c. **Blocked to go live**: its stage is not `Live` and it has an open item labelled `Blocker`
     or `Blocked` (either name, any letter case)
     or an open item waiting on the client (`Pending: Client`).
FR-002: One email, not one per client. One row per listed client: name, sales stage (marked
"suggested" when from the title), the reasons, days since the last update, the overdue items
(key, title, days past due) and the blocker or waiting items (key, title). Order: blocked, then
delayed, then quiet; inside a group the longest overdue or quietest first.
FR-003: Recipients are the same as the Friday report: every workspace member who is an assignee
in the Sales & Client Service projects, plus `CLIENT_REPORT_TO`. An address in both gets one
mail. Addresses are never written in the repo (public) or in a log.
FR-004: If no client is listed, no mail is sent. `?dry=1` then shows 0.
FR-005: Subject: `Client alert: <n> clients need action (<d> delayed, <q> quiet, <b> blocked) — <date>`.
FR-006: `?dry=1` sends nothing and returns counts only. `?catchup=1` skips anyone who got a
`clientdaily` mail in the last 4 hours and answers 502 when Brevo's list cannot be read (as
`mailer-never-missed`).
FR-007: Meeting notes and dropped clients (`Client Dropped`) are never listed, as in the
Clients tab.

## 6. Business Rules
BR-001: Counts and dates come from `buildClientView`; the alert has no second idea of "open",
"overdue" or "last update".
BR-002: "Quiet" needs open work. A client with nothing open (for example one that is Live and
quiet) is not listed just for being old.
BR-003: "Blocker" or "Blocked" (both exist in the Plane Sales & Client Service project since
2026-12-14) is a label the team adds on an item. Until an item carries one, only the
`Pending: Client` rule fires.
BR-004: The secret is never written in the repo, a log or chat. Logs carry counts only.

## 7. User Journey
Every day 10:00 IST the alert is built. If any client matches, each recipient gets one short
email with the clients that need action and why. On a quiet day nothing arrives. A missed send
is covered at 10:10 and 10:20.

## 8. Edge Cases
- A client that is quiet, delayed and blocked: one row, three reasons
- A client with only meeting notes: not listed
- A Live client with an overdue item: listed as delayed, never as blocked
- No Sales & Client Service items at all: no mail, `?dry=1` shows 0
- Extra recipient who is also a member: one mail
- Plane unreachable (as on 2026-12-13): 500, nothing sent, the catch-up tries again

## 9. Data Requirements
Same Plane data as `/api/client-report` (labels, modules, states, assignees, dates, `updated_at`).
No new storage. The `Blocker` label must be created in the Plane Sales & Client Service project
by the team.

## 10. Acceptance Criteria
AC-001: A client with open work and `lastUpdate` 6 days ago is listed as quiet; 5 days ago is
not (unit test).
AC-002: A client with an overdue open item is listed as delayed (unit test).
AC-003: A non-Live client with an open `Blocker` or `Blocked` item, or an open `Pending: Client` item, is
listed as blocked; a Live client is not (unit test).
AC-004: Dropped clients, meeting notes and clients with nothing open (for quiet) are not listed
(unit test).
AC-005: With no listed client, no mail is queued; `?dry=1` returns 0; no secret gives 401.
AC-006: A catch-up run skips an address that already got a `clientdaily` mail in the last 4
hours and does not count the Friday `client` mail (unit test).
AC-007 (live): a `?dry=1` call matches what the Clients tab shows for the same day; the first
real send reaches the owner and Brevo shows Delivered.
