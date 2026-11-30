# Tests: filter button on phones (2026-11-30)

Local production build with fake data. No automated test covers the screen.

| Criterion | Evidence | Result |
|---|---|---|
| AC-001 | 375px: filters start hidden; button visible beside the tabs on Overall; also present on Overdue | Pass |
| AC-002 | Opened, picked a project: count 1; hidden again, rows stayed filtered | Pass |
| AC-003 | No button on Anomaly or Insights | Pass |
| AC-004 | At 640px and desktop the button is hidden and filters show | Pass |
| AC-005 | 44px; name includes the count; `aria-expanded`; Enter works; seen in both themes | Pass; contrast of the count computed from the theme colours, not measured |
| AC-006 | Type check, 90 tests, build; no new dependency; lint unchanged (8 older problems) | Pass |

Tab spacing is tighter on phones so part of the next tab shows. The page no
longer scrolls sideways. Not checked: a real phone. Review: see REVIEW.md.

## Live, signed in (2026-11-30)
375px simulated phone, real data, no data changed: 44px button, filters start
hidden, count 1 after choosing a filter, kept while hidden, cleared again, no
sideways page scroll. Not checked on a physical phone.
