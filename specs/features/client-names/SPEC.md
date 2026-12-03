# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-12-03 ("approve client names"). The Client column was asked for in the same message. -->

## 1. Feature Name
Client names found anywhere in the title, set by label, and shown in the lists

## 2. Problem
Sales tickets show no client because: the name is only looked for at the start
of the title; a ticket can have no name in its title at all; spellings differ
from the listed name; and nothing warns when no client list is set. The `Overall`
and `Overdue` lists do not show the client at all.
Extends `specs/features/client-funnel` (FR-001 and FR-002).

## 3. User Story
As a lead, I want every Sales & Client Service ticket tied to its client, and to
see that client in the lists, so that I can tell whose work is late.

## 4. Scope
### In Scope
- Finding a listed client name anywhere in the title
- A `Client: <name>` label that sets the client for one ticket
- A `Client` column, second after `Issue`, in every table on the `Overall` and
  `Overdue` tabs
- A notice on the `Clients` view when no client list is set

### Out of Scope
- Client names for other projects
- Any change in Plane; PlanX only reads
- Putting client names in the repository (BR-003 of the client-funnel spec)
- The daily email

## 5. Functional Requirements
FR-001: A listed name or spelling that appears in the title as whole words,
anywhere in it and ignoring case, gives the client. The longest wins; of equal
length, the one nearest the start. Replaces "starts the title" in FR-001 of the
client-funnel spec.
FR-002: A label `Client: <name>` on a ticket sets its client and wins over the
title. If the name matches a listed name or spelling (ignoring case), the listed
name is used; otherwise the name as written. Such a client is confirmed.
FR-003: A ticket with no listed name and no label keeps today's fallback: the
text before `<>` or `MOM`, marked unconfirmed, else no client.
FR-004: `Overall` and `Overdue` show a `Client` column directly after `Issue`,
in every table on both tabs, including the four `Overdue` sections and sub-item
rows. It shows the client name, or `—` when there is none. An unconfirmed name
is shown dimmed with the hint `Guessed from the title`.
FR-005: When `PLANE_CLIENTS` is missing or lists no name, the `Clients` view
says so and says names are only guessed from titles.

## 6. Business Rules
BR-001: Clients are still read only for the Sales & Client Service project; the
column shows `—` for every other project.
BR-002: Aliases such as other spellings are set in `PLANE_CLIENTS` in Render, not
in code. A label never needs an alias.
BR-003: No client name is written in code, tests, specs or logs. The repository
is public; tests use made-up names.

## 7. User Journey
A lead opens `Overdue` in the Sales view, sees the client next to each late
ticket, and for one with no name in its title adds `Client: <name>` in Plane.

## 8. Edge Cases
- Two listed names in one title: the longest wins
- A name inside a longer word (`Acme` in `Acmeville`) does not match
- Names with symbols (`Zed+`, `A&B`) match as written
- A label such as `Client Dropped` or `Pending: Client` is not a client label
- `Client:` with no name is ignored
- Several `Client:` labels: the first one

## 9. Data Requirements
Uses ticket titles and labels already read. One new field in the issues reply:
whether a client list is set (a yes or no, never the list).

## 10. API Requirements
`/api/issues` adds `clientListSet`. No new Plane requests.

## 11. Acceptance Criteria
AC-001: FR-001 to FR-003 have automated tests, with made-up names.
AC-002: The column is second in every table on `Overall` and `Overdue`.
AC-003: FR-005's notice shows with no list and not with one.
AC-004: Type check and production build pass; no new dependency and no extra
Plane requests.

## 12. Non-Functional Requirements
No change.

## 13. Dependencies
`PLANE_CLIENTS` set in Render, with aliases, for names the title alone cannot give.

## 14. Open Questions
None.

## 15. Definition of Done
Every acceptance criterion is verified and the change is checked on the live site.
