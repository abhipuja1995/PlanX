# Tests: dark and light toggle (2026-11-30)

Local production build with a fake Plane server and test-only sign-in.
`tests/unit/theme.test.mjs` failed first (no module), then passed.

| Criterion | Evidence | Result |
|---|---|---|
| AC-001 | No saved choice; device setting switched dark then light while open | Pass |
| AC-002 | Toggle and keyboard; no new data request; survived reload and sign-out | Pass |
| AC-003 | Fixed script is in `<head>`, before the page body. Flash not measured | Pass by construction |
| AC-004 | Four tabs, Insights views, a pop-up, a filter list, a chart tooltip, login; empty and error states in both themes (5.2:1 to 7.6:1). Loading state not viewed; it uses text and card colours checked elsewhere | Pass; loading state by colour only |
| AC-005 | 6,886 text checks in both themes; outline and focus colours at least 3:1 (computed) | One exception below |
| AC-006 | Dark colours kept, except red, blue, violet and muted grey used as text, two faded labels and input outlines | Pass |
| AC-007 | Two labelled buttons with pressed state and focus ring; fits 375px | Pass |
| AC-008 | Unit test, type check, production build | Pass |

## Known limits
- State labels coloured with the colour set in Plane can fall below 4.5:1 in
  the Charts view (4.23 light, 3.69 dark with the sample colour). PlanX does not
  change Plane's colours.
- Needs Chrome or Edge 123, Safari 17.5, Firefox 120 or later. Older browsers
  would lose colours; there is no fallback. Accepted by the owner on 2026-11-30.
- At phone width the tab bar ran off the screen; changed later by the phone
  filter button.
- Not checked: real devices, other browsers, Google sign-in.

## Live, signed in (2026-11-30)
The toggle switched both ways on the real dashboard; the earlier setting was
restored. Contrast on real data (four tabs, Charts, Weekly Report, both themes):
13,278 text checks. The 17 below target were all in Charts and all in state
colours set in Plane (2.15:1 to 3.30:1). The loading screen was seen in light.

Open: the owner has not accepted the Plane-colour exception to AC-005, so the
feature stays open.
