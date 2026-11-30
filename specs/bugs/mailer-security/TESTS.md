# Tests: email route security fix (2026-11-30)

`tests/regression/mailer-security.test.mjs` loads the real route with fake Plane
and Brevo replies; no network, no email. Before the fix 8 of its 9 tests failed.
After it, all tests passed (85 of 85), with type check, production build and
lint on the changed code files.

| Criterion | Evidence | Result |
|---|---|---|
| AC-001 to AC-005 | Regression tests | Pass |
| AC-006 | Regression test with hostile values; removing any one of 10 escapes makes it fail | Pass |
| AC-007 | The scheduler script run with a fake `curl`: 200, 500, non-number counts, missing address, plain http. No reply or secret printed; no request without a safe address | Pass |

## Live (2026-11-30)
After deploy, a request without the secret got 401. The older log item in
REVIEW.md is fixed in `specs/bugs/brevo-key-in-logs`.

## Not verified
A real Brevo send, the scheduler on GitHub, repository and server settings,
`npm audit`.
