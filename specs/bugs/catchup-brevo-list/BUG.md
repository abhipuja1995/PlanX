# BUG REPORT

Status: Approved
<!-- Approved by the owner on 2026-12-12 ("approve bug"). -->

## 1. Summary
The 19:10 IST catch-up job (`/api/mailer?catchup=1`) answered `502 Bad Gateway`
on its first live run (2026-12-12). It sent nothing, as designed when Brevo's
list of recent mails cannot be read, but that means the catch-up safety net does
not work yet.

## 2. Steps to Reproduce
Run `GET /api/mailer?catchup=1` with the mailer secret. cron-job.org job 9063171
history shows `502 Bad Gateway`. The server log shows only "catch-up stopped",
without the reason.

## 3. Expected vs Actual
Actual: 502, nothing sent, cause not logged.
Expected:
- AC-001: The catch-up reads recently sent mails from a Brevo endpoint that needs
  no filter, and sends only the digests that are missing.
- AC-002: Each mail is sent with its kind as a Brevo tag (`overdue`, `anomaly`,
  `weekly`, `client`), so the kind is read from the tag and the subject is only
  a fallback (Brevo marks `subject` optional on that endpoint).
- AC-003: If Brevo returns mails from the window but none can be given a kind,
  the catch-up refuses and sends nothing (never sends blind).
- AC-004: Failed events (`blocked`, `invalid`, `error`) do not count as sent.
- AC-005: When the catch-up stops, the log says why (the Brevo status or reason
  word), never an address, name or key.

## 4. Environment
Render service `nirmaan-sg`, `lib/mail-kit.ts` `recentMails`. Live Brevo answer
not seen: the 502 reason was not logged.

## 5. Impact and Severity
Medium: the 10:00 and 19:00 digests still work. A missed digest would not be
recovered by the catch-up. No duplicates (it fails safe).

## 6. Root Cause
`recentMails` calls `GET /v3/smtp/emails` with only a date range. Brevo's docs
say that endpoint needs at least one of `email`, `templateId` or `messageId`.
Probable cause, not confirmed live. The error message was also dropped from the
log, so the real reason could not be read.

## 7. Fix
- Read `GET /v3/smtp/statistics/events?days=2&sort=desc&limit=2500` (no filter
  needed, items carry `email`, `date`, `event`, optional `tag` and `subject`).
- Send `tags: [kind]` with every mail.
- Refuse when mails exist but none can be classified (AC-003).
- Log the reason in the route (AC-005).

Known limit: mails sent before this change have no tag. Until they age out of the
4-hour window, the catch-up uses their subject, and refuses if Brevo gives none.

## 8. Regression Test
`tests/unit/mail-kit.test.mjs` and `tests/regression/reports-routes.test.mjs`:
the new endpoint address, tag in the send body, tag-based skip, refuse on
unclassifiable mails, failed events ignored. They fail before and pass after.

## 9. Verification
Tests, type check, then one manual catch-up run after deploy: expect 200,
`queued: 0` if the last digest went out.

## 10. Open Questions
None.
