# Review: Google sign-in with password backup (2026-11-30)

Security and TypeScript reviewers. Neither found a way for a personal Gmail,
look-alike or unverified address to sign in.

| Finding | Outcome |
|---|---|
| An address and the verified flag do not show the company still manages the account | Fixed: the `hd` claim is required (BR-001, approved by the owner) |
| An earlier Google message could reappear during a password retry | Fixed |
| A failed request to start Google sign-in showed nothing | Fixed |
| No automated test covers how `lib/auth.ts` uses the rule | Open: the file cannot be loaded by the plain Node test runner; covered by review and AC-006 |

The Google app should also be set to "Internal" in Google Cloud, as a second
limit to company accounts. The two fixes after review were not reviewed again.
