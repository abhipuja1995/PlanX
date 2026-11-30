// Run: node --test tests/*/*.test.mjs   (module hooks need Node 22.15+ or 23.5+)
// specs/bugs/plane-rate-limit. A fake Plane and a fake clock: nothing waits and nothing leaves the machine.
import { test, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const lib = name => new URL(`../../lib/${name}.ts`, import.meta.url).href;
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "next/server") return { url: "data:text/javascript,export const NextResponse = { json: (b, i) => Response.json(b, i) };", shortCircuit: true };
    if (specifier.startsWith("@/lib/")) return { url: lib(specifier.slice("@/lib/".length)), shortCircuit: true };
    if (specifier === "./dashboard-views") return { url: lib("dashboard-views"), shortCircuit: true };
    return next(specifier, context);
  },
});
Object.assign(process.env, { PLANE_BASE_URL: "http://plane.test", PLANE_WORKSPACE_SLUG: "ws", PLANE_API_KEY: "made-up-secret-key", PLANE_PROJECT_IDENTIFIERS: "ABC" });
const { PlaneClient, PlaneBusyError, planeTiming, resetPlaneState } = await import("../../lib/plane-client.ts");

let clock, slept, calls, logged, answer;
planeTiming.now = () => clock;
planeTiming.sleep = async ms => { slept.push(ms); clock += ms; };
const busy = headers => new Response("slow down", { status: 429, headers });
globalThis.fetch = async (url, init) => {
  assert.ok(String(url).startsWith("http://plane.test/"), `unexpected host: ${url}`);
  calls.push({ url: String(url), at: clock, live: init.cache === "no-store" });
  return answer(new URL(url).pathname, calls.length);
};
beforeEach(() => {
  mock.restoreAll();
  clock = 1_000_000; slept = []; calls = []; logged = [];
  answer = () => Response.json([]);
  delete process.env.PLANE_REQUESTS_PER_MINUTE;
  resetPlaneState();
  for (const level of ["log", "error", "warn"]) mock.method(console, level, (...a) => logged.push(a.map(String).join(" ")));
});
const client = () => new PlaneClient(process.env.PLANE_API_KEY, "http://plane.test");

test("AC-001: a refused request is retried after the wait Plane asks for", async () => {
  answer = (_, n) => (n < 3 ? busy({ "Retry-After": "7" }) : Response.json([{ id: 1 }]));
  assert.deepEqual(await client().listProjects("ws"), [{ id: 1 }]);
  assert.deepEqual([calls.length, calls[1].at - calls[0].at, calls[2].at - calls[1].at], [3, 7000, 7000]);
});

test("AC-001: without Retry-After the waits grow, and it gives up within 60 seconds", async () => {
  answer = () => busy();
  await assert.rejects(client().listProjects("ws"), PlaneBusyError);
  const gaps = calls.slice(1).map((c, i) => c.at - calls[i].at);
  assert.deepEqual(gaps, [2000, 4000, 8000, 16000, 30000]); // 60 seconds in all
  assert.ok(clock - calls[0].at <= 60_000, String(clock - calls[0].at));
});

test("AC-001: a wait longer than the limit fails at once, without waiting", async () => {
  answer = () => busy({ "Retry-After": "600" });
  await assert.rejects(client().listProjects("ws"), PlaneBusyError);
  assert.deepEqual([calls.length, slept.length], [1, 0]);
});

test("AC-002: no more requests per minute than the setting, shared by every client", async () => {
  process.env.PLANE_REQUESTS_PER_MINUTE = "3";
  for (let i = 0; i < 7; i++) await client().listStates("ws", `p${i}`, { noCache: true });
  const start = calls[0].at;
  assert.deepEqual(calls.map(c => c.at - start), [0, 0, 0, 60000, 60000, 60000, 120000]);
});

test("AC-002: the default is 50, and an unusable setting falls back to it", async () => {
  for (const setting of [undefined, "0", "-4", "lots"]) {
    resetPlaneState(); calls = []; slept = [];
    if (setting !== undefined) process.env.PLANE_REQUESTS_PER_MINUTE = setting;
    for (let i = 0; i < 51; i++) await client().listStates("ws", `p${i}`, { noCache: true });
    assert.equal(calls[50].at - calls[0].at, 60000, String(setting));
  }
});

test("AC-002: an answer Next.js has cached in the last 5 minutes uses no slot; Refresh does", async () => {
  process.env.PLANE_REQUESTS_PER_MINUTE = "1";
  await client().listStates("ws", "p1");
  await client().listStates("ws", "p1");
  assert.deepEqual(slept, []);
  await client().listStates("ws", "p1", { noCache: true });
  assert.equal(slept.length, 1);
});

test("a request that would wait too long for a slot fails as busy", async () => {
  process.env.PLANE_REQUESTS_PER_MINUTE = "1";
  planeTiming.sleep = async ms => { slept.push(ms); await new Promise(r => setImmediate(r)); clock += ms / 4; };
  const results = await Promise.allSettled([1, 2, 3, 4].map(i => client().listStates("ws", `p${i}`, { noCache: true })));
  planeTiming.sleep = async ms => { slept.push(ms); clock += ms; };
  assert.ok(results.some(r => r.status === "rejected" && r.reason instanceof PlaneBusyError));
});

test("AC-003: the same request made at the same time is sent once", async () => {
  answer = () => Response.json([{ id: "x" }]);
  const [a, b] = await Promise.all([client().listStates("ws", "p1"), client().listStates("ws", "p1")]);
  assert.deepEqual([calls.length, a, b], [1, [{ id: "x" }], [{ id: "x" }]]);
  await client().listStates("ws", "p1", { noCache: true });
  assert.equal(calls.length, 2); // Refresh asks Plane again
});

test("AC-006: the key never reaches the log", async () => {
  answer = () => new Response("refused for made-up-secret-key", { status: 429, headers: { "Retry-After": "600" } });
  await assert.rejects(client().listProjects("ws"), PlaneBusyError);
  assert.ok(logged.length > 0);
  assert.ok(!logged.join("\n").includes("made-up-secret-key"), logged.join("\n"));
});

test("AC-005/004: only an answer under 5 minutes old is reused; Next.js is never asked to cache", async () => {
  let n = 0;
  answer = () => Response.json([{ id: ++n }]);
  assert.deepEqual(await client().listStates("ws", "p1"), [{ id: 1 }]);
  clock += 4 * 60_000;
  assert.deepEqual(await client().listStates("ws", "p1"), [{ id: 1 }]);
  clock += 2 * 60_000; // now 6 minutes old: never served again, not even while being refreshed
  assert.deepEqual(await client().listStates("ws", "p1"), [{ id: 2 }]);
  assert.ok(calls.every(c => c.live), "every request that is sent goes to Plane itself");
});

test("AC-001: time spent waiting for a turn does not use up the retry time", async () => {
  process.env.PLANE_REQUESTS_PER_MINUTE = "1";
  await client().listStates("ws", "p0", { noCache: true });
  let refused = false;
  answer = () => (refused ? Response.json([]) : ((refused = true), busy({ "Retry-After": "2" })));
  assert.deepEqual(await client().listStates("ws", "p1", { noCache: true }), []);
});

test("AC-001: after giving up, other requests wait too instead of going straight to Plane", async () => {
  answer = (path, n) => (n === 1 ? busy({ "Retry-After": "61" }) : Response.json([]));
  await assert.rejects(client().listStates("ws", "p1"), PlaneBusyError);
  await client().listStates("ws", "p2");
  assert.equal(calls[1].at - calls[0].at, 60_000);
});

// ── The dashboard endpoint ────────────────────────────────────────────────
const { GET } = await import("../../app/api/issues/route.ts");
const plane = refuse => path => {
  if (refuse(path)) return busy({ "Retry-After": "600" });
  if (path.endsWith("/projects/")) return Response.json([{ id: "p1", identifier: "ABC", name: "A" }]);
  if (path.endsWith("/cycles/")) return Response.json([{ id: "c1", name: "Sprint" }]);
  if (path.endsWith("/cycle-issues/")) return Response.json([{ id: "i1" }]);
  if (path.endsWith("/issues/")) return Response.json([{ id: "i1", name: "Work", state: "s" }]);
  return Response.json([]);
};
const load = async query => { const res = await GET(new Request(`http://app.test/api/issues${query}`)); return { res, body: await res.json() }; };
const later = () => { clock += 11 * 60_000; resetPlaneState(); }; // past every cache and queue wait

test("AC-004: with no earlier data, a busy Plane gives a plain message and no tickets", async () => {
  answer = plane(() => true);
  const { res, body } = await load("");
  assert.equal(res.status, 503);
  assert.match(body.error, /Plane is busy.*minute/);
  assert.equal(body.issues, undefined);
});

test("AC-004: later refusals serve the last complete data, marked with its time", async () => {
  answer = plane(() => false);
  const good = await load("");
  assert.equal(good.body.stale, undefined);
  later();
  answer = plane(path => path.endsWith("/members/"));
  const { res, body } = await load("?refresh=1");
  assert.equal(res.status, 200);
  assert.deepEqual([body.stale, body.issues.map(i => i.id)], [true, ["i1"]]);
  assert.ok(!Number.isNaN(Date.parse(body.readAt)));
  assert.equal(res.headers.get("cache-control"), "no-store");
});

test("AC-004: a refused cycle lookup is not passed off as complete data", async () => {
  answer = plane(path => path.endsWith("/cycle-issues/"));
  const none = await load("?enrich=1");
  assert.equal(none.res.status, 503); // nothing complete to fall back on
  later();
  answer = plane(() => false);
  await load("?enrich=1");
  later();
  answer = plane(path => path.endsWith("/cycle-issues/"));
  const { body } = await load("?enrich=1&refresh=1");
  assert.equal(body.stale, true);
});

test("AC-004: a reply with any failed lookup never replaces the last complete one", async () => {
  later();
  answer = plane(() => false);
  await load("?enrich=1&refresh=1");
  later();
  const broken = plane(() => false);
  answer = path => (path.endsWith("/cycle-issues/") ? new Response("broken", { status: 500 }) : broken(path));
  assert.equal((await load("?enrich=1&refresh=1")).body.stale, undefined); // shown as today, but not kept
  later();
  answer = path => (path.endsWith("/members/") ? busy({ "Retry-After": "600" }) : broken(path));
  const { body } = await load("?enrich=1&refresh=1");
  assert.equal(body.stale, true);
  assert.deepEqual(body.issues.map(i => i.cycle), ["Sprint"]); // from the complete read, not the broken one
});
