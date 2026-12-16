// specs/features/client-crm AC-001, AC-002, AC-009 (phase 1, no AI). Every client name here is made up.
// Run: node --test tests/*/*.test.mjs   (module hooks need Node 22.15+ or 23.5+)
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    return /^\.\/[\w-]+$/.test(specifier) ? next(specifier + ".ts", context) : next(specifier, context);
  },
});
const { buildClientView } = await import("../../lib/client-funnel.ts");
const { clientAlert } = await import("../../lib/client-report.ts");
const { nextStep, journey, needsAttention, untaggedRisk } = await import("../../lib/client-crm.ts");

const NOW = new Date();
const day = n => new Date(NOW.getTime() + n * 86_400_000).toISOString();
let n = 0;
const it = (client, extra = {}) => ({
  key: `S-${++n}`, name: `Task ${n}`, client, client_confirmed: !!client, labels: [], modules: [],
  state_group: "started", state_name: "Doing", priority: "none", assignees: ["u1"],
  due_date: day(10).slice(0, 10), updated_at: day(-1), created_at: day(-30), completed_at: null, ...extra,
});
const one = (client, items) => buildClientView(items.map(i => ({ ...i, client }))).clients.find(c => c.name === client);
const step = items => nextStep(one("Acme", items), NOW);

test("AC-002: the next step is the first rule that applies, in the order of FR-006", () => {
  assert.equal(step([it("Acme", { labels: ["Pending: Client"], due_date: day(-2).slice(0, 10), assignees: [] })]), "Chase the client");
  assert.equal(step([it("Acme", { due_date: day(-2).slice(0, 10), assignees: [] })]), "Fix the overdue items");
  assert.equal(step([it("Acme", { assignees: [] })]), "Assign an owner");
  assert.equal(step([it("Acme", { due_date: null })]), "Set a due date");
  assert.equal(step([it("Acme", { labels: ["Blocker"] })]), "Clear the blocker");
  assert.equal(step([it("Acme", { labels: ["Stage: Demo"], state_group: "completed" })]), "Move to the next stage");
  assert.equal(step([it("Acme")]), "No action");
});

test("AC-002 edge cases: meeting notes only, a finished Live client and a finished servicing client need no action; a dropped stage is not offered", () => {
  const note = { modules: ["Minutes of Meeting"], state_group: "completed" };
  assert.equal(step([it("Acme", note)]), "No action");
  assert.equal(step([it("Acme", { labels: ["Stage: Live"], state_group: "completed" })]), "No action");
  assert.equal(step([it("Acme", { modules: ["Existing Clients Requirements"], state_group: "completed" })]), "No action");
  assert.equal(step([it("Acme", { state_group: "completed" })]), "No action"); // no stage at all
});

test("FR-002: the path marks the stage, shows the stages before it as done, and a servicing client sits past Live with its step counts", () => {
  const sales = journey(one("Acme", [it("Acme", { labels: ["Stage: Demo"] })]));
  assert.deepEqual(sales.steps.map(s => s.state), ["done", "here", "next", "next", "next", "next"]);
  assert.equal(sales.steps.at(-1).name, "Servicing");
  assert.equal(sales.servicing, null);

  const none = journey(one("Acme", [it("Acme")]));
  assert.ok(none.steps.every(s => s.state === "next"));

  const live = journey(one("Acme", [it("Acme", { labels: ["Stage: Live"] })]));
  assert.deepEqual(live.steps.map(s => s.state), ["done", "done", "done", "done", "here", "next"]);

  const svc = journey(one("Acme", [
    it("Acme", { modules: ["Existing Clients Requirements"] }),
    it("Acme", { modules: ["Existing Clients Requirements"], state_group: "completed" }),
    it("Acme", { modules: ["Existing Clients Requirements", "Minutes of Meeting"] }),
  ]));
  assert.deepEqual(svc.steps.map(s => s.state), ["done", "done", "done", "done", "done", "here"]);
  assert.deepEqual(svc.servicing, [
    { step: "Requested", count: 0 }, { step: "In progress", count: 1 }, { step: "Waiting on client", count: 0 }, { step: "Done", count: 1 },
  ]);
});

test("AC-009: Needs attention lists exactly the clients the daily alert lists, most reasons first, then days overdue, then days quiet", () => {
  const issues = [
    it("Acme", { due_date: day(-3).slice(0, 10), updated_at: day(-9) }),                 // delayed + quiet
    it("Beta", { due_date: day(-8).slice(0, 10) }),                                      // delayed, worse
    it("Cora", { updated_at: day(-7) }),                                                 // quiet only
    it("Dune", { labels: ["Blocker"], due_date: day(-1).slice(0, 10), updated_at: day(-6) }), // all three
    it("Echo"),                                                                          // healthy
    it("Fern", { labels: ["Client Dropped"], due_date: day(-9).slice(0, 10) }),          // dropped
  ];
  const view = buildClientView(issues);
  const rows = needsAttention(view.clients, NOW);
  assert.deepEqual(rows.map(r => r.name), ["Dune", "Acme", "Beta", "Cora"]);
  assert.deepEqual(rows.map(r => r.name).sort(), clientAlert(issues, NOW).clients.map(c => c.name).sort());
  assert.deepEqual(rows[0].reasons, ["blocked", "delayed", "quiet"]);
  assert.equal(rows[2].maxOverdue, 8);
  assert.equal(rows[0].next, "Fix the overdue items");
  assert.deepEqual(rows[0].owners, ["u1"]);
});

test("client-from-labels AC-007: untagged work is one `Others` risk row, only while something is open", () => {
  const view = buildClientView([it(null), it(null, { state_group: "completed" }), it(null, { due_date: day(-2).slice(0, 10) }), it("Acme")]);
  assert.equal(view.unmatched.name, "Others");
  assert.deepEqual(untaggedRisk(view.unmatched), { name: "Others", open: 2, overdue: 1 });
  assert.equal(untaggedRisk(buildClientView([it("Acme")]).unmatched), null);
  assert.equal(untaggedRisk(buildClientView([it(null, { state_group: "completed" })]).unmatched), null);
});
