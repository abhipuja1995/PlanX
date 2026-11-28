# Tests: Workspace selector (2026-11-28)

`node --test tests/unit/*.test.mjs tests/regression/*.test.mjs`: 27 of 27
passed (6 for `lib/dashboard-views.ts`, failing before the module existed).
`tsc --noEmit` and `next build` with sign-in middleware passed.
Impeccable detector on `app/page.tsx` and `app/globals.css`: no findings.

Browser checks used a production build in a scratch copy (sign-in middleware
removed there only), a fake Plane server with 15 made-up issues in four
allowed projects plus one unlisted project, and a stubbed AI endpoint.
"Bug" labels: 2 in `CLIENTPROJ`, 1 in `QCRCAFIXES`. Scripts drove the page.

| Criterion | Evidence | Result |
|---|---|---|
| AC-001 | Each choice on Overall, Overdue, Anomaly showed only its projects; Insights tags card and AI request totals matched | Pass |
| AC-002 | Totals and Overall/Overdue/Anomaly counts: All 15, Sales 6, Bugs 4, Product 5 | Pass |
| AC-003 | Project, Assignee, State, Priority and Cycle choices matched the view; Module and Created by checked by unit test and code only; switching cleared a selected filter and the anomaly type | Pass |
| AC-004 | Bug count: Bugs 4 of 4 (1 labelled), All 3, Sales 2, Product 0 | Pass |
| AC-005 | A delayed Bugs AI reply arriving after switching to Sales never appeared | Pass |
| AC-006 | Product stayed selected through Refresh and background loading | Pass |
| AC-007 | Tab key focuses it with a 2px outline; pressing B selects Bugs; visible "Workspace" label; at 375px the control sits inside the screen | Pass |
| AC-008 | Unit tests, type check, build | Pass |

The 30-minute auto-refresh was not waited for; it uses the same load function
as the Refresh button. After the two review fixes, tests, type check, build,
totals, Refresh and the fixed behaviours were rechecked.

## Not verified
Real Plane data, real AI text, Google sign-in, any deployment, a screen reader.
