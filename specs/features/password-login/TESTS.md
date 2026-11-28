# Tests: Temporary admin password sign-in (2026-11-28)

`node --test tests/unit/*.test.mjs tests/regression/*.test.mjs`: 42 of 42
passed; the sign-in tests failed before the code existed. `tsc --noEmit`,
`next build`, and lint on the changed files passed. Impeccable detector on the
sign-in page: no findings.

End-to-end checks ran on a local production build with the sign-in middleware
**on**, throwaway test values from the unit test, and fake Plane data.

| Criterion | Evidence | Result |
|---|---|---|
| AC-001 | Right values sign in and load data; wrong user and wrong password get the same reply after 1 s | Pass |
| AC-002 | Unit test; a server without the settings refuses sign-in | Pass |
| AC-003 | Sixth attempt refused with the right password; another address unaffected | Pass |
| AC-004 | Signed out, `/` and `/api/issues` redirect; after Sign out the data request lands on the sign-in page with no data | Pass |
| AC-005 | Password not in the browser bundle, server log, URL or browser storage; only throwaway test values are in the repo | Pass |
| AC-006 | Unit tests, type check, build | Pass |
| AC-007 | Typed, Tab and Return in the browser; at 375px the fields fit with no sideways scroll | Pass |
| BR-005 | Signed tokens: 7 hours old works; over 8 hours old, or without a sign-in time, is refused and cleared | Pass |

The end-to-end and browser checks ran before the last fix (non-text values),
which is covered by its unit test, the type check and the build.

## Not verified
Sign-in on Render with the real settings, a screen reader, `npm audit`.
