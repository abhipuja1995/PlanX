# FEATURE SPECIFICATION

Status: Approved
<!-- Drafted 2026-12-16 from the owner's message: "for missing clients send reminder over emails to
respective persons". Approved by the owner on 2026-12-16 ("approve client missing reminder"). The
same message said "creator only"; the owner's answers that followed said creator and assignees
("Both") and the twice-daily schedule is fine ("Ok"). The later answers are used here.
Pushing needs a separate OK.
Extends specs/features/client-from-labels and the anomaly mail in specs/features/mailer-twice-daily. -->

## 1. Feature Name
Reminder email for tickets with no `Client:` label

## 2. Problem
Since a client comes only from its `Client: <name>` label (`client-from-labels`), an untagged
Sales & Client Service ticket drops out of every client view and email. Nobody is told to tag it.

## 3. User Story
As a lead, I want the person who owns an untagged ticket to get a reminder, so that tickets get
their client label without me chasing.

## 4. Scope
### In Scope
- A new anomaly, `No Client`, for open Sales & Client Service tickets with no `Client:` label
- It goes to the ticket's creator and to each of its assignees, in the existing anomaly mail (the
  same mail that already lists `No Start Date`, `No Due Date` and `Unassigned`), so there is no
  extra email. One person who is both creator and assignee gets the ticket once
- The same anomaly in the dashboard's Anomalies list

### Out of Scope
- A new mail, a new schedule or a new secret
- Other projects
- Writing the label in Plane
- Reminding anyone other than the creator and the assignees
- Changing who gets the other anomalies: `No Start Date`, `No Due Date` and `Unassigned` still go
  to the creator only

## 5. Functional Requirements
FR-001: In the Sales & Client Service project (`CLIENTPROJ`), an open ticket (not done, not
cancelled) with no `Client: <name>` label has the anomaly `No Client`. The label test is the one in
`client-from-labels` FR-001 and FR-003, applied once, shared by the mail and the dashboard.
FR-002: Meeting notes (module `Minutes of Meeting`) are not flagged, as for the other anomalies.
FR-003: The anomaly mail lists `No Client` beside a ticket's other anomalies, and its subject and
summary count it. A creator whose only anomaly is `No Client` still gets the mail.
FR-004: A `No Client` ticket is listed in the anomaly mail of its creator and of each assignee,
once for each person, once for each run of the anomaly mail (twice a day, as today). A catch-up run
does not resend to someone who already got it (existing rule).
FR-005: A person who cannot be found among the workspace members is skipped. A ticket nobody can
be mailed for still shows in the dashboard.
FR-007: The mail's heading and subject say `Created or Own`, not `Created`, because assignees now
receive it too.
FR-006: The dashboard Anomalies list has a `No Client` filter, shown only when at least one ticket
matches (so it appears in the Sales & Client Service and All views and not elsewhere).

## 6. Business Rules
BR-001: No client name, address or ticket text is written in logs. The mail already follows this.
BR-002: Tagging the ticket stops the reminder at the next run. Nothing else is needed.

## 7. User Journey
A creator opens the evening anomaly mail, sees three tickets marked `No Client`, adds
`Client: <name>` in Plane, and the next mail no longer lists them.

## 8. Edge Cases
- A ticket with `Client:` and no name: counts as untagged
- A creator who has left the workspace: not mailed (as today)
- A ticket that is also overdue: appears in both mails, as today
- First run after deploy: creators of many untagged tickets get one long mail

## 9. Data Requirements
Labels of each ticket (already loaded elsewhere); the mailer needs them added for this route.
Plane request count rises by one labels call per project. No new storage or setting.

## 10. Acceptance Criteria
AC-001: An open `CLIENTPROJ` ticket with no `Client:` label gets `No Client`; one with the label,
a done or cancelled one, a meeting note and a ticket in another project do not (unit test).
AC-002: A creator and an assignee whose only anomaly is `No Client` are each mailed; the mail names
the anomaly; one person who is both gets the ticket once (route test with a fake Plane and Brevo).
AC-003: A creator or assignee who is not a workspace member is not mailed and does not stop the
others (route test).
AC-006: The other three anomalies still go to the creator only (route test).
AC-004: The dashboard filter lists the same tickets as the mail (unit test).
AC-005 (live): after the next run, a creator of an untagged ticket receives the reminder and
Brevo shows Delivered.

## 11. Decisions
2026-12-16, owner: the reminder goes to the creator and the assignees ("Both"); the twice-daily
schedule of the anomaly mail is fine ("Ok").
