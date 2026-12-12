// specs/features/mailer-never-missed. Every address here is made up.
// Run: node --test tests/*/*.test.mjs   (module hooks need Node 22.15+ or 23.5+)
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/lib/")) return next(new URL(`../../lib/${specifier.slice(6)}.ts`, import.meta.url).href, context);
    return /^\.\/[\w-]+$/.test(specifier) ? next(specifier + ".ts", context) : next(specifier, context);
  },
});
const { KIND, kindOf, parseRecipients, isAuthorized, sendOne, recentMails, withoutDone, plan, CatchupError } =
  await import("../../lib/mail-kit.ts");

const CFG = { brevoKey: "k", fromEmail: "from@example.test", fromName: "N", replyTo: "r@example.test" };
const NOW = new Date("2026-12-12T04:40:00Z"); // 10:10 IST
const job = (to, kind) => ({ to, subject: `x ${KIND[kind]}: 1`, html: "<p/>", label: kind, kind });
const sent = (email, subject, minutesAgo) => ({ email, subject, at: NOW.getTime() - minutesAgo * 60_000 });
const reply = (status, body = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

test("kinds are read from the words after the emoji", () => {
  assert.equal(kindOf("🚨 Action Required: 3 Overdue Issues — 12 Dec 2026"), "overdue");
  assert.equal(kindOf("⚠️ Escalation: 2 Issues You Created — 12 Dec 2026"), "anomaly");
  assert.equal(kindOf("📊 Weekly report: 4 closed, 2 overdue — week of 7 Dec"), "weekly");
  assert.equal(kindOf("Client report: 5 clients, 1 overdue, 2 waiting on client — 11 Dec 2026"), "client");
  assert.equal(kindOf("Welcome aboard"), null);
});

test("AC-002: catch-up skips an address already mailed the same kind in the window, not a different kind or an older mail", () => {
  const list = [
    sent("Ann@Example.test", "🚨 Action Required: 1", 10),   // same kind, in window, other letter case
    sent("bob@example.test", "⚠️ Escalation: 1", 10),        // different kind
    sent("cat@example.test", "🚨 Action Required: 1", 300),  // older than 4 hours
  ];
  const jobs = [job("ann@example.test", "overdue"), job("bob@example.test", "overdue"), job("cat@example.test", "overdue"), job("dan@example.test", "overdue")];
  const { send, skipped } = withoutDone(jobs, list, NOW);
  assert.deepEqual(send.map(j => j.to), ["bob@example.test", "cat@example.test", "dan@example.test"]);
  assert.equal(skipped, 1);
});

test("AC-001: a normal run sends everything and never asks Brevo for the list", async () => {
  let asked = false;
  const jobs = [job("a@example.test", "overdue"), job("b@example.test", "anomaly")];
  const out = await plan(jobs, { catchup: false, cfg: CFG, now: NOW, deps: { fetch: async () => { asked = true; return reply(200); } } });
  assert.deepEqual(out, { send: jobs, skipped: 0 });
  assert.equal(asked, false);
});

test("AC-002: a catch-up run asks Brevo for the last four hours and sends only the missing", async () => {
  const urls = [];
  const fetchFn = async url => {
    urls.push(String(url));
    return reply(200, { transactionalEmails: [{ email: "a@example.test", subject: "🚨 Action Required: 1", date: new Date(NOW.getTime() - 600_000).toISOString() }] });
  };
  const out = await plan([job("a@example.test", "overdue"), job("b@example.test", "overdue")], { catchup: true, cfg: CFG, now: NOW, deps: { fetch: fetchFn } });
  assert.deepEqual(out.send.map(j => j.to), ["b@example.test"]);
  assert.equal(out.skipped, 1);
  assert.match(urls[0], /startDate=2026-12-12&endDate=2026-12-12&sort=desc&limit=500/);
});

test("AC-003: if the list cannot be read, catch-up refuses and sends nothing", async () => {
  for (const fetchFn of [async () => reply(401), async () => reply(200, { nope: 1 }), async () => { throw new Error("offline"); }]) {
    await assert.rejects(plan([job("a@example.test", "overdue")], { catchup: true, cfg: CFG, now: NOW, deps: { fetch: fetchFn } }), CatchupError);
  }
});

test("AC-004: 429 and 5xx are tried once more after two seconds; other refusals are final", async () => {
  const run = async statuses => {
    const calls = []; const sleeps = [];
    const queue = [...statuses];
    const fetchFn = async () => { calls.push(1); return reply(queue.shift()); };
    const result = await sendOne(CFG, job("a@example.test", "overdue"), { fetch: fetchFn, sleep: async ms => { sleeps.push(ms); } }).then(() => "ok", e => e.message);
    return { result, calls: calls.length, sleeps };
  };
  assert.deepEqual(await run([201]), { result: "ok", calls: 1, sleeps: [] });
  assert.deepEqual(await run([429, 201]), { result: "ok", calls: 2, sleeps: [2000] });
  assert.deepEqual(await run([503, 201]), { result: "ok", calls: 2, sleeps: [2000] });
  assert.deepEqual(await run([503, 503]), { result: "Brevo 503", calls: 2, sleeps: [2000] });
  assert.deepEqual(await run([400]), { result: "Brevo 400", calls: 1, sleeps: [] });
  assert.deepEqual(await run([401]), { result: "Brevo 401", calls: 1, sleeps: [] });
});

test("the send call posts to Brevo's send address with the key in a header only", async () => {
  let seen;
  await sendOne(CFG, job("a@example.test", "overdue"), { fetch: async (url, init) => { seen = { url, init }; return reply(201); } });
  assert.equal(seen.url, "https://api.brevo.com/v3/smtp/email");
  assert.equal(seen.init.headers["api-key"], "k");
  assert.ok(!seen.init.body.includes('"k"'));
});

test("recipient lists drop bad and repeated entries and say how many were skipped", () => {
  assert.deepEqual(parseRecipients("A@x.test, b@x.test;a@x.test\n nope, c@@x.test ,"), { valid: ["a@x.test", "b@x.test"], skipped: 2 });
  assert.deepEqual(parseRecipients(undefined), { valid: [], skipped: 0 });
});

test("the secret needs a header, 32 characters and an exact match", () => {
  const secret = "s".repeat(40);
  assert.equal(isAuthorized(`Bearer ${secret}`, secret), true);
  assert.equal(isAuthorized(`Bearer${secret}`, secret), false); // the missing space that caused the 10 Dec 401
  assert.equal(isAuthorized(null, secret), false);
  assert.equal(isAuthorized("Bearer short", "short"), false);
  assert.equal(isAuthorized("Bearer ", ""), false);
});
