# PLAN

1. Test the accept or refuse rule, see it fail, then implement it.
2. Wire the provider and the rule into `lib/auth.ts`.
3. Put the Google button and messages on the sign-in page.
4. Verify: tests, type check, lint, build, and a local run that follows the
   button as far as Google's address, with made-up settings.
5. Review (TypeScript and security), commit, push, check the live site.

Rollback: revert the commit; password sign-in does not depend on this change.
