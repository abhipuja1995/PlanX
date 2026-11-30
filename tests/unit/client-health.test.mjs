// Run: node --test tests/*/*.test.mjs   (module hooks need Node 22.15+ or 23.5+)
// specs/features/client-health. Every lender, person and number here is made up. Nothing leaves the machine.
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { generateKeyPairSync, createVerify } from "node:crypto";

const lib = name => new URL(`../../lib/${name}.ts`, import.meta.url).href;
const stub = code => ({ url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true });
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "next/server") return stub("export const NextResponse = { json: (body, init) => Response.json(body, init) };");
    if (specifier === "next-auth") return stub("export const getServerSession = async () => globalThis.__session;");
    if (specifier === "@/lib/auth") return stub("export const authOptions = {};");
    if (specifier.startsWith("@/lib/")) return { url: lib(specifier.slice("@/lib/".length)), shortCircuit: true };
    if (specifier === "./client-funnel" || specifier === "./dashboard-views") return { url: lib(specifier.slice(2)), shortCircuit: true };
    return next(specifier, context);
  },
});
const { healthOf, parseSheet, buildHealth, canSeeHealth, SheetError } = await import("../../lib/client-health.ts");
const { GET } = await import("../../app/api/client-health/route.ts");

test("AC-003: collection and resolution, exact boundaries against a 40 benchmark", () => {
  for (const stage of ["Bucket", "Settlement/NPA"]) {
    assert.deepEqual([41, 40, 39.99, 36, 35.99, 0].map(a => healthOf(stage, 40, a)), ["Green", "Green", "Amber", "Amber", "Red", "Red"]);
  }
});

test("AC-003: bounce is better when lower; blank actual is No data; a zero benchmark works", () => {
  assert.deepEqual([39, 40, 40.01, 44, 44.01].map(a => healthOf("Pre-due", 40, a)), ["Green", "Green", "Amber", "Amber", "Red"]);
  assert.equal(healthOf("Bucket", 40, null), "No data");
  assert.deepEqual([healthOf("Pre-due", 0, 0), healthOf("Pre-due", 0, 0.1), healthOf("Bucket", 0, 0)], ["Green", "Red", "Green"]);
  assert.equal(healthOf("Bucket", 70, 63), "Amber"); // 63 is exactly 10% below 70, despite floating point
});

const A = ["Client", "Product", "Stage", "Segment", "Allocated LANs", "Benchmark %", "Actual %", "As of"];
const C = ["Client", "Product", "Date", "Lender person", "Comment", "Our owner"];
const LIST = "Lender A=LA;Lender B;Lender C";
const sheet = (allocation, comments = []) => parseSheet({ allocation: [A, ...allocation], allocationRaw: [A, ...allocation], comments: [C, ...comments], commentsRaw: [C, ...comments] }, LIST);

test("AC-003/004: rows are read, names matched to the list, and only the latest row per line is kept", () => {
  const { lines, comments, skipped } = sheet([
    ["la", "Two-wheeler", "bucket", "B1", "10,000", "40%", "38", "2026-10-31"],
    ["Lender A", "Two-wheeler", "Bucket", "B1", "1,00,000", "40", "41.5%", "2026-11-30"],
    ["Lender A", "Two-wheeler", "Bucket", "B2", "500", "30", "", "2026-11-30"],
    ["Lender A", "two-wheeler", "Bucket", "b2", "600", "30", "20", "2026-11-30"], // same line and date: lower row wins
    ["Someone New", "Car", "Settlement / NPA", "", "7", "10", "12", "2026-11-01"],
    ["", "", "", "", "", "", "", ""],
  ], [["LA", "", "2026-11-02", "Pat", "Older note", "Sam"], ["Lender A", "Car", "2026-11-20", "Kim", "Newer note", ""]]);
  assert.deepEqual(skipped, []);
  const view = buildHealth(lines, comments);
  assert.deepEqual(view.map(c => [c.name, c.inList]), [["Lender A", true], ["Someone New", false]]);
  const a = view[0];
  assert.deepEqual(a.lines.map(l => [l.segment, l.lans, l.actual, l.health]), [["B1", 100000, 41.5, "Green"], ["b2", 600, 20, "Red"]]);
  assert.deepEqual([a.lans, a.counts, a.comments.map(x => x.text)], [100600, { Red: 1, Amber: 0, Green: 1, "No data": 0 }, ["Newer note", "Older note"]]);
});

test("AC-004: clients with more Red come first, then more Amber, then by name", () => {
  const row = (client, actual) => [client, "P", "Bucket", "", "1", "40", actual, "2026-11-30"];
  const { lines } = sheet([row("Lender C", "45"), row("Lender B", "37"), row("Zeta", "10"), row("Lender A", "45")]);
  assert.deepEqual(buildHealth(lines, [{ client: "Only Comments", inList: false, product: "", date: "2026-11-01", lender: "x", text: "y", owner: "" }]).map(c => c.name),
    ["Zeta", "Lender B", "Lender A", "Lender C", "Only Comments"]);
});

test("AC-005: unusable rows are skipped and reported by tab and row number; date cells may be sheet serial numbers", () => {
  const rows = [["Lender A", "P", "Collections", "", "1", "40", "1", "2026-11-30"], ["Lender A", "P", "Bucket", "", "1.5", "40", "1", "2026-11-30"],
    ["Lender A", "P", "Bucket", "", "1", "140", "1", "2026-11-30"], ["Lender A", "P", "Bucket", "", "1", "40", "abc", "2026-11-30"],
    ["Lender A", "P", "Bucket", "", "1", "40", "1", "30/11/2026"], ["", "P", "Bucket", "", "1", "40", "1", "2026-11-30"], ["Lender A", "", "Bucket", "", "1", "40", "1", "2026-11-30"],
    ["Lender A", "P", "Bucket", "", "1", "40", "1", "2026-02-30"]];
  const bad = sheet(rows, [["Lender A", "", "2026-11-02", "Pat", "", "Sam"]]);
  assert.equal(bad.lines.length, 0);
  assert.deepEqual(bad.skipped, [...rows.map((_, i) => ({ tab: "Allocation", row: i + 2 })), { tab: "Comments", row: 2 }]);
  const shown = ["Lender A", "P", "Bucket", "", "1", "40", "1", "30/11/2026"];
  const serial = parseSheet({ allocation: [A, shown], allocationRaw: [A, [...shown.slice(0, 7), 46356]], comments: [C], commentsRaw: [C] }, LIST);
  assert.deepEqual(serial.lines.map(l => l.asOf), ["2026-11-30"]);
});

// A cell as Google returns it: what the sheet displays, and the value it holds.
const typed = (allocation, raw) => parseSheet({ allocation: [A, ...allocation], allocationRaw: [A, ...raw], comments: [C], commentsRaw: [C] }, LIST);

test("FR-002: health uses the cell's real value, never the rounded text the sheet displays", () => {
  const row = (shownBench, shownActual) => ["Lender A", shownActual, "Bucket", "", "10K", shownBench, shownActual, "2026-11-30"];
  const held = (product, bench, actual) => ["Lender A", product, "Bucket", "", 10400, bench, actual, 46356];
  const { lines, skipped } = typed(
    [row("40%", "36%"), row("40%", "40%"), row("40", "36"), row("40%", "36%"), row("40%", "0%")],
    // percent-formatted, percent-formatted, plain number with no decimals, a literal "%" format, tiny percent
    [held("a", 0.4, 0.356), held("b", 0.4, 0.395), held("c", 40, 35.6), held("d", 40, 35.6), held("e", 0.4, 0.004)]);
  assert.deepEqual(skipped, []);
  assert.deepEqual(lines.map(l => [l.benchmark, l.actual, l.lans, healthOf(l.stage, l.benchmark, l.actual)]),
    [[40, 35.6, 10400, "Red"], [40, 39.5, 10400, "Amber"], [40, 35.6, 10400, "Red"], [40, 35.6, 10400, "Red"], [40, 0.4, 10400, "Red"]]);
});

test("FR-008: an implausible number in a date cell skips that row and nothing else", () => {
  const row = product => ["Lender A", product, "Bucket", "", "1", "40", "1", "x"];
  const raw = (product, date) => ["Lender A", product, "Bucket", "", 1, 40, 1, date];
  const { lines, skipped } = typed([row("year"), row("digits"), row("huge"), row("good")], [raw("year", 2026), raw("digits", 20261130), raw("huge", 1e12), raw("good", 46356)]);
  assert.deepEqual([lines.map(l => l.product), skipped.map(s => s.row)], [["good"], [2, 3, 4]]);
});

test("FR-006: of two comments on one day, the lower row is the latest", () => {
  const { comments } = sheet([], [["Lender A", "", "2026-11-30", "p", "first added", ""], ["Lender A", "", "2026-11-30", "p", "added later", ""]]);
  assert.deepEqual(buildHealth([], comments)[0].comments.map(c => c.text), ["added later", "first added"]);
});

test("AC-005: a missing column or empty tab is an error, never partial data", () => {
  assert.throws(() => parseSheet({ allocation: [A.slice(0, 7)], allocationRaw: [], comments: [C], commentsRaw: [] }, LIST), e => e instanceof SheetError && /Allocation.*As of/.test(e.message));
  assert.throws(() => parseSheet({ allocation: [A], allocationRaw: [A], comments: [], commentsRaw: [] }, LIST), SheetError);
});

test("AC-002: only the admin sign-in and listed addresses may see it; an empty list means admin only", () => {
  const env = { ADMIN_USERNAME: "boss", HEALTH_VIEWERS: " Lead@Company.test ,other@company.test;third@company.test" };
  for (const who of ["boss", "lead@company.test", "OTHER@company.test", "third@company.test"]) assert.equal(canSeeHealth(who, env), true, who);
  for (const who of ["nobody@company.test", "", undefined, null, "BOSS2"]) assert.equal(canSeeHealth(who, env), false, String(who));
  assert.equal(canSeeHealth("lead@company.test", { ADMIN_USERNAME: "boss" }), false);
  assert.equal(canSeeHealth("", { ADMIN_USERNAME: "", HEALTH_VIEWERS: " , " }), false);
});

// ── The endpoint, with a fake Google ──────────────────────────────────────
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const SETTINGS = { HEALTH_SHEET_ID: "sheet123", HEALTH_SA_EMAIL: "reader@project.test", HEALTH_SA_KEY: privateKey.replace(/\n/g, "\\n") };
Object.assign(process.env, { ADMIN_USERNAME: "boss", HEALTH_VIEWERS: "lead@company.test", PLANE_CLIENTS: LIST });

let calls = [], sheetStatus = 200;
const logged = [];
for (const level of ["log", "error", "warn"]) mock.method(console, level, (...a) => logged.push(a.map(String).join(" ")));
// One spreadsheets.get reply: each cell carries its displayed text and its held value, tabs in sheet order.
const tab = (title, ...rows) => ({ properties: { title }, data: [{ rowData: rows.map(r => ({ values: r.map(v => ({ formattedValue: v, effectiveValue: { stringValue: v } })) })) }] });
let reply = null; // overrides the sheet reply
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(url);
  calls.push(u.host + u.pathname);
  if (u.host === "oauth2.googleapis.com") {
    const [head, claims, signature] = new URLSearchParams(init.body).get("assertion").split(".");
    assert.ok(createVerify("RSA-SHA256").update(`${head}.${claims}`).verify(publicKey, signature, "base64url"), "bad signature");
    const c = JSON.parse(Buffer.from(claims, "base64url"));
    assert.deepEqual([c.iss, c.scope, c.aud], [SETTINGS.HEALTH_SA_EMAIL, "https://www.googleapis.com/auth/spreadsheets.readonly", "https://oauth2.googleapis.com/token"]);
    return Response.json({ access_token: "token-abc" });
  }
  assert.equal(u.host, "sheets.googleapis.com", `unexpected host ${u.host}`);
  assert.equal(init.headers.Authorization, "Bearer token-abc");
  if (sheetStatus !== 200) return new Response("secret detail from Google", { status: sheetStatus });
  assert.deepEqual(u.searchParams.getAll("ranges"), ["Allocation", "Comments"]);
  if (reply !== null) return new Response(reply, { headers: { "Content-Type": "application/json" } });
  return Response.json({ sheets: [tab("Comments", C), tab("Allocation", A, ["Lender A", "Hidden Product", "Bucket", "", "10", "40", "30", "2026-11-30"])] });
};
const call = (who, query = "") => { globalThis.__session = who ? { user: { email: who } } : null; return GET(new Request(`http://app.test/api/client-health${query}`)); };

test("AC-002: signed out is 401, not permitted is 403, and neither reads the sheet", async () => {
  Object.assign(process.env, SETTINGS);
  calls = [];
  assert.equal((await call(null)).status, 401);
  for (const query of ["", "?access=1", "?refresh=1"]) {
    const res = await call("nobody@company.test", query);
    assert.equal(res.status, 403);
    assert.ok(!JSON.stringify(await res.json()).includes("Lender"));
  }
  assert.equal((await call("lead@company.test", "?access=1")).status, 200);
  assert.deepEqual(calls, []);
});

test("AC-005: missing settings are named, and nothing is fetched", async () => {
  for (const name of Object.keys(SETTINGS)) delete process.env[name];
  calls = [];
  const res = await call("boss");
  assert.equal(res.status, 503);
  assert.deepEqual((await res.json()).missing, Object.keys(SETTINGS));
  assert.deepEqual(calls, []);
});

test("AC-004: a permitted user gets the data, uncacheable, read once until Refresh", async () => {
  Object.assign(process.env, SETTINGS);
  calls = [];
  const res = await call("boss", "?refresh=1");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  const body = await res.json();
  assert.deepEqual([body.clients.map(c => c.name), body.clientList, body.skipped], [["Lender A"], ["Lender A", "Lender B", "Lender C"], []]);
  assert.equal(calls.filter(c => c.startsWith("sheets.")).length, 1, "one read, so a row cannot be paired with another row");
  assert.deepEqual(body.clients[0].lines.map(l => [l.product, l.actual]), [["Hidden Product", 30]]);
  const reads = calls.length;
  await call("lead@company.test");
  assert.equal(calls.length, reads); // served from memory
  await call("lead@company.test", "?refresh=1");
  assert.ok(calls.length > reads);
});

test("AC-005/security: a failed read gives a plain message; logs carry no data, key or Google detail", async () => {
  sheetStatus = 403;
  const res = await call("boss", "?refresh=1");
  assert.equal(res.status, 502);
  const text = JSON.stringify(await res.json());
  assert.ok(!text.includes("secret detail") && !text.includes("Lender"), text);
  sheetStatus = 200;
  reply = 'Confidential Lender A 40% not json';
  assert.equal((await call("boss", "?refresh=1")).status, 502);
  reply = null;
  process.env.HEALTH_SA_KEY = "not a key FAKEKEYTEXT";
  assert.equal((await call("boss", "?refresh=1")).status, 502);
  const logs = logged.join("\n");
  for (const secret of ["Confidential", "Confidenti", "secret detail", "token-abc", "FAKEKEYTEXT", "PRIVATE KEY", "Hidden Product", "Lender A"]) assert.ok(!logs.includes(secret), secret);
  sheetStatus = 200;
});
