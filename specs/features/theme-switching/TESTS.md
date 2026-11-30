# Tests: dark and light toggle (2026-11-30)

Local production build with a fake Plane server and test-only sign-in.
`tests/unit/theme.test.mjs` failed first (no module), then passed.

| Criterion | Evidence | Result |
|---|---|---|
| AC-001 | No saved choice; device setting switched dark then light while open | Pass |
| AC-002 | Toggle and keyboard; no new data request; survived reload and sign-out | Pass |
| AC-003 | Fixed script is in `<head>`, before the page body. Flash not measured | Pass by construction |
| AC-004 | Four tabs, Insights views, a pop-up, a filter list, a chart tooltip, login. Loading, empty and error states not viewed | Partly checked |
| AC-005 | 6,886 text checks in both themes; outline and focus colours at least 3:1 (computed) | One exception below |
| AC-006 | Dark colours kept, except red, blue, violet and muted grey used as text, two faded labels and input outlines | Pass |
| AC-007 | Two labelled buttons with pressed state and focus ring; fits 375px | Pass |
| AC-008 | Unit test, type check, production build | Pass |

## Known limits
- State labels coloured with the colour set in Plane can fall below 4.5:1 in
  the Charts view (4.23 light, 3.69 dark with the sample colour). PlanX does not
  change Plane's colours.
- Needs Chrome or Edge 123, Safari 17.5, Firefox 120 or later. Older browsers
  would lose colours; there is no fallback.
- At phone width the tab bar runs off the screen, as before this change.
- Not checked: real devices, other browsers, Google sign-in.
