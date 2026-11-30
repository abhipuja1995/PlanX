# BUG REPORT

Status: Approved
<!-- Approved by the owner on 2026-11-29. -->
<!-- Scope approved: the diagnostic only. -->

## 1. Summary
On Render, loading data fails with `403` from Plane, although the owner's key
works from their computer. This step makes the cause visible; it is not yet the
fix.

## 2. Steps to Reproduce
Sign in on the deployed site. The data request fails.

## 3. Expected vs Actual
Expected: project data. Actual: `Plane API GET .../projects/ → 403`
(last seen 2026-11-29 00:08 IST, on the instance deployed at 00:07).

## 4. Environment
Render free web service, commit b3eaccf. From the owner's computer on
2026-11-29, `PlaneClient` with the owner's latest key returned 200 and seven
projects; Node's default request headers were not blocked.

## 5. Impact and Severity
High: the deployed dashboard shows no data.

## 6. Root Cause
**Found 2026-11-29 with the diagnostic:** Cloudflare, in front of Plane,
refused the request from Render. The reply was Cloudflare's HTML page, not
Plane's JSON, and lacked the `via` header that replies from the Plane server
carry, so the request did not reach Plane. Which Cloudflare rule did it is not
yet known. Separately, the key on Render is not the one that was tested from
the owner's computer (hashes differ); whether it is valid is not yet known.

Before the diagnostic, two explanations were open:
- Render holds a different value from the working key.
- Something between Render and Plane refuses Render's requests. Supporting
  sign, not proof: on 2026-11-28 Render got 403 while no `PLANE_API_KEY` was
  listed, and the same server answers a missing or empty key with 401 from the
  owner's computer.

`PlaneClient` discards Plane's reply and reports only the status, so the two
cannot be told apart.

## 7. Fix
Diagnostic only, in `lib/plane-client.ts`. When Plane answers with an error,
write one server log line with:
- the status, `content-type`, `server`, `via` and `cf-ray` reply headers;
- the first 200 characters of the reply body, with any occurrence of the key
  removed;
- facts about the configured key: its length, whether it has the
  `plane_api_` + 32 hex shape, and the first 8 characters of its SHA-256 hash
  (enough to compare two keys, not to recover one).

The key is never logged. The error shown to users does not change. A second
change will fix the cause once it is known, and this log can then be removed or
kept without the key facts.

## 8. Regression Test
`tests/regression/plane-error-log.test.mjs`: the log line holds the reply
details and key facts, never the key (also when the reply echoes it); the
thrown message is unchanged; successful requests log nothing.

## 9. Verification
Tests, type check and build. After deploy: one data load on Render, then compare
the logged hash with the working key's hash and read the reply body.

Result before deploy (2026-11-29): the 7 new log tests failed before the change;
then all 50 tests passed, with type check and build; lint showed nothing new.
A security review found no way for this log line to expose the key.
