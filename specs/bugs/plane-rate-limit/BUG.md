# BUG REPORT

Status: Approved
<!-- Approved by the owner on 2026-11-30: "Approved and deploy". -->

## 1. Summary
When Plane refuses a request as too frequent (429), the whole dashboard shows an
error and no tickets.

## 2. Steps to Reproduce
Seen on the live site on 2026-11-30: just after a release (cleared by waiting),
and again at 19:37 and 19:39 IST, still failing after a 90-second wait. The
refused requests were the project list and project member lists.

## 3. Expected vs Actual
Actual: `Error: Plane API GET ... → 429` and no tickets.
Expected:
- AC-001: A refused request is retried after the wait Plane asks for, or after
  growing waits, within a total limit of 60 seconds.
- AC-002: The server sends Plane requests through one shared queue that stays
  under a set number per minute (default 50, changeable by a server setting).
- AC-003: Requests for the same data made at the same time share one call.
- AC-004: If Plane still refuses, the dashboard shows the last complete data
  with the time it was read and says it is not current. It never shows partial
  data as complete. With no earlier data, it says Plane is busy and to try again
  in a minute.
- AC-005: The automatic 30-minute reload no longer forces every request to skip
  the 5-minute cache. `Refresh` still does.
- AC-006: No key or ticket data is written to the log.

## 4. Environment
Live Render service, commit ce3dda5, six projects. Not checked: the limit set on
the Plane server, Render logs, and whether anything else uses the same API key.
Plane's published default for an API key is 60 requests per minute.

## 5. Impact and Severity
High: everyone sees an empty dashboard while it lasts. The daily email uses the
same client and would fail too.

## 6. Root Cause
Likely, not yet proven from server logs:
- One load needs at least 37 requests with an empty cache (the project list and
  six lists for each of six projects), and the second stage adds one for every
  cycle and module.
- `lib/plane-client.ts` throws on any refused request and never retries.
- `app/api/issues/route.ts` asks for all projects at once, and one failure
  fails the whole reply.
- Every open dashboard reloads every 30 minutes, skipping the cache.

## 7. Fix
Retry and the shared queue in `lib/plane-client.ts`; the last complete reply
kept in memory by `/api/issues`; the timed reload uses the cache.

Known limits: a first load with an empty cache may take more than a minute if
the limit stays at 60. Kept data is lost on a restart. Raising the limit on the
Plane server (its `API_KEY_RATE_LIMIT` setting) would help more than any change
here and needs no code.

## 8. Regression Test
`tests/regression/plane-rate-limit.test.mjs` with a fake Plane that returns 429:
fails before the fix, passes after.

## 9. Verification
Tests, type check, build, then a signed-in load on the live site.

## 10. Open Questions
None blocking. Recommended: also ask whoever runs the Plane server to raise the
limit for this key.

## 11. Review and tests (2026-11-30)
Tests failed before the code. A first review blocked the release; fixed, each
with a test that failed first:

| Finding | Outcome |
|---|---|
| Critical: Next.js's cache can serve data of any age and refresh it outside the queue | Replaced by our own 5-minute cache of successful reads |
| High: queue time used up the retry time | Retry time counts from the first refusal |
| Medium: after giving up, others went straight to Plane | The queue pauses for everyone (up to 60s) |
| Medium: a reply with a failed lookup could replace the last complete one | Never kept |
| Medium: "Last updated" showed now for older data; the banner had no date | Fixed |

All 143 tests, type check and build passed. On a real Next.js server with a
fake Plane: loads succeeded while some requests were refused; with all refused,
older data stayed with the dated banner; it recovered on the next Refresh.
The fixes were not reviewed again.

Known limits: after one refusal, other lists in that load continue in the queue.
The queue does not guarantee order. With many cycles and modules, a first load
can take minutes or fail; reads that succeed are kept, so a retry gets further.
The daily email fails rather than sending when Plane stays busy; if a run takes
longer than the workflow waits, running it again could send twice.
