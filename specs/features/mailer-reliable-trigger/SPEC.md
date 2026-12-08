# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-12-08. -->

## 1. Feature Name
Reliable mailer trigger (wake the site, retry, outside timer)

## 2. Problem
GitHub fired no scheduled run after 1 Sep 2026, so the twice-daily digest did not go
out on its own (verified 8 Dec: no scheduled run 1 to 8 Dec). Also the site is on
Render's free plan, which sleeps when idle, so a call can reach a sleeping site.

## 3. User Story
As the owner, I want the digest to go out at 10:00 and 19:00 IST without my help, so
that the team never misses it.

## 4. Scope
### In Scope
- `.github/workflows/daily-mailer.yml`: wake the site before calling the mailer, and
  retry when the reply shows the call never reached the app (HTTP 502, 503 or 504)
- A second timer outside GitHub: cron-job.org, set up by the owner (settings in
  section 9). The GitHub schedule stays until it proves itself
- A test for the workflow's wake and retry rules

### Out of Scope
- Repeat protection in the mailer (two timers on the same day mean two digests)
- Paid Render cron job or paid Render plan
- Digest content

## 5. Functional Requirements
FR-001: Before the mailer call, the workflow requests `${MAILER_URL}/login` every
10 seconds, up to 3 minutes, until it gets HTTP 200. If it never does, the run fails
and the mailer is not called.
FR-002: The mailer call is retried up to 2 more times, 30 seconds apart, only after
HTTP 503. Never after 200, 401, 500, 502, 504 or a timeout (the mail may already be
queued, so a retry could send twice). Narrowed from "502, 503 or 504" on 2026-12-08
after the security review: a proxy can return 502 or 504 after the mail was queued.
FR-003: The owner sets four cron-job.org jobs (section 9) with failure alerts on.
FR-004: After the owner confirms one real cron-job.org send arrived, the GitHub
`schedule:` lines are removed in a separate small change (manual run stays).
Done on 2026-12-08 at the owner's request ("cron-job.org jobs are set, remove GitHub
schedule"), before a real cron-job.org send was seen. AC-006 is still open.

## 6. Business Rules
BR-001: Times are 10:00 and 19:00 IST. Wake pings run 5 minutes earlier.
BR-002: The shared secret is never written in the repo, a log or chat.

## 7. User Journey
At 09:55 the wake job pings the site. At 10:00 the mailer job calls `/api/mailer`.
The team gets the digest; if cron-job.org fails, its alert email reaches the owner.

## 8. Edge Cases
- Both timers fire on the same day: two digests (accepted during the trial)
- The site needs more than 3 minutes to wake: run fails, owner sees it in Actions
- Wrong secret: HTTP 401, no retry

## 9. Data Requirements
cron-job.org jobs (time zone Asia/Kolkata), all with "notify on failure":

| Job | Time | Request |
|---|---|---|
| Wake morning | 09:55 | GET `<site>/login` |
| Digest morning | 10:00 | GET `<site>/api/mailer`, header `Authorization: Bearer <MAILER_SECRET>` |
| Wake evening | 18:55 | GET `<site>/login` |
| Digest evening | 19:00 | GET `<site>/api/mailer`, same header |

`<site>` is `https://nirmaan-sg.onrender.com`. The owner pastes the secret into
cron-job.org; cron-job.org then holds it, so rotate `MAILER_SECRET` in Render and
GitHub if that account is ever exposed.

## 10. API Requirements
No server change.

## 11. Acceptance Criteria
AC-001: The workflow wakes the site before the mailer call.
AC-002: A fake server that answers 503 twice then 200 gets exactly 3 mailer calls.
AC-003: A fake server answering 500 gets exactly 1 mailer call.
AC-004: A fake server that never answers 200 on the wake URL makes the run fail with
no mailer call.
AC-005: Existing tests still pass; the schedule test still passes.
AC-006 (live): a cron-job.org run at 10:00 or 19:00 IST sends the digest, seen in
Brevo's Transactional logs.

## 12. Non-Functional Requirements
No new dependency. No secrets in the repo or logs (reply body still never printed).

## 13. Dependencies
Owner account on cron-job.org. `MAILER_URL` variable and `MAILER_SECRET` secret
already set in GitHub.

## 14. Open Questions
None. Approval pending.

## 15. Definition of Done
AC-001 to AC-005 verified; AC-006 and FR-004 only after a real cron-job.org send.
