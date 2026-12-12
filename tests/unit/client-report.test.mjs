// specs/features/client-report AC-001 to AC-004. Every client name here is made up.
// Run: node --test tests/*/*.test.mjs   (module hooks need Node 22.15+ or 23.5+)
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    return /^\.\/[\w-]+$/.test(specifier) ? next(specifier + ".ts", context) : next(specifier, context);
  },
});
const { clientReport } = await import("../../lib/client-report.ts");

const NOW = new Date();
const day = n => new Date(NOW.getTime() + n * 86_400_000).toISOString();
const ymd = n => day(n).slice(0, 10);
let n = 0;
const it = (client, extra = {}) => ({
  key: `S-${++n}`, name: `Task ${n}`, client, client_confirmed: !!client, labels: [], modules: [],
  state_group: "started", state_name: "Doing", priority: "none", assignees: ["u1"],
  due_date: null, updated_at: day(-1), created_at: day(-30 + n), completed_at: null, ...extra,
});
const done = (client, completedDaysAgo) => it(client, { state_group: "completed", state_name: "Done", completed_at: day(-completedDaysAgo) });

const issues = [
  // Acme: overdue (high priority) and waiting on the client
  it("Acme", { due_date: "2020-01-01", priority: "high" }),
  it("Acme", { labels: ["Pending: Client"], due_date: ymd(60) }),
  it("Acme", { modules: ["Minutes of Meeting"], due_date: "2020-01-01" }), // a note: never open or overdue
  // Beta: due in three days
  it("Beta", { due_date: ymd(3) }),
  // Cora: nothing urgent; one closed 2 days ago, one 20 days ago
  it("Cora"), done("Cora", 2), done("Cora", 20),
  // Dropped client
  it("Dropped Co", { labels: ["Client Dropped"], due_date: "2020-01-01" }),
];

test("AC-001: each client block shows what buildClientView gives, and closed counts only the last 7 days", () => {
  const r = clientReport(issues, NOW);
  const acme = r.clients.find(c => c.name === "Acme");
  assert.equal(acme.open, 2);                       // the note is not open work
  assert.deepEqual(acme.overdue.map(o => o.key), [issues[0].key]);
  assert.ok(acme.overdue[0].days > 1000);
  assert.equal(acme.waiting, 1);
  assert.equal(acme.urgentHigh, 1);
  assert.equal(acme.meetings, 1);
  assert.equal(r.clients.find(c => c.name === "Beta").dueSoon, 1);
  const cora = r.clients.find(c => c.name === "Cora");
  assert.equal(cora.closed7, 1);                    // the 20-day-old one is out
  assert.equal(cora.open, 1);
});

test("AC-002: clients are ordered overdue, due soon, waiting, then the rest", () => {
  const extra = [it("Zed", { labels: ["Pending: Client"] }), ...issues];
  assert.deepEqual(clientReport(extra, NOW).clients.map(c => c.name), ["Acme", "Beta", "Zed", "Cora"]);
});

test("AC-003: dropped clients are left out, and notes are not counted as work", () => {
  const r = clientReport(issues, NOW);
  assert.ok(!r.clients.some(c => c.name === "Dropped Co"));
  assert.deepEqual(r.totals, { clients: 3, overdue: 1, waiting: 1 });
});

test("AC-004: items with no client show as a count and the oldest ten, oldest first; done ones are left out", () => {
  const lone = Array.from({ length: 12 }, (_, i) => it(null, { name: `Lone ${i}`, created_at: day(-100 + i) }));
  const r = clientReport([...issues, ...lone, done(null, 1)], NOW);
  assert.equal(r.nameless.count, 12);
  assert.equal(r.nameless.oldest.length, 10);
  assert.deepEqual(r.nameless.oldest.map(o => o.name).slice(0, 3), ["Lone 0", "Lone 1", "Lone 2"]);
});

test("the funnels come from the same view: counts per service step, client names per sales stage", () => {
  const r = clientReport([it("Acme", { name: "Acme Demo setup" }), it("Beta", { name: "Beta Integration work" })], NOW);
  assert.deepEqual(r.salesFunnel.find(s => s.stage === "Demo").clients, ["Acme"]);
  assert.deepEqual(r.salesFunnel.find(s => s.stage === "Integration").clients, ["Beta"]);
  assert.deepEqual(r.serviceFunnel.map(s => s.step), ["Requested", "In progress", "Waiting on client", "Done"]);
});

test("no sales items: an empty report, not an error", () => {
  const r = clientReport([], NOW);
  assert.deepEqual(r.totals, { clients: 0, overdue: 0, waiting: 0 });
  assert.equal(r.nameless.count, 0);
});
