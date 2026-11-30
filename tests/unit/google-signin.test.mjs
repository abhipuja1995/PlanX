// Run: node --test tests/*/*.test.mjs   (Node 22.18+ / 23.6+ loads the .ts import directly)
import { test } from "node:test";
import assert from "node:assert/strict";
import { allowSignIn } from "../../lib/google-signin.ts";

const DENIED = "/login?error=unauthorized_domain";
const google = profile => allowSignIn({ account: { provider: "google" }, profile });
// `hd` is what Google adds for an account that an organisation manages.
const staff = extra => ({ email: "someone@credresolve.com", email_verified: true, hd: "credresolve.com", ...extra });

test("a verified, company-managed address is accepted, ignoring case", () => {
  assert.equal(google(staff()), true);
  assert.equal(google(staff({ email: "Someone@CredResolve.COM", hd: "CredResolve.com" })), true);
});

// Each case changes one thing about an accepted profile.
const REFUSED = {
  "personal Gmail": { email: "someone@gmail.com", email_verified: true },
  "a longer look-alike": staff({ email: "someone@credresolve.com.example.com" }),
  "a prefixed look-alike": staff({ email: "someone@evilcredresolve.com" }),
  "a subdomain": staff({ email: "someone@mail.credresolve.com" }),
  "the domain as the local part": staff({ email: "credresolve.com@example.com" }),
  "no name before the @": staff({ email: "@credresolve.com" }),
  "an unverified address": staff({ email_verified: false }),
  "no verification flag": staff({ email_verified: undefined }),
  "a verification flag sent as text": staff({ email_verified: "false" }),
  "no email": staff({ email: undefined }),
  "an email that is not text": staff({ email: ["someone@credresolve.com"] }),
  "an account the company does not manage": staff({ hd: undefined }),
  "an account another organisation manages": staff({ hd: "example.com" }),
  "a look-alike organisation": staff({ hd: "credresolve.com.example.com" }),
  "an organisation value that is not text": staff({ hd: ["credresolve.com"] }),
  "a company-managed account with an outside address": staff({ email: "someone@gmail.com" }),
  "no profile": undefined,
};
for (const [name, profile] of Object.entries(REFUSED)) {
  test(`Google sign-in with ${name} is refused`, () => assert.equal(google(profile), DENIED));
}

test("the password sign-in passes; its own check has already run", () => {
  assert.equal(allowSignIn({ account: { provider: "credentials" } }), true);
});

test("any other or missing provider is refused", () => {
  const profile = staff();
  assert.equal(allowSignIn({ account: { provider: "github" }, profile }), false);
  assert.equal(allowSignIn({ account: null, profile }), false);
});
