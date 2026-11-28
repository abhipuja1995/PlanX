# Design: Overdue split

- Rules live in `lib/dashboard-views.ts`: `isDone` and `overdueDays` move there
  from the page (one source), plus `isOpen`, `isBug` (no longer depends on the
  view), `isFeature` and `splitOverdue`, which returns the four sorted lists.
  Cycle end uses the same "day is over" rule as Due Date.
- `app/page.tsx`: `filtered` applies only the dashboard filters. The Overdue tab
  renders `splitOverdue(filtered)`; its tab count is the first three sections.
- Section tables are flat (new `flat` prop on `IssueTable`): nesting would break
  the sort order and can hide sub-sub-items. A `showCycleEnd` prop adds the
  cycle end date for Cycle Backlog.
- Cycle data state: loading while the second request runs, unavailable if it
  fails (new `cycleFailed` flag), otherwise ready.
- `InsightsTab` no longer needs the `view` prop.
- Loads can overlap, so each one is numbered and only the latest may update the
  page (added after review).
