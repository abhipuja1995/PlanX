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
const sent = (email, subject, minutesAgo, tag = "", event = "requests") => ({ email, subject, tag, event, at: NOW.getTime() - minutesAgo * 60_000 });
const ago = minutes => new Date(NOW.getTime() - minutes * 60_000).toISOString();
const reply = (status, body = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

test("kinds are read from the words after the emoji", () => {
  assert.equal(kindOf("🚨 Action Required: 3 Overdue Issues — 12 Dec 2026"), "overdue");
  assert.equal(kindOf("⚠️ Escalation: 2 Issues You Created — 12 Dec 2026"), "anomaly");
  assert.equal(kindOf("📊 Weekly report: 4 closed, 2 overdue — week of 7 Dec"), "weekly");
  assert.equal(kindOf("Client report: 5 clients, 1 overdue, 2 waiting on client — 11 Dec 2026"), "client");
  assert.equal(kindOf("Client alert: 3 clients need action (1 delayed, 1 quiet, 1 blocked) — 14 Dec 2026"), "clientdaily");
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
    return reply(200, { events: [{ email: "a@example.test", event: "requests", tag: "overdue", date: ago(10) }] });
  };
  const out = await plan([job("a@example.test", "overdue"), job("b@example.test", "overdue")], { catchup: true, cfg: CFG, now: NOW, deps: { fetch: fetchFn } });
  assert.deepEqual(out.send.map(j => j.to), ["b@example.test"]);
  assert.equal(out.skipped, 1);
  assert.equal(urls[0], "https://api.brevo.com/v3/smtp/statistics/events?days=2&sort=desc&limit=2500"); // no filter needed; /smtp/emails needs one
});

test("AC-002: the kind comes from the tag, so a mail with no subject still counts; the subject is the fallback", () => {
  const list = [sent("a@example.test", "", 10, "overdue"), sent("b@example.test", "🚨 Action Required: 1", 10)];
  const jobs = [job("a@example.test", "overdue"), job("b@example.test", "overdue"), job("c@example.test", "overdue")];
  assert.deepEqual(withoutDone(jobs, list, NOW).send.map(j => j.to), ["c@example.test"]);
});

test("AC-004: failed events do not count as sent", () => {
  const list = [sent("a@example.test", "", 10, "overdue", "blocked"), sent("b@example.test", "", 10, "overdue", "delivered")];
  const jobs = [job("a@example.test", "overdue"), job("b@example.test", "overdue")];
  assert.deepEqual(withoutDone(jobs, list, NOW).send.map(j => j.to), ["a@example.test"]);
});

test("AC-003: mails in the window that cannot be given a kind make catch-up refuse; an empty window sends everything", async () => {
  const run = events => plan([job("a@example.test", "overdue")], { catchup: true, cfg: CFG, now: NOW, deps: { fetch: async () => reply(200, { events }) } });
  await assert.rejects(run([{ email: "x@example.test", event: "requests", date: ago(10) }]), CatchupError); // no tag, no subject
  assert.deepEqual((await run([])).send.map(j => j.to), ["a@example.test"]);
  assert.deepEqual((await run([{ email: "x@example.test", event: "requests", date: ago(600) }])).send.map(j => j.to), ["a@example.test"]); // too old to matter
});

test("AC-005: the refusal says why, by status only", async () => {
  const why = await plan([job("a@example.test", "overdue")], { catchup: true, cfg: CFG, now: NOW, deps: { fetch: async () => reply(400) } }).catch(e => e.message);
  assert.equal(why, "Brevo 400");
});

test("AC-002: every mail is sent with its kind as a tag", async () => {
  let body;
  await sendOne(CFG, job("a@example.test", "weekly"), { fetch: async (_u, init) => { body = JSON.parse(init.body); return reply(201); } });
  assert.deepEqual(body.tags, ["weekly"]);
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
