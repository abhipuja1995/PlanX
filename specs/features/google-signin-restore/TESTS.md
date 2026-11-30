# Tests: Google sign-in with password backup (2026-11-30)

`node --test tests/unit/*.test.mjs tests/regression/*.test.mjs`: 76 of 76
passed. The sign-in rule tests failed before the code existed, and the four
company-account tests failed before that rule was added. `tsc --noEmit`,
`next build`, and lint on the changed files passed.

Runs on a local development server with made-up settings.

| Criterion | Evidence | Result |
|---|---|---|
| AC-001 | Unit tests for every accepted and refused profile | Pass |
| AC-002 | Browser: both ways in; tab order Google, user ID, password, Sign in; at 375px no sideways scroll | Pass |
| AC-003 | The sign-in request redirects to Google with this server's `/api/auth/callback/google`, account chooser, company hint, state and PKCE | Pass locally |
| AC-004 | Unit tests for password, attempt limit and session age; signed-out data redirects | Pass |
| AC-005 | Unit tests, type check, build | Pass |
| AC-006 | Owner's Google setup and live sign-in | Not yet |
| Edge: no Google settings | The button returns to the sign-in page with the Google message | Pass |
| Messages | Refused account, Google error and password error each show their own text; no old message while a password attempt is pending; a failed request to start Google sign-in shows the Google message | Pass |

The local redirect and phone-width checks ran before the last changes (company
account rule, pending message, failed request); the final tree passed the tests,
type check, build and lint, and the message checks were run on it.

## Not verified
A real Google sign-in, the `hd` value Google reports for a company account, the
connection between `lib/auth.ts` and the rule by an automated test, a screen
reader, `npm audit`.
