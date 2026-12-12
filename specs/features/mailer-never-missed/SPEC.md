# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-12-12 ("approve catch-up"). -->

## 1. Feature Name
Mailer never missed (no oversized wake reply, catch-up sends)

## 2. Problem
On 11 Dec 2026 the 10:00 IST digest did not go out. Both cron-job.org calls that
morning (the 09:55 wake and the 10:00 digest) failed with "output too large" after
about 1 second, and Brevo has no mail from that morning. The awake site answers with
small replies (`/login` 5.7 KB, a refused mailer call 24 bytes), so the large reply
did not come from the app. Most likely it was Render's page for a sleeping site; this
is not confirmed because Render's logs were not read. On 10 Dec 10:00 the digest failed
for a different reason (401, missing space in the header; fixed).

Today one missed call means a missed digest, and one failed Brevo send is only logged.

## 3. User Story
As the owner, I want every digest to reach every person even when the site is asleep,
a call fails or Brevo refuses one mail, so that nobody is missed.

## 4. Scope
### In Scope
- `app/api/mailer/route.ts`: a catch-up mode (`?catchup=1`) that sends only the mails
  not already sent in the last 4 hours, and one retry for each mail Brevo refuses
  with 429 or a 5xx
- cron-job.org settings (no code): wake calls use HEAD (no reply body, so no size
  limit), a keep-warm call every 5 minutes in the two digest hours, and catch-up calls
  at 10:10, 10:20, 19:10 and 19:20
- Tests for the catch-up rules

### Out of Scope
- Paid Render plan
- Digest content and the weekly report (own spec)
- Reading Render's logs

## 5. Functional Requirements
FR-001: `/api/mailer` without `catchup` behaves as today (sends everything it builds).
FR-002: With `?catchup=1` the route asks Brevo (`GET /v3/smtp/emails`) for mails sent
in the last 4 hours. It skips a mail when the same address already received the same
kind (overdue or escalation) in that window, and sends the rest.
FR-003: If Brevo's list cannot be read, catch-up sends nothing and answers HTTP 502,
so cron-job.org's failure alert reaches the owner. It never sends blind (that would
double-send).
FR-004: The reply of catch-up includes `skipped` and `queued` counts and nothing else
about people.
FR-005: Each Brevo send that fails with 429 or a 5xx is tried once more after 2 seconds.
A second failure is logged without name or address, and the next catch-up covers it.
FR-006: cron-job.org: the two wake jobs use method HEAD. A job "PlanX keep warm"
(HEAD `/login`) runs every 5 minutes in hours 9, 10, 18 and 19 IST. Catch-up jobs
(GET `/api/mailer?catchup=1`, Authorization header as the digest jobs, failure alert on)
run at 10:10, 10:20, 19:10 and 19:20 IST.

## 6. Business Rules
BR-001: The kind of a mail is read from the subject prefix, using the same constants
the route uses to build the subject.
BR-002: Addresses are compared in lower case.
BR-003: The shared secret is never written in the repo, a log or chat.
BR-004: The keep-warm hours cost about 4 hours a day of Render's free hours (about 120
of 750 a month).

## 7. User Journey
At 10:00 the digest goes out. At 10:10 and 10:20 catch-up checks Brevo; if all mails
are there it sends nothing. If 10:00 failed, catch-up sends the whole digest at 10:10.

## 8. Edge Cases
- Owner sent a manual digest within 4 hours: catch-up skips those people (wanted)
- Brevo's list lags by a few seconds: the first catch-up is 10 minutes after the digest
- More than 500 mails in 4 hours: only the first 500 are read, so some may be sent twice;
  the digest is under 100 mails today
- Brevo's list is blocked (IP restriction): catch-up answers 502, no mail is sent

## 9. Data Requirements
No new data. Reads Brevo's transactional email list with the existing `BREVO_API_KEY`.

## 10. Acceptance Criteria
AC-001: Without `catchup`, every built mail is sent (unchanged).
AC-002: With `catchup`, a person already mailed the same kind in the last 4 hours is
skipped; a person mailed a different kind, or more than 4 hours ago, is sent.
AC-003: With `catchup`, an unreadable Brevo list sends nothing and answers 502.
AC-004: A 429 or 5xx from Brevo is retried once; a 4xx other than 429 is not.
AC-005: The wake jobs show "Successful" in cron-job.org history with HEAD.
AC-006 (live): one real catch-up run after a normal digest sends nothing and shows
`queued: 0`; Brevo's log shows no duplicates.
