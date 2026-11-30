# BUG REPORT

Status: Done
<!-- Approved by the owner on 2026-11-30: "Approve and push (Recommended)". -->

## 1. Summary
A badly pasted email service key can be written to the server log.

## 2. Steps to Reproduce
With a made-up key that has a line break inside it, build a request header as
the mailer does. Reproduced 2026-11-30, nothing sent.

## 3. Expected vs Actual
Actual: the error message repeats the key, and the mailer logs that message.
Expected:
- AC-001: A key with a line break or NUL is never sent and never appears in a
  log or a reply. The log says to paste the key again as one line.
- AC-002: A missing or empty key is reported the same way, before any send.
- AC-003: Spaces or line breaks only at the start or end are ignored.
- AC-004: A send with a bad key reports failure to the caller; it does not
  report emails as queued.
- AC-005: A dry run works without a key.

Note (2026-11-30): a setting cannot hold a NUL (Node cuts the value off there),
so the NUL part of AC-001 cannot occur and has no test.

## 4. Environment
Commit cf241b6, Node 26.13.0, made-up key. The key set on the server has not
been seen or checked.

## 5. Impact and Severity
Medium: needs a wrongly pasted key and a send by someone who holds the mailer
secret. Anyone who can read the server log would then see the key.

## 6. Root Cause
`app/api/mailer/route.ts` passes `BREVO_API_KEY` to `fetch` unchecked and logs
the error message. `lib/plane-client.ts` already guards the Plane key.

## 7. Fix
Before building any email, trim the key and refuse the send, with a fixed
message, if it is empty or contains a line break or NUL.

## 8. Regression Test
Add cases to `tests/regression/mailer-security.test.mjs`: fail before, pass
after.

## 9. Verification
Tests, type check and build. No real email and no real key.
