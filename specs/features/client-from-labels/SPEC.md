# FEATURE SPECIFICATION

Status: Approved
<!-- Drafted 2026-12-16 from the owner's messages: "Credit+ 1600 Integration - These are not client
name. Client name is Credit+", "just refer to tags for client name", "Option 1, use the
`Client: <name>` labels". Approved by the owner on 2026-12-16 ("approve client from labels").
Pushing needs a separate OK; the owner has not yet said whether to push before the team tags tickets.
Supersedes the title rules in specs/features/client-names (FR-001 to FR-003, FR-004's hint, FR-005)
and in specs/features/client-funnel (FR-001, FR-002). Supersedes the draft specs/bugs/client-from-title-suffix. -->

## 1. Feature Name
A client is named only by its `Client: <name>` label

## 2. Problem
PlanX guesses a ticket's client from its title: a listed name anywhere in it, or the text before
`<>` or `MOM`. The guess is often wrong. A title such as `<product> 1600 Integration <> ...` made
`<product> 1600 Integration` a client, and the real client was never shown.

## 3. User Story
As a sales or client-service user, I want a ticket's client to be exactly what its `Client:` label
says, so that every client list, report and email names the right client.

## 4. Scope
### In Scope
- Client of a ticket = the name in its `Client: <name>` label, in Sales & Client Service only
- A ticket with no such label is listed under `No client`
- Removing the title guess, the `Unconfirmed` mark and the notices that talk about guessing

### Out of Scope
- Writing labels in Plane (people tag tickets; PlanX only reads)
- Other projects (they still show no client)
- Stage, module and servicing rules (unchanged)
- The client health sheet, which keeps using `PLANE_CLIENTS` for its own matching

## 5. Functional Requirements
FR-001: A ticket's client is the name in its first `Client: <name>` label (spaces around the colon
ignored, internal spaces collapsed). Nothing else names a client: not the title, not `<>`, not `MOM`.
FR-002: If that name equals a listed name or spelling in `PLANE_CLIENTS` (ignoring case), the listed
name is used, so spellings of one client join. With no list, or no match, the name as written is used.
FR-003: `Client:` with no name is ignored. Labels such as `Client Dropped` or `Pending: Client` are
not client labels.
FR-004: A ticket with no client label has no client. In the `Clients` view all such tickets form
one group named `Others` (formerly `No client`); the Friday report already lists the oldest of
these as work to tag. A client whose tickets are all untagged therefore appears only inside
`Others`. Owner, 2026-12-16: "Clients whose tickets are all untagged - Show them as Others and
highlight as risk".
FR-005: Every client now counts as confirmed. The `Unconfirmed` chip and the `Guessed from the
title` hint are removed.
FR-006: The two notices that say names are guessed or that no client list is set (on the `Clients`
view and in the Friday report email) are removed. `PLANE_CLIENTS` is optional.
FR-007: `Others` on the `Clients` view is shown first in the client list, highlighted as a risk
(red `Risk: no client tag` chip and red border), and says in one line that these tickets need a
`Client: <name>` label in Plane. It shows how many open and overdue tickets it holds.
FR-008: When `Others` holds any open ticket, `Needs attention today` lists it as its own row,
first, with the reason `Untagged` and the open count. Opening that row opens the `Others` group.
It is not a client: it has no stage, no next step and no owner, and the daily alert and the
Friday report do not list it as one.

## 6. Business Rules
BR-001: No client name is written in code, tests, specs or logs. The repository is public; tests use
made-up names.
BR-002: The daily client alert, the Friday report, the `Needs attention today` list, the client
cards and the `Client` column all use the same single rule (FR-001).

## 7. User Journey
A user sees a ticket under `No client`, adds `Client: <name>` in Plane, and after the next refresh
the ticket is under that client in every view and email.

## 8. Edge Cases
- Several `Client:` labels on one ticket: the first
- `Client: Acme` and `Client: ACME` on different tickets: one client (names are joined ignoring case)
- A title that contains a listed name but no label: no client
- A ticket moved from a guessed client to `No client` makes that client disappear until tagged
- A client whose every ticket is untagged disappears from funnels, the daily alert and the report

## 9. Data Requirements
No new data. Labels are already read (`labelNames`). No new setting; `PLANE_CLIENTS` becomes optional.

## 10. Rollout risk
On deploy, every ticket without a `Client:` label leaves its client. Clients whose tickets are
untagged drop out of the funnels, the Friday report and tomorrow's 10:00 client alert, and
`No client` grows. Before pushing, the team should tag the tickets; PlanX can show the untagged
count on `No client` after deploy, but cannot tell beforehand.

## 11. Acceptance Criteria
AC-001: A ticket labelled `Client: Acme` has client `Acme`, whatever its title says (unit test).
AC-002: A ticket with no client label has no client, even when its title contains a listed name,
`<>` or `MOM` (unit test).
AC-003: A `Client:` label matching a listed spelling uses the listed name; otherwise the name as
written (unit test).
AC-004: `Client:` with no name, `Client Dropped` and `Pending: Client` give no client (unit test).
AC-005: With several `Client:` labels, the first is used (unit test).
AC-006: The `Unconfirmed` chip, the `Guessed from the title` hint and both guessing notices no
longer appear (type check; page and report checked by eye).
AC-007: `Needs attention today` starts with an `Others` row (reason `Untagged`, open count) when
any open untagged ticket exists, and has none when there are none (unit test).
AC-008 (live): the title the owner reported, tagged `Client: <name>`, shows under that client.
