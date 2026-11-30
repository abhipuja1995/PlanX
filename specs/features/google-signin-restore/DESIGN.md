# DESIGN

For `SPEC.md` in this folder.

- `lib/google-signin.ts` holds the server's accept or refuse decision as a plain
  function, so it can be tested without a framework. `credentials` passes;
  `google` passes only with `email_verified === true` and an address ending in
  `@credresolve.com`, and an `hd` claim of `credresolve.com`; any other provider
  is refused.
- `lib/auth.ts` adds the Google provider next to the password provider and uses
  that function as the `signIn` callback. Google is asked to show the account
  chooser (`prompt=select_account`), so a refused account can be changed, with
  the company domain as a hint (`hd`). The hint is not the check; the `hd` claim
  in Google's signed reply is.
- `app/login/page.tsx` shows the Google button, the domain note, a divider and
  the existing form. An error from Google gets its own message.
- No change to the session limit, middleware, routes or dependencies.
