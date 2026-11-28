# Review: Project allowlist and pagination bug (2026-11-28)

TypeScript and security reviewers, run on the uncommitted changes before the
two pagination fixes below. The fixes were checked by tests and route checks,
not re-reviewed. Neither review found a critical or high issue, a way to get
unlisted project data from the changed code, or a fail-open path.

## Introduced by this change
| Finding | Severity | Outcome |
|---|---|---|
| Separately cached pages could be mixed, silently dropping items | Medium | Fixed: multi-page lists are read live |
| No page limit | Low | Fixed: fails after 200 pages |
| Tests missed member pagination, `noCache` and params on other lists, identifier cleanup | Medium | Tests added |
| No automated route test, so a route dropping the allowlist would go unnoticed | Medium | Open; routes checked by hand (TESTS.md) |
| New setting not in README or `.env.example` | Low | Open; set it on each deployment before deploying |
| Items deleted during a fetch can be skipped | Low | Open; noted in BUG.md |

## Capacity risk
From the code: with four projects, one Refresh makes at least 50 Plane
requests (two dashboard calls of at least 25), before cycle, module or extra
page requests. Plane's public default limit is 60 per minute; the self-hosted
limit is not known. PlanX does not retry.
