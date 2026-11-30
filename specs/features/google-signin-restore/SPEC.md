# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-11-30 ("Now push the Gmail based login and
make required additions along user id and password. Set up for SSO based
login"). The request covers pushing. SSO here means sign-in with the company's
Google accounts. -->

## 1. Feature Name
Restore Google sign-in, keep the admin password as a backup

## 2. Problem
Google sign-in is switched off. The owner wants company staff to sign in with
their Google accounts.

## 3. User Story
As a `@credresolve.com` user, I want to sign in with Google, so that I can use
the dashboard without a shared password.

## 4. Scope
### In Scope
- Restoring the Google sign-in provider and button
- Keeping the admin user ID and password sign-in as a backup

### Out of Scope
- Personal Gmail or other non-company addresses
- Creating or changing anything in Google Cloud or Render (owner steps)
- Roles or per-project access
- Changes to the email and insights routes

## 5. Functional Requirements
FR-001: The sign-in page shows "Sign in with Google" and, below it, the User ID
and Password form. It states that Google sign-in is for `@credresolve.com`.
FR-002: Google uses the `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` settings.
FR-003: After Google sign-in the dashboard shows the user's email address.
This replaces FR-002 and FR-003 of the password sign-in spec.

## 6. Business Rules
BR-001: A Google sign-in is accepted only when Google reports the email address
as verified, it ends with `@credresolve.com`, and Google reports the account as
managed by the `credresolve.com` organisation (the `hd` claim), all ignoring
case. (The `hd` rule was added and approved by the owner on 2026-11-30, after
review: "Company-managed only".)
BR-002: Anyone else is returned to the sign-in page with an access-denied
message. This check happens on the server.
BR-003: The admin password rules are unchanged.
BR-004: The 8-hour session limit applies to both ways of signing in.

## 7. User Journey
A user opens the site, chooses "Sign in with Google", picks a company account
and sees the dashboard.

## 8. Edge Cases
- Personal Gmail, or a look-alike such as `@credresolve.com.example.com`:
  refused
- Unverified or missing email: refused
- A Google account that uses a company address but is not managed by the
  company: refused
- Google settings missing or wrong: Google sign-in fails with a message; the
  password sign-in still works if configured
- Admin settings missing: password sign-in fails; Google still works

## 9. Data Requirements
Nothing stored. The session holds the email address (or admin user ID) and the
sign-in time.

## 10. API Requirements
Uses the existing `/api/auth` routes. No other change.

## 11. Acceptance Criteria
AC-001: A verified `@credresolve.com` Google profile is accepted; every case in
section 8 that says refused is refused.
AC-002: The sign-in page offers both ways in, usable by keyboard and at phone
width.
AC-003: The Google button leads to Google with this site's
`/api/auth/callback/google` return address.
AC-004: Password sign-in, the attempt limit, the 8-hour limit and signed-out
redirects still pass their checks.
AC-005: The Google acceptance rule has an automated test with no new
dependency. Type check and production build pass.
AC-006: After the owner's Google setup, a company account can sign in on the
live site and a personal account cannot (checked by the owner).

## 12. Non-Functional Requirements
- Security: leaving `ADMIN_PASSWORD` unset switches off the backup password
- Accessibility: AC-002
- Performance, reliability, scalability: no change

## 13. Dependencies
A Google OAuth web client whose authorised redirect address is
`https://nirmaan-sg.onrender.com/api/auth/callback/google`, and its ID and
secret in Render. (Changed 2026-11-30: the Singapore service replaced the
Oregon one, which could not reach Plane.)

## 14. Open Questions
None.

## 15. Definition of Done
Every acceptance criterion must be verified.
