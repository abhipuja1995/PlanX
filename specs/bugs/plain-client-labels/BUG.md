# BUG REPORT

Status: Approved
<!-- Approved by the owner on 2026-12-17. -->
<!-- Fix widened while building: the app's other labels (Client Dropped, Stage:, Pending:) are excluded too. -->


## 1. Summary
Tickets tagged with a client name, such as `LnT Finance ltd`, are reported as
having no client. The app only reads labels spelled `Client: <name>`.

## 2. Steps to Reproduce
1. Give a ticket in Client Project Management the label `LnT Finance ltd`.
2. Open the Clients tab, or wait for the anomaly email.

## 3. Expected vs Actual
Expected: the client is LnT Finance ltd. Actual: the ticket is in `Others` and
its creator and assignees are mailed "No Client".

## 4. Environment
Commit d359495. Labels read from Plane on 2026-12-17: none of the project's
30 labels starts with `Client:`.

## 5. Impact and Severity
High. Of 19 open tickets now flagged "No Client" (8 people), 18 are tagged.
The Clients tab, the daily client alert and the report show no clients.

## 6. Root Cause
`clientOf` in `lib/client-funnel.ts` requires the `Client:` prefix
(specs/features/client-from-labels FR-001). The team tags with the plain name.

## 7. Fix
Replaces FR-001 of client-from-labels.
- The client is the ticket's first label that is not `Blocker` or `Blocked`.
  A `Client:` prefix is still accepted and removed.
- A ticket with no such label stays in `Others` and is still reminded.
- Screen text asks for "a client label", not a "`Client: <name>` label".

Known limit: any other kind of label added to this project later (say
`Urgent`) would be read as a client.

## 8. Regression Test
`tests/unit/client-funnel.test.mjs`: a plain label is the client; `Blocker` and
`Blocked` are never the client; the prefix still works; no label gives none.
