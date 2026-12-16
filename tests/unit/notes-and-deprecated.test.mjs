// Run: node --test tests/*/*.test.mjs   (module hooks need Node 22.15+ or 23.5+)
// specs/features/meeting-notes-tab and specs/features/deprecated-list. Made-up data; no network, no email.
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const lib = name => new URL(`../../lib/${name}.ts`, import.meta.url).href;
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "next/server") return { url: "data:text/javascript,export const NextResponse = { json: (b, i) => Response.json(b, i) };", shortCircuit: true };
    if (specifier.startsWith("@/lib/")) return { url: lib(specifier.slice("@/lib/".length)), shortCircuit: true };
    return /^\.\/[\w-]+$/.test(specifier) ? next(specifier + ".ts", context) : next(specifier, context);
  },
});
const { isMeetingNote, isDeprecated, newestFirst, matchesSearch } = await import("../../lib/dashboard-views.ts");

test("a meeting note is in the Minutes of Meeting module, or says MOM or Minutes of Meeting in its title", () => {
  for (const [name, modules] of [["Weekly sync", ["minutes of meeting"]], ["Acme MOM <> 1/1/2026", []], ["mom - Acme", []], ["Minutes of Meeting with Acme", []], ["Acme (MOM)", []]]) {
    assert.equal(isMeetingNote({ name, modules }), true, name);
  }
  for (const [name, modules] of [["Momentum plan", []], ["MOMS report", []], ["Minutes taken", []], ["API work", ["Daily operations"]]]) {
    assert.equal(isMeetingNote({ name, modules }), false, name);
  }
});

test("deprecated is decided by the state name only, in its usual spellings", () => {
  for (const state_name of ["Depriciated", "Deprecated", "deprecated ", " Depricated", "Depreciated", "DEPRECATE"]) assert.equal(isDeprecated({ state_name }), true, state_name);
  for (const state_name of ["Cancelled", "Done", "Not deprecated", "Depends on client", "Depriciation review", "", "Deployed"]) assert.equal(isDeprecated({ state_name }), false, state_name);
});

test("lists sort newest first with missing dates last, and search matches the key or the title", () => {
  const items = [{ id: 1, updated_at: "2026-01-02" }, { id: 2, updated_at: null }, { id: 3, updated_at: "2026-03-01" }];
  assert.deepEqual(newestFirst(items, "updated_at").map(i => i.id), [3, 1, 2]);
  assert.deepEqual(items.map(i => i.id), [1, 2, 3]); // the given list is not reordered
  const ticket = { project_identifier: "ABC", sequence_id: 42, name: "Voice bot rollout" };
  for (const term of ["", "  ", "abc-42", "42", "VOICE BOT"]) assert.equal(matchesSearch(ticket, term), true, term);
  for (const term of ["abc-43", "billing"]) assert.equal(matchesSearch(ticket, term), false, term);
});

test("the daily email leaves meeting notes out of the incomplete-data digest only", async () => {
  Object.assign(process.env, { PLANE_BASE_URL: "http://plane.test", PLANE_WORKSPACE_SLUG: "ws", PLANE_API_KEY: "made-up", PLANE_PROJECT_IDENTIFIERS: "ABC", MAILER_SECRET: "s".repeat(40) });
  mock.method(console, "log", () => {});
  const issue = (id, name, extra = {}) => ({ id, sequence_id: id, name, state: "s1", assignees: [], created_by: "m1", start_date: null, target_date: null, ...extra });
  globalThis.fetch = async url => {
    const path = new URL(url).pathname;
    assert.ok(String(url).startsWith("http://plane.test/"), `unexpected host: ${url}`);
    if (path.endsWith("/members/")) return Response.json([{ id: "m1", email: "person@example.test", display_name: "P" }]);
    if (path.endsWith("/projects/")) return Response.json([{ id: "p1", identifier: "ABC", name: "A" }]);
    if (path.endsWith("/states/")) return Response.json([{ id: "s1", name: "Todo", group: "unstarted" }]);
    return Response.json([issue(1, "Acme MOM <> 1/1/2026"), issue(2, "Real work"), issue(3, "Overdue MOM follow-up", { target_date: "2020-01-01", assignees: ["m1"] })]);
  };
  const { GET } = await import("../../app/api/mailer/route.ts");
  const res = await GET(new Request("http://app.test/api/mailer?dry=1", { headers: { authorization: `Bearer ${"s".repeat(40)}` } }));
  const { preview } = await res.json();
  const keys = type => preview.filter(p => p.type === type).flatMap(p => p.issues.map(text => text.split(/[ :]/)[0]));
  assert.deepEqual(keys("anomaly"), ["ABC-2"]);
  assert.deepEqual(keys("overdue"), ["ABC-3"]); // an overdue item is still chased
});
