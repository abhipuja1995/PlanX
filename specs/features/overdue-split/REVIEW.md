# Review: Overdue split (2026-11-28)

React reviewer: no critical or high findings.

| Finding | Severity | Outcome |
|---|---|---|
| Overlapping loads: an older result could mark newer data unavailable, or show a count while newer data was loading | Medium | Fixed; both reproduced in the browser before the fix and rechecked after. The fix was not re-reviewed |
| If cycle lookups fail on the server (`app/api/issues/route.ts`, `.catch(() => [])`), the response still succeeds and Cycle Backlog shows 0 or too few | Medium | **Open.** Breaks FR-006 when many or all lookups fail (found in code, not reproduced). Fixing it changes the API response, which the spec says is unchanged, so it needs the owner's approval |
| A cycle end stored as a UTC time late in the day reads one day late in India | Medium (raised after the live check) | Open. The real server stores cycle ends as `YYYY-MM-DDT23:59:00Z`, so in India items enter Cycle Backlog a day late and "Ended" shows the next day |
| West of UTC, or on a daylight-saving change, dates can be a day out (older code, now shared). Tests also assume an India-like timezone | Low | Open |
| Insights By State, By Cycle and By Assignee keep older overdue rules | Low | Open; outside this spec |

The 0-or-too-few case is most likely when Plane limits requests: PlanX makes
one request per cycle and does not retry.
