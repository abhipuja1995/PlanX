# Tests: Project allowlist and pagination bug

Run (Node 22.18+ or 23.6+; run on 26.13.0):
`node --test tests/unit/*.test.mjs tests/regression/*.test.mjs`
No `package.json` script or CI job runs these.

Result on 2026-11-28, final code: 21 of 21 passed. `tsc --noEmit` and
`next build` passed. Both new test files failed before their code was written;
the cached-page and page-limit tests failed before those two fixes. Tests added
only to close review gaps passed at once.

Route checks used a production build in a scratch copy (sign-in middleware
removed there only), a fake key and a fake Plane server with 7 made-up
projects, one of them holding 600 issues. Rerun on the final code.

| Criterion | Evidence | Result |
|---|---|---|
| AC-001 | `/api/issues`, normal, `enrich=1`, `refresh=1` and both: four projects only, 609 issues, filter options match | Pass (fake) |
| AC-002 | Mailer `dry=1`: four projects only, nothing queued | Pass (fake) |
| AC-003 | Fake server log: no per-project request for the other three | Pass (fake) |
| AC-004 | List unset: `/api/issues`, mailer dry run and send request return 500, no project request, nothing queued | Pass (fake); empty values: unit test |
| AC-005 | `tests/unit/project-allowlist.test.mjs` | Pass |
| AC-006 | `tsc --noEmit`, `next build` | Pass |
| Bug | `tests/regression/plane-pagination.test.mjs`; route checks apply a cycle found on a later page | Pass (fake) |

## Live check against real Plane (2026-11-28)
Read-only, with the owner's permission, on the current project list: item
totals matched Plane, and a mailer dry run queued nothing. Figures are not
published in this repository.

## Not verified
- Any deployment, the Docker image, Google sign-in.
