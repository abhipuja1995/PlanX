# FEATURE SPECIFICATION

Status: Approved
<!-- Superseded in part on 2026-12-08: the GitHub schedule was removed and cron-job.org now sends at
10:00 and 19:00 IST (specs/features/mailer-reliable-trigger). -->
<!-- Approved by the owner on 2026-12-08 ("approve mailer schedule"). Asked for on 2026-12-07: "Yes, please set up a scheduler to automatically send emails twice daily, at 10 AM and 7 PM." -->

## 1. Feature Name
The daily digest goes out twice a day, at 10:00 and 19:00 IST

## 2. Problem
The digest is sent once a day at 8:00 AM IST by a GitHub schedule
(`.github/workflows/daily-mailer.yml`). GitHub ran no scheduled run from
1 to 7 December 2026; the last scheduled runs, in August and September, started
hours late. Every send since has been a manual run. The team wants two digests a
day instead of one.

## 3. User Story
As a lead, I want the digest at 10 AM and 7 PM every day without anyone starting
it, so that the team sees overdue work and anomalies twice a day.

## 4. Scope
### In Scope
- Two scheduled runs a day: 10:00 IST (04:30 UTC) and 19:00 IST (13:30 UTC)
- The 8:00 AM IST schedule is removed
- A test that the workflow holds exactly those two schedules

### Out of Scope
- The digest's content, recipients or the mailer endpoint
- Skipping a send when the same digest already went out (the mailer does not
  check for repeats)
- A scheduler outside GitHub (see Open Questions)
- Delivery reports

## 5. Functional Requirements
FR-001: The workflow runs at `30 4 * * *` and `30 13 * * *` (UTC), which is
10:00 and 19:00 IST.
FR-002: The old `30 2 * * *` schedule is gone, so no third send happens.
FR-003: Starting the workflow by hand still works.

## 6. Business Rules
BR-001: Times are IST (UTC+5:30), as the owner's earlier 8:00 AM was.
BR-002: Each scheduled run is one real send to the team.

## 7. User Journey
At 10:00 and 19:00 IST the team gets the digest. Nobody starts anything.

## 8. Edge Cases
- GitHub starts a scheduled run late or not at all. Known; see Open Questions.
- A manual run near a scheduled time sends a second digest. The mailer does not
  stop repeats, so check the Actions page first.
- A run that GitHub shows as green can still mean Brevo refused the emails: the
  sending happens after the reply. Brevo's Transactional logs show the truth.

## 9. Data Requirements
None.

## 10. API Requirements
None. The endpoint `/api/mailer` is unchanged.

## 11. Acceptance Criteria
AC-001: A test reads the workflow file and finds exactly the two schedules in
FR-001.
AC-002: All tests, type check and build still pass.
AC-003: After the push, the next scheduled time (10:00 or 19:00 IST) produces a
run on GitHub, and the digest arrives.

## 12. Non-Functional Requirements
No change.

## 13. Dependencies
`MAILER_URL` and `MAILER_SECRET` set in GitHub, `MAILER_SECRET` and
`BREVO_API_KEY` set in Render, and Brevo's sender verified. All are in place as of
2026-12-06.

## 14. Open Questions
GitHub's schedule did not fire for a week. If it misses the next scheduled time,
the fallback is a Render Cron Job that calls the same address with the same
secret, and the GitHub schedule is removed so nobody gets two. That needs the
owner to create the job in Render, and it costs a small amount a month.

## 15. Definition of Done
Every acceptance criterion is verified, including a scheduled run seen on the
live system.
