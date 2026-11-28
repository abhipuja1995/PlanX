# Review: Workspace selector (2026-11-28)

React reviewer: approve; no critical, high or medium findings. It found no
place that still shows or sends unscoped or stale data after a switch.

| Low finding, introduced | Outcome |
|---|---|
| Keeping the Insights sub-tab made returning to Insights request AI text again | Fixed; rechecked in the browser |
| Selected anomaly type survived a view switch | Fixed; rechecked in the browser |
| A selected project with no issues after a refresh shows as an ID | Open; its "Clear" control works |

While Insights is on an AI sub-tab, each view switch requests new AI text (a
call to xAI if its key is set). That follows FR-004 and FR-005.

## Already there, not changed
- "Total Open Bugs" counts anything not completed, including cancelled items.
  In the Bugs view every cancelled item therefore counts as an open bug.
- AI errors show as empty cards; AI text is not regenerated after a refresh.
- Cycle and module data briefly disappear during a refresh.
- On a phone the tab row is wider than the screen.
