# BUG REPORT

Status: Approved
<!-- Approved by the owner on 2026-11-28. -->

## 1. Summary
PlanX reads only the first page of every Plane list. A project with more than
250 issues silently loses the rest in the dashboard and the daily email.

## 2. Steps to Reproduce
1. Give `PlaneClient` a fake Plane server holding 600 issues in one project.
2. Call `listIssues` and unpack the result as both routes do.

## 3. Expected vs Actual
Expected: 600 issues. Actual: 250 issues, 1 request, no error (reproduced
2026-11-28).

## 4. Environment
Repository at commit 63b4ca1, Node 26.13.0, fake server (no real Plane data).
Not yet checked: whether any real project currently exceeds one page.

## 5. Impact and Severity
Medium to high for any project over one page: totals, overdue, anomalies, bugs
and insights are computed from incomplete data, and nothing says so. The other
lists send no page size, so they stop at the server's default page size.

## 6. Root Cause
- `lib/plane-client.ts`: `listIssues` requests `per_page=250` once; no list
  method follows `next_cursor`.
- Both routes' `arr()` keeps `results` and discards `next_page_results`.
- Plane's public source (`apps/api/plane/utils/paginator.py`) returns
  `results`, `next_cursor` and `next_page_results`. The self-hosted server's
  version is not known.

## 7. Fix
One change in `lib/plane-client.ts`; the routes stay as they are.
- A shared helper requests pages while `next_page_results` is true, passing
  `next_cursor` and keeping the same query parameters, and returns one array.
- All list methods use it: issues, projects, states, labels, cycles, cycle
  issues, modules, module issues and members.
- A response without pages (members) is returned unchanged.
- Items repeated across pages (data changing during a fetch) are kept once,
  matched by `id`.
- The refresh setting (`noCache`) applies to every page.
- A list with more than one page is read live, including page 1 (one extra
  request). Next.js caches each page separately, and mixing pages of different
  ages can drop items (found in review, 2026-11-28). Single-page lists stay
  cached.
- If a later page fails, Plane reports more pages without a new cursor, or a
  list passes 200 pages, the call fails. It never returns a partial list. Known
  limit: if items are deleted in Plane while pages are being read, offset
  paging can still skip one. Routes keep their current error
  handling, including skipping a failed cycle or module lookup.

Out of scope: request rate limiting and retries.

Known risk: each extra page is one more request. Plane's public default limit
for an API key is 60 requests per minute (`API_KEY_RATE_LIMIT`); the
self-hosted value is not known. PlanX has no retry. The project allowlist
reduces the number of requests.

## 8. Regression Test
`tests/regression/plane-pagination.test.mjs`, using Node's built-in test runner
(no new dependency, needs Node 22.18 or 23.6 or later): fails before the fix, passes
after. Cases: 600 issues over 3 pages; a response without pages; a repeated
item; a failing later page; a repeated cursor; `noCache` on every page.

## 9. Verification
- Regression test, type check and production build.
- With the user's permission to use the Plane key: for each of the four
  projects, compare the number of issues returned with Plane's `total_count`.
