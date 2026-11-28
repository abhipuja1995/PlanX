# BUG REPORT

Status: Approved
<!-- Approved by the owner on 2026-11-29 ("lets do", answering the request to
approve this fix). Pushing needs a separate OK. -->

## 1. Summary
If `PLANE_API_KEY` contains a line break or NUL inside it, the error raised for
the request includes the whole value. The routes log that message and return it.

## 2. Steps to Reproduce
With a made-up key containing a line break (for example the key pasted twice on
two lines), call any `PlaneClient` list method.

## 3. Expected vs Actual
Expected: an error that does not contain the value. Actual: Node's header
validation error repeats it (reproduced 2026-11-29, Node 26.13.0).

## 4. Environment
Commit 763a443. A trailing line break, quotes or spaces do not trigger it.

## 5. Impact and Severity
High: a badly pasted secret would reach logs and the caller.

## 6. Root Cause
`lib/plane-client.ts` passes the configured value to `fetch` as a header
without checking it.

## 7. Fix
Before `fetch`, refuse a value that, ignoring surrounding whitespace, contains
a line break or NUL. The message names the setting and never includes the value.
Nothing is sent.

## 8. Regression Test
`tests/regression/plane-bad-key.test.mjs`, using the real `fetch` against a
closed local port: fails before the fix, passes after. A trailing line break
still works.

## 9. Verification
All tests, type check, build.

Result (2026-11-29): before the fix, all 5 bad-value cases showed the made-up
key in the error. After it, all 56 tests passed, with type check and build;
lint showed nothing new. The security reviewer of the previous change proposed
this same guard; the final edit was not reviewed again. The owner asked for the
push on 2026-11-29.
