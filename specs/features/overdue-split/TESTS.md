# Tests: Overdue split (2026-11-28)

`node --test tests/unit/*.test.mjs tests/regression/*.test.mjs`: 32 of 32
passed in India time; the new rule tests failed before the code existed.
`tsc --noEmit` and `next build` with sign-in middleware passed. Impeccable
detector on `app/page.tsx`: no findings.

Browser checks used a production build in a scratch copy (sign-in middleware
removed there only) and a fake Plane server with 12 made-up items. Expected
results were set before running.

| Criterion | Evidence | Result |
|---|---|---|
| AC-001 | All: bugs 3, features 2, other 1, tab 6. Sales 1/0/1, Bugs 1/0/0, Product 1/2/0; bug sub-item of a late feature counted once, under bugs | Pass |
| AC-002 | Cancelled and completed items in no section; Total Open Bugs 4 (cancelled bug left out) | Pass |
| AC-003 | Backlog: three open items from the ended cycle, including a future and a missing due date; completed and cancelled ones left out | Pass |
| AC-004 | Unlabelled Bot QC item counted as a bug in All and Bugs | Pass |
| AC-005 | Every view checked; a Project filter changed all sections and the tab count | Pass |
| AC-006 | Loading, server error, network error, recovery, overlapping refreshes: no count shown unless ready. Server-side cycle lookup failures are not covered (see REVIEW.md) | **Partial** |
| AC-007 | Unit tests, type check, build | Pass |
| AC-008 | Four `h2` headings; at 375px sections fit and tables scroll inside them | Pass (no screen reader used) |

## Update: Platform Engineering replaced Builder (2026-11-28)
Four tests failed before the code change; then 33 of 33 passed, with
`tsc --noEmit` and `next build`. The browser checks above used `BUILDER` and
were not repeated; the change is two project identifiers. Each view was also
checked read-only on live data; figures are not published in this repository.

## Not verified
The page against live data in a browser, live cycle data, Google sign-in, any
deployment.
