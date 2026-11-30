# BUG REPORT

Status: Approved
<!-- Approved by the owner on 2026-11-30, with the recommended answers (test_to
removed; dry run shows type, count and issue keys; workflow reads MAILER_URL;
AC-005 approved). This repository is public, so this copy leaves out
reproduction and impact detail. -->

## 1. Summary
Harden `/api/mailer` and the daily mailer workflow: access, personal data in
replies and logs, and the safety of email HTML.

## 2. Steps to Reproduce
Left out of the public copy. The regression test checks each criterion below.

## 3. Expected vs Actual
Expected (acceptance criteria):

- AC-001: If `MAILER_SECRET` is unset or shorter than 32 characters, every call
  gets 401. Nothing is read from Plane and nothing is sent.
- AC-002: The secret is accepted only as `Authorization: Bearer <secret>`,
  compared in constant time. A missing or wrong value, or `?secret=`, gets 401.
- AC-003: No response contains a name or email address, with or without
  `dry=1`. A dry run lists, for each digest, its type, issue count and issue
  keys. A send reports counts only.
- AC-004: No request value can set or change a recipient. `test_to` has no
  effect.
- AC-005: Server logs contain no email address. A failed request returns a
  fixed error message; the detail goes to the server log.
- AC-006: Every value from Plane or from settings is escaped before it goes into
  email HTML, in text and in link addresses: member, issue, state and project
  names, project key, issue number, priority, IDs, base URL and workspace.
  Names with `&`, quotes or `<` still read correctly.
- AC-007: The workflow sends the secret in the header, passes it to the script
  as an environment value, and never prints the response body. It prints the
  HTTP status and counts, and fails on a non-200 status or a missing address.

## 4. Environment
Found at commit b3eaccf and checked with fake data only.

## 5. Impact and Severity
High.

## 6. Root Cause
The route did not enforce its own access check strictly enough, returned and
logged more than needed, and did not escape values in email HTML. The route is
outside the sign-in middleware because the scheduled call needs it.

## 7. Fix
- Route: refuse unless the secret is set, long enough and matches the header.
- Route: remove `test_to`, take addresses out of replies and send logs, return a
  fixed error message, escape values in email HTML.
- Workflow: header, environment value, address from a repository variable, no
  reply body in the log.

Owner steps: create a new random secret of at least 32 characters, set it in
Render and in GitHub, set the `MAILER_URL` variable, then enable the workflow.

## 8. Regression Test
`tests/regression/mailer-security.test.mjs`, Node's built-in test runner, no new
dependency (needs Node 22.15 or 23.5 or later).

## 9. Verification
See TESTS.md and REVIEW.md. No real email, and no call to a real service.
