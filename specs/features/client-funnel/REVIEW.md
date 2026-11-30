# Design, tests and review: client funnel (2026-11-30)

## Design
- `lib/client-funnel.ts`: client matching, stages, funnels and summaries.
- `/api/issues`: client name per Sales item, `clientDataIncomplete`.
- `components/ClientsTab.tsx`: the tab; client cards are native `details`.

## Tests
`tests/unit/client-funnel.test.mjs` and `tests/regression/clients-api.test.mjs`
use made-up names; each failed before its code. All 109 tests, the type check
and the production build passed.

Browser, made-up data: tab only in the Sales view; funnel counts and order;
choosing a stage, including an empty one; keyboard; 264 contrast checks in each
theme with none below target; 375px width; module failure shows "unavailable"
and recovery restores the clients. Not viewed: the loading and no-client
messages.

The owner's real titles were also run locally, outside the repository: every
item matched a listed client.

## Review
| Finding | Outcome |
|---|---|
| High: a failed module lookup was ignored, so clients could be grouped wrongly | Fixed with the owner's approval (spec amended); test and browser check |
| Medium: scope of the servicing funnel | Owner chose all non-meeting items; spec wording clarified |
| Low: `Name - MOM` could create a second client | Fixed, with a test |
| Low: two stage labels, the earlier one won | Fixed: furthest wins, with a test |
| Low: opened client cards close at each refresh | Not changed |
| Low: after a retried failed refresh, items can be grouped briefly before module data returns | Not changed |

The fixes were not reviewed again.

## Moved into Insights (2026-11-30, owner's instruction)
`Clients` became an Insights sub-tab. Browser, made-up data: no top-level tab;
sub-tab only in the Sales view; leaving that view returns to Summary; stage
choice works; fits 375px. The Insights headline cards stay above it; they count
tasks, meeting notes included. The servicing caption was corrected. This change
had no separate code review.
