// Run: node --test tests/*/*.test.mjs   (Node 22.18+ / 23.6+ loads the .ts import directly)
import { test } from "node:test";
import assert from "node:assert/strict";
import { createAdminSignIn } from "../../lib/admin-login.ts";
import { isSessionFresh, SESSION_MAX_SECONDS } from "../../lib/session-age.ts";

// Throwaway values that exist only in this test.
const ENV = { ADMIN_USERNAME: "test-admin", ADMIN_PASSWORD: "only-for-tests-0123456789" };
const GOOD = { username: ENV.ADMIN_USERNAME, password: ENV.ADMIN_PASSWORD };
const BAD = { username: ENV.ADMIN_USERNAME, password: "wrong-password-0000000000" };
const from = ip => ({ "cf-connecting-ip": ip });
function setup(env = ENV) {
  const clock = { t: 1_000_000 }, delays = [];
  const signIn = createAdminSignIn({ env: () => env, now: () => clock.t, delay: async ms => { delays.push(ms); } });
  return { signIn, clock, delays };
}

test("the right user ID and password sign in, holding the user ID only", async () => {
  const { signIn, delays } = setup();
  assert.deepEqual(await signIn(GOOD, from("1.1.1.1")), { id: "test-admin", name: "test-admin", email: "test-admin" });
  assert.deepEqual(delays, []);
});

test("wrong or empty values are refused after a 1 second delay", async () => {
  for (const given of [BAD, { ...GOOD, username: "someone" }, {}, { username: "", password: "" },
    { ...GOOD, password: GOOD.password + " " }, { ...GOOD, password: GOOD.password.toUpperCase() }]) {
    const { signIn, delays } = setup();
    assert.equal(await signIn(given, from("1.1.1.1")), null, JSON.stringify(Object.keys(given)));
    assert.deepEqual(delays, [1000]);
  }
});

test("values that are not text count as ordinary failures", async () => {
  const { signIn, delays } = setup();
  for (const given of [{ username: 1, password: GOOD.password }, { ...GOOD, password: 1 }, { username: {}, password: [] },
    { ...GOOD, password: [GOOD.password] }, { username: null, password: true }]) {
    assert.equal(await signIn(given, from("7.7.7.7")), null);
  }
  assert.deepEqual(delays, [1000, 1000, 1000, 1000, 1000]);
  assert.equal(await signIn(GOOD, from("7.7.7.7")), null, "those 5 failures blocked the address");
});

test("nobody can sign in when settings are missing or the password is short", async () => {
  const short = "x".repeat(15);
  for (const env of [{}, { ADMIN_USERNAME: "a" }, { ADMIN_PASSWORD: ENV.ADMIN_PASSWORD },
    { ADMIN_USERNAME: "  ", ADMIN_PASSWORD: ENV.ADMIN_PASSWORD }, { ADMIN_USERNAME: "a", ADMIN_PASSWORD: short }]) {
    const { signIn } = setup(env);
    const given = { username: (env.ADMIN_USERNAME ?? "").trim(), password: env.ADMIN_PASSWORD ?? "" };
    assert.equal(await signIn(given, from("1.1.1.1")), null);
  }
  const { signIn } = setup({ ADMIN_USERNAME: "a", ADMIN_PASSWORD: "x".repeat(16) });
  assert.ok(await signIn({ username: "a", password: "x".repeat(16) }, from("1.1.1.1")));
});

test("after 5 failures the address is refused for 15 minutes, even with the right password", async () => {
  const { signIn, clock } = setup();
  for (let i = 0; i < 5; i++) await signIn(BAD, from("2.2.2.2"));
  assert.equal(await signIn(GOOD, from("2.2.2.2")), null);
  assert.ok(await signIn(GOOD, from("3.3.3.3")), "other addresses are unaffected");
  clock.t += 15 * 60_000 - 1;
  assert.equal(await signIn(GOOD, from("2.2.2.2")), null);
  clock.t += 2;
  assert.ok(await signIn(GOOD, from("2.2.2.2")));
});

test("failures older than 15 minutes, or before a success, do not count", async () => {
  const { signIn, clock } = setup();
  for (let i = 0; i < 4; i++) await signIn(BAD, from("4.4.4.4"));
  clock.t += 15 * 60_000 + 1;
  await signIn(BAD, from("4.4.4.4"));
  assert.ok(await signIn(GOOD, from("4.4.4.4")));
  for (let i = 0; i < 4; i++) await signIn(BAD, from("4.4.4.4"));
  assert.ok(await signIn(GOOD, from("4.4.4.4")));
});

test("parallel guesses cannot slip past the limit", async () => {
  const { signIn } = setup();
  await Promise.all(Array.from({ length: 20 }, () => signIn(BAD, from("5.5.5.5"))));
  assert.equal(await signIn(GOOD, from("5.5.5.5")), null);
});

test("the address comes from the host's header, which a visitor cannot override", async () => {
  const { signIn } = setup();
  for (let i = 0; i < 5; i++) await signIn(BAD, { "cf-connecting-ip": "6.6.6.6", "x-forwarded-for": `9.9.9.${i}` });
  assert.equal(await signIn(GOOD, { "cf-connecting-ip": "6.6.6.6", "x-forwarded-for": "8.8.8.8" }), null);
});

test("a session ends 8 hours after sign-in", () => {
  const start = 5_000_000, max = SESSION_MAX_SECONDS * 1000;
  assert.equal(SESSION_MAX_SECONDS, 8 * 60 * 60);
  assert.equal(isSessionFresh(start, start + max - 1), true);
  assert.equal(isSessionFresh(start, start + max), false);
  for (const missing of [undefined, null, "123"]) assert.equal(isSessionFresh(missing, start), false);
});
