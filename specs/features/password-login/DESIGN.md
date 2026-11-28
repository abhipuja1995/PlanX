# Design: Temporary admin password sign-in

- `lib/admin-login.ts` (Node only): compares SHA-256 digests with
  `timingSafeEqual`, requires a 16-character password, delays failures by 1
  second and counts them per address (`cf-connecting-ip`, else the first
  `x-forwarded-for` entry), in memory.
- `lib/auth.ts`: a next-auth Credentials provider calls it. Google is commented
  out; the company-domain rule applies only to Google; other providers are
  refused.
- Eight-hour limit: next-auth renews its JWT cookie on use, so `maxAge` alone
  would not cap a session. The sign-in time is stored in the token;
  `lib/session-age.ts` is checked by the `jwt` callback (throwing clears the
  cookie) and by `middleware.ts`.
- `app/login/page.tsx`: labelled form with `method="post"`; the Google button is
  commented out.
