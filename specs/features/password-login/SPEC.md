# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-11-28. -->

## 1. Feature Name
Temporary admin password sign-in

## 2. Problem
Google sign-in cannot be set up yet. The owner needs to get into the deployed
dashboard with a user ID and password for now.

## 3. User Story
As the PlanX owner, I want to sign in with an admin user ID and password, so
that I can use the dashboard while Google sign-in is switched off.

## 4. Scope
### In Scope
- One shared admin account with a user ID and password
- Switching Google sign-in off by commenting it out, so it can be restored

### Out of Scope
- More than one account, roles, password reset or a user database
- Setting up Google sign-in
- Access control for `/api/mailer` and `/api/insights` (unchanged)

## 5. Functional Requirements
FR-001: The user ID and password come only from the `ADMIN_USERNAME` and
`ADMIN_PASSWORD` environment settings. The owner creates and enters them.
FR-002: The sign-in page shows labelled User ID and Password fields that work
with password managers and the keyboard. The Google button and the
"@credresolve.com only" note are removed.
FR-003: Google sign-in code is commented out, with a note on restoring it.
FR-004: After sign-in the dashboard shows the user ID and Sign out works.

## 6. Business Rules
BR-001: No user ID or password is written in code, tests, specs or logs, and
neither is sent to the browser by the server. The repository is public. (The
signed-in session shows the user ID to the person who signed in.)
BR-002: If either setting is missing, or the password is shorter than 16
characters, nobody can sign in.
BR-003: A wrong user ID and a wrong password give the same message. The values
are compared in constant time.
BR-004: Each failed attempt is delayed by 1 second. After 5 failures from one
address within 15 minutes, that address is refused for 15 minutes.
BR-005: A sign-in lasts at most 8 hours.
BR-006: The existing `@credresolve.com` rule stays for Google, so it applies
again when Google is restored.

## 7. User Journey
The owner sets both settings and deploys, opens the site, enters the user ID and
password, and sees the dashboard.

## 8. Edge Cases
- Settings missing or password too short: BR-002; the message is the same
  generic sign-in failure
- Empty fields: sign-in is refused
- Restart or redeploy: the failed-attempt count resets (kept in memory)
- Password changed: sessions already signed in last until they expire; changing
  `NEXTAUTH_SECRET` signs everyone out at once
- Direct request to the dashboard or `/api/issues` without sign-in: redirected,
  as today

## 9. Data Requirements
Nothing is stored. The session holds the user ID only.

## 10. API Requirements
Uses the existing `/api/auth` routes. No other API change.

## 11. Acceptance Criteria
AC-001: The correct user ID and password open the dashboard; anything else shows
one generic message.
AC-002: With settings missing or a short password, sign-in always fails.
AC-003: A sixth attempt from the same address within 15 minutes is refused,
even with the right password.
AC-004: Without sign-in, the dashboard and `/api/issues` still redirect.
AC-005: No credential appears in the repository, the browser bundle or logs.
AC-006: The checking rules have an automated test with no new dependency. Type
check and production build pass.
AC-007: The form works with a keyboard and at phone width.

## 12. Non-Functional Requirements
- Security: weaker than Google sign-in. Anyone who has the password can sign in
  from anywhere, there is no per-person record, and the company-account
  restriction does not apply. Intended as temporary. The attempt limit relies on
  the address reported by the host and is a second line of defence; the main
  one is a long random password
- Accessibility: AC-007
- Performance, reliability, scalability: no change

## 13. Dependencies
`NEXTAUTH_SECRET` and `NEXTAUTH_URL` stay required. Dashboard data still needs
`PLANE_API_KEY`.

## 14. Open Questions
None. Approval pending.

## 15. Definition of Done
Every acceptance criterion must be verified.
