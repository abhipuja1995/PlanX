# Plan: Project allowlist

1. Pagination bug first (`specs/bugs/issue-250-limit/BUG.md`): failing test,
   then the fix in `lib/plane-client.ts`.
2. Failing unit test for `allowedProjects`, then the function.
3. Call it in both routes.
4. Verify: tests, type check, production build, then both routes against a fake
   Plane server in a scratch copy (sign-in middleware removed in that copy
   only). Mailer checks send nothing.
5. Review (TypeScript and security), then record results.
