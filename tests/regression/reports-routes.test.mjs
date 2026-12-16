// specs/features/mailer-never-missed, weekly-report and client-report. Loads the real routes with a fake Plane and a
// fake Brevo. Nothing leaves the machine and no email is sent. Every name and address here is made up.
// Run: node --test tests/*/*.test.mjs   (module hooks need Node 22.15+ or 23.5+)
import { test, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const lib = name => new URL(`../../lib/${name}.ts`, import.meta.url).href;
const NEXT_STUB = "data:text/javascript,export const NextResponse = { json: (body, init) => Response.json(body, init) };";
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "next/server") return { url: NEXT_STUB, shortCircuit: true };
    if (specifier.startsWith("@/lib/")) return { url: lib(specifier.slice("@/lib/".length)), shortCircuit: true };
    return /^\.\/[\w-]+$/.test(specifier) ? next(specifier + ".ts", context) : next(specifier, context);
  },
});

const SECRET = "s".repeat(40);
Object.assign(process.env, {
  PLANE_BASE_URL: "http://plane.test", PLANE_WORKSPACE_SLUG: "ws", PLANE_API_KEY: "made-up-key",
  PLANE_PROJECT_IDENTIFIERS: "CLIENTPROJ", BREVO_API_KEY: "made-up-brevo", SMTP_FROM_EMAIL: "from@example.test",
});
const mailer = await import("../../app/api/mailer/route.ts");
const weekly = await import("../../app/api/weekly/route.ts");
const clientReport = await import("../../app/api/client-report/route.ts");
const clientDaily = await import("../../app/api/client-daily/route.ts");
const { resetPlaneState } = await import("../../lib/plane-client.ts");

const MEMBERS = [{ id: "m1", email: "ann@example.test", display_name: "Ann Test" }, { id: "m2", email: "bob@example.test", display_name: "Bob Test" }];
const ISSUES = [
  { id: "i1", sequence_id: 1, name: "Demo setup", labels: ["l1"], state: "s1", priority: "high", assignees: ["m1"], created_by: "m1", created_at: "2026-12-01T05:00:00Z", target_date: "2020-01-01", start_date: "2020-01-01" },
  { id: "i2", sequence_id: 2, name: "Integration", labels: ["l2"], state: "s2", priority: "none", assignees: ["m2"], created_by: "m2", created_at: "2026-12-02T05:00:00Z", completed_at: new Date().toISOString(), target_date: "2030-01-01", start_date: "2020-01-01" },
];

const ORIGINAL = [...ISSUES];
let brevoPosts, brevoList, sentLog;
const req = (path, secret = SECRET) => new Request(`http://app.test${path}`, secret === null ? {} : { headers: { authorization: `Bearer ${secret}` } });
const waitFor = async (check, ms = 4000) => { const end = Date.now() + ms; while (!check() && Date.now() < end) await new Promise(r => setTimeout(r, 25)); };
const recent = (email, subject) => ({ email, subject, date: new Date(Date.now() - 10 * 60_000).toISOString() });

beforeEach(() => {
  mock.restoreAll();
  resetPlaneState();
  brevoPosts = []; brevoList = { status: 200, mails: [] }; sentLog = [];
  for (const level of ["log", "error", "warn"]) mock.method(console, level, (...a) => sentLog.push(a.map(String).join(" ")));
  Object.assign(process.env, { MAILER_SECRET: SECRET, WEEKLY_REPORT_TO: "", CLIENT_REPORT_TO: "" });
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u === "https://api.brevo.com/v3/smtp/email") { brevoPosts.push(JSON.parse(init.body)); return Response.json({ messageId: "1" }); }
    if (u.startsWith("https://api.brevo.com/v3/smtp/statistics/events?")) {
      return brevoList.status === 200 ? Response.json({ events: brevoList.mails }) : new Response("no", { status: brevoList.status });
    }
    assert.ok(u.startsWith("http://plane.test/"), `unexpected host: ${u}`);
    const path = new URL(u).pathname;
    if (path.endsWith("/members/")) return Response.json(MEMBERS);
    if (path.endsWith("/projects/")) return Response.json([{ id: "p1", identifier: "CLIENTPROJ", name: "Sales" }]);
    if (path.endsWith("/issues/")) return Response.json(ISSUES);
    if (path.endsWith("/states/")) return Response.json([{ id: "s1", name: "Doing", group: "started" }, { id: "s2", name: "Done", group: "completed" }]);
    if (path.endsWith("/labels/")) return Response.json([{ id: "l1", name: "Client: Acme" }, { id: "l2", name: "Client: Beta" }]); // specs/features/client-from-labels
    if (path.endsWith("/modules/")) return Response.json([]);
    throw new Error(`unexpected path: ${path}`);
  };
});

test("weekly and client report: no secret, a wrong secret or a missing space answers 401 and reads nothing", async () => {
  for (const route of [weekly, clientReport, clientDaily]) {
    for (const given of [null, "wrong".repeat(10)]) assert.equal((await route.GET(req("/x", given))).status, 401);
    const noSpace = await route.GET(new Request("http://app.test/x", { headers: { authorization: `Bearer${SECRET}` } }));
    assert.equal(noSpace.status, 401);
  }
  assert.equal(brevoPosts.length, 0);
});

test("weekly AC-005 and FR-012: a dry run sends nothing, shows counts only, and counts the extra and skipped addresses", async () => {
  process.env.WEEKLY_REPORT_TO = "boss@example.test, not-an-address, ann@example.test";
  const res = await weekly.GET(req("/api/weekly?dry=1"));
  const text = await res.text();
  assert.equal(res.status, 200);
  const body = JSON.parse(text);
  assert.equal(body.dryRun, true);
  assert.equal(body.extraRecipients, 2);
  assert.equal(body.extraSkipped, 1);
  assert.equal(body.recipients, 3); // Ann and Bob personally, Boss as team-only; Ann listed twice stays one mail
  for (const secretish of ["ann@example.test", "boss@example.test", "Ann Test", "Acme"]) assert.ok(!text.includes(secretish), secretish);
  assert.equal(brevoPosts.length, 0);
});

test("weekly: a real run sends one personal mail each and one team mail to a listed address", async () => {
  process.env.WEEKLY_REPORT_TO = "boss@example.test, ann@example.test";
  const res = await weekly.GET(req("/api/weekly"));
  assert.equal(res.status, 200);
  assert.equal((await res.json()).queued, 3);
  await waitFor(() => brevoPosts.length >= 3);
  const to = brevoPosts.map(p => p.to[0].email).sort();
  assert.deepEqual(to, ["ann@example.test", "bob@example.test", "boss@example.test"]);
  assert.ok(brevoPosts.every(p => p.subject.startsWith("📊 Weekly report:")));
  const ann = brevoPosts.find(p => p.to[0].email === "ann@example.test").htmlContent;
  const boss = brevoPosts.find(p => p.to[0].email === "boss@example.test").htmlContent;
  assert.match(ann, /Your overdue items/);          // personal part
  assert.doesNotMatch(boss, /Your overdue items/);  // the listed address gets the team part only
  assert.ok(!sentLog.join("\n").includes("@example.test"), "no address in the log");
});

test("catch-up AC-002 (weekly): someone already mailed in the last four hours is skipped", async () => {
  brevoList.mails = [recent("ann@example.test", "📊 Weekly report: 1 closed, 1 overdue — week of 7 Dec 2026")];
  const body = await (await weekly.GET(req("/api/weekly?catchup=1"))).json();
  assert.equal(body.queued, 1);
  assert.equal(body.skipped, 1);
  await waitFor(() => brevoPosts.length >= 1);
  assert.deepEqual(brevoPosts.map(p => p.to[0].email), ["bob@example.test"]);
});

test("catch-up AC-003: if Brevo's list cannot be read, every route answers 502 and sends nothing", async () => {
  brevoList.status = 401;
  for (const [route, path] of [[mailer, "/api/mailer?catchup=1"], [weekly, "/api/weekly?catchup=1"], [clientReport, "/api/client-report?catchup=1"], [clientDaily, "/api/client-daily?catchup=1"]]) {
    const res = await route.GET(req(path));
    assert.equal(res.status, 502, path);
  }
  await new Promise(r => setTimeout(r, 100));
  assert.equal(brevoPosts.length, 0);
  // AC-005 of specs/bugs/catchup-brevo-list: the log says why (status only), never an address.
  const stops = sentLog.filter(l => l.includes("catch-up stopped"));
  assert.equal(stops.length, 4);
  assert.ok(stops.every(l => l.includes("Brevo 401") && !l.includes("@")));
});

test("catch-up AC-001 and AC-002 (daily mailer): a normal run sends everything; a catch-up skips who already has the mail", async () => {
  const normal = await (await mailer.GET(req("/api/mailer"))).json();
  assert.equal(normal.queued, 1);          // Ann's overdue item; Bob's is done
  assert.equal(normal.skipped, 0);
  await waitFor(() => brevoPosts.length >= 1);
  assert.match(brevoPosts[0].subject, /^🚨 Action Required: 1 Overdue Issue/);

  brevoPosts.length = 0;
  brevoList.mails = [recent("Ann@Example.test", "🚨 Action Required: 1 Overdue Issue Assigned to You (1 High Priority) — 12 Dec 2026")];
  const again = await (await mailer.GET(req("/api/mailer?catchup=1"))).json();
  assert.equal(again.queued, 0);
  assert.equal(again.skipped, 1);
});

test("client report AC-005: a dry run shows counts only; the listed addresses are added once", async () => {
  process.env.CLIENT_REPORT_TO = "lead@example.test, bob@example.test";
  const res = await clientReport.GET(req("/api/client-report?dry=1"));
  const text = await res.text();
  const body = JSON.parse(text);
  assert.equal(res.status, 200);
  assert.equal(body.dryRun, true);
  assert.equal(body.recipients, 3);        // Ann, Bob, Lead
  assert.equal(body.extraRecipients, 2);
  assert.ok(body.clients >= 1);
  for (const secretish of ["ann@example.test", "lead@example.test", "Ann Test", "Acme"]) assert.ok(!text.includes(secretish), secretish);
  assert.equal(brevoPosts.length, 0);
});

test("client report: a real run sends one email with the client subject to everyone, and logs no address", async () => {
  process.env.CLIENT_REPORT_TO = "lead@example.test";
  const res = await clientReport.GET(req("/api/client-report"));
  assert.equal((await res.json()).queued, 3);
  await waitFor(() => brevoPosts.length >= 3);
  assert.ok(brevoPosts.every(p => /^Client report: \d+ clients?, \d+ overdue, \d+ waiting on client — /.test(p.subject)));
  assert.match(brevoPosts[0].htmlContent, /Sales funnel/);
  assert.ok(!sentLog.join("\n").includes("@example.test"), "no address in the log");
});

// specs/features/client-daily-alert
test("client alert AC-005: a dry run shows counts only; no secret answers 401", async () => {
  process.env.CLIENT_REPORT_TO = "lead@example.test";
  const body = await (await clientDaily.GET(req("/api/client-daily?dry=1"))).json();
  assert.equal(body.dryRun, true);
  assert.ok(body.clients >= 1 && body.delayed >= 1);
  assert.equal(body.recipients, 3);
  assert.ok(!JSON.stringify(body).includes("@"), "no address in the answer");
  assert.equal(brevoPosts.length, 0);
});

test("client alert: a real run sends one Client alert email to everyone, and logs no address", async () => {
  process.env.CLIENT_REPORT_TO = "lead@example.test";
  const res = await clientDaily.GET(req("/api/client-daily"));
  assert.equal((await res.json()).queued, 3);
  await waitFor(() => brevoPosts.length >= 3);
  assert.ok(brevoPosts.every(p => /^Client alert: \d+ clients? needs? action \(\d+ delayed, \d+ quiet, \d+ blocked\) — /.test(p.subject)));
  assert.ok(brevoPosts.every(p => p.tags.includes("clientdaily")));
  assert.ok(!sentLog.join("\n").includes("@example.test"), "no address in the log");
});

test("client alert AC-005: when no client is listed, no mail is queued", async () => {
  ISSUES.splice(0, ISSUES.length, ISSUES[1]); // only the finished item is left
  try {
    const body = await (await clientDaily.GET(req("/api/client-daily"))).json();
    assert.equal(body.queued, 0);
    assert.equal(body.clients, 0);
    assert.equal(brevoPosts.length, 0);
  } finally { ISSUES.splice(0, ISSUES.length, ...ORIGINAL); }
});

test("client alert AC-006: a catch-up skips an address with a client alert in the last 4 hours, not one with only the Friday report", async () => {
  brevoList.mails = [
    { ...recent("ann@example.test", "Client alert: 1 client need action — 14 Dec 2026"), tag: "clientdaily" },
    { ...recent("bob@example.test", "Client report: 2 clients, 1 overdue, 0 waiting on client — 12 Dec 2026"), tag: "client" },
  ];
  const body = await (await clientDaily.GET(req("/api/client-daily?catchup=1"))).json();
  assert.equal(body.skipped, 1);
  assert.equal(body.queued, 1);
});

// specs/features/client-missing-reminder (every name and address made up)
const untagged = (n, extra = {}) => ({ id: `u${n}`, sequence_id: 10 + n, name: `Untagged ${n}`, state: "s1", priority: "none", assignees: ["m2"], created_by: "m1", created_at: "2026-12-01T05:00:00Z", target_date: "2030-01-01", start_date: "2020-01-01", ...extra });
const withIssues = async (issues, run) => { ISSUES.splice(0, ISSUES.length, ...issues); try { return await run(); } finally { ISSUES.splice(0, ISSUES.length, ...ORIGINAL); } };
const anomalyPosts = () => brevoPosts.filter(p => p.tags.includes("anomaly"));

test("client missing AC-002: the creator and each assignee get the No Client reminder, once each, and a person who is both gets it once", async () => {
  await withIssues([untagged(1, { assignees: ["m1", "m2"] })], async () => {
    assert.equal((await mailer.GET(req("/api/mailer"))).status, 200);
    await waitFor(() => anomalyPosts().length >= 2);
  });
  const posts = anomalyPosts();
  assert.deepEqual(posts.map(p => p.to[0].email).sort(), ["ann@example.test", "bob@example.test"]);
  for (const p of posts) {
    assert.match(p.subject, /1 Issue You Created or Own Have Incomplete Data/);
    assert.match(p.htmlContent, /No Client/);
    assert.match(p.subject, /Fix Needed/);
  }
});

test("client missing AC-003: someone who is not a workspace member is skipped without stopping the others", async () => {
  await withIssues([untagged(2, { created_by: "ghost" })], async () => {
    assert.equal((await mailer.GET(req("/api/mailer"))).status, 200);
    await waitFor(() => anomalyPosts().length >= 1);
  });
  assert.deepEqual(anomalyPosts().map(p => p.to[0].email), ["bob@example.test"]);
});

test("client missing AC-006: the other anomalies still go to the creator only, and a tagged, finished or other-project ticket is not flagged", async () => {
  const noDue = untagged(3, { target_date: null });
  await withIssues([noDue, ORIGINAL[0], ORIGINAL[1]], async () => {
    const body = await (await mailer.GET(req("/api/mailer?dry=1"))).json();
    const anomalies = body.preview.filter(p => p.type === "anomaly").flatMap(p => p.issues).sort();
    assert.deepEqual(anomalies, ["CLIENTPROJ-13: No Client", "CLIENTPROJ-13: No Due Date, No Client"]);
    assert.equal(brevoPosts.length, 0);
  });
});

test("client missing: when the labels cannot be read, nothing is flagged and nobody is mailed", async () => {
  const before = globalThis.fetch;
  globalThis.fetch = async (url, init) => (new URL(String(url), "http://x").pathname.endsWith("/labels/") ? new Response("broken", { status: 500 }) : before(url, init));
  await withIssues([untagged(4)], async () => {
    const body = await (await mailer.GET(req("/api/mailer?dry=1"))).json();
    assert.deepEqual(body.preview.filter(p => p.type === "anomaly"), []);
  });
});
