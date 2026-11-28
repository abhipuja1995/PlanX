# Design: Workspace selector

- New `lib/dashboard-views.ts` (pure): the four choices and their project
  identifiers, `issuesInView`, `isBug`, `filterChoices`.
- `app/page.tsx` keeps one `view` state. One memo, `scoped`, replaces `issues`
  for the header total, tab counts, lists, parent lookup, Anomaly and Insights.
- Filter choices are derived from `scoped` in the browser, so the stored
  server `filters` state is removed. The API response is unchanged.
- Switching calls the existing `clearFilters`. `InsightsTab` is keyed by view,
  so its AI text, drill-down and searches reset and a late AI response for the
  old view is discarded. Its sub-tab state moves to the page so it stays open
  across a view switch; leaving Insights resets it to Summary, so returning
  makes no AI request by itself, as before. `AnomalyTab` is keyed by view too,
  which clears its selected anomaly type.
- Control: a native `<select>` with a visible "Workspace" label, styled like
  the current filters, replacing the "Workspace: cr-product" header text.
