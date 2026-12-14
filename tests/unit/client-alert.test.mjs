// specs/features/client-daily-alert AC-001 to AC-004. Every client name here is made up.
// Run: node --test tests/*/*.test.mjs   (module hooks need Node 22.15+ or 23.5+)
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    return /^\.\/[\w-]+$/.test(specifier) ? next(specifier + ".ts", context) : next(specifier, context);
  },
});
const { clientAlert } = await import("../../lib/client-report.ts");

const NOW = new Date();
const day = n => new Date(NOW.getTime() + n * 86_400_000).toISOString();
let n = 0;
const it = (client, extra = {}) => ({
  key: `S-${++n}`, name: `Task ${n}`, client, client_confirmed: !!client, labels: [], modules: [],
  state_group: "started", state_name: "Doing", priority: "none", assignees: ["u1"],
  due_date: null, updated_at: day(-1), created_at: day(-30), completed_at: null, ...extra,
});
const names = issues => clientAlert(issues, NOW).clients.map(c => c.name);

test("AC-001: open work with its last update 6 days ago is quiet; 5 days ago is not", () => {
  const r = clientAlert([it("Acme", { updated_at: day(-6) }), it("Beta", { updated_at: day(-5) })], NOW);
  assert.deepEqual(r.clients.map(c => c.name), ["Acme"]);
  assert.equal(r.clients[0].quiet, 6);
  assert.equal(r.totals.quiet, 1);
});

test("AC-002: a client with an overdue open item is delayed, with the item and its days", () => {
  const r = clientAlert([it("Acme", { due_date: day(-3).slice(0, 10) })], NOW);
  assert.equal(r.clients[0].delayed.length, 1);
  assert.equal(r.clients[0].delayed[0].days, 3);
  assert.equal(r.totals.delayed, 1);
});

test("AC-003: a Blocker item or an item waiting on the client blocks a client that is not Live; a Live client is never blocked", () => {
  const r = clientAlert([
    it("Acme", { labels: ["Blocker"] }),
    it("Beta", { labels: ["Pending: Client"] }),
    it("Cora", { labels: ["Blocker", "Stage: Live"] }),
    it("Dune", { labels: ["Pending: Client", "Stage: Live"] }),
  ], NOW);
  assert.deepEqual(r.clients.map(c => c.name).sort(), ["Acme", "Beta"]);
  assert.equal(r.totals.blocked, 2);
  assert.equal(r.clients.find(c => c.name === "Acme").blocked.length, 1);
});

test("AC-003: a Blocked label (the one already in Plane) blocks like Blocker, in any letter case", () => {
  const r = clientAlert([it("Acme", { labels: ["Blocked"] }), it("Beta", { labels: ["blocker"] }), it("Cora", { labels: ["Blocked", "Stage: Live"] })], NOW);
  assert.deepEqual(r.clients.map(c => c.name).sort(), ["Acme", "Beta"]);
});

test("AC-003: a closed Blocker item no longer blocks", () => {
  assert.deepEqual(names([it("Acme", { labels: ["Blocker"], state_group: "completed", state_name: "Done", completed_at: day(-1) })]), []);
});

test("AC-004: dropped clients and meeting notes are not listed; a client with nothing open is not quiet", () => {
  const r = clientAlert([
    it("Gone Co", { labels: ["Client Dropped"], due_date: "2020-01-01" }),
    it("Notes Co", { modules: ["Minutes of Meeting"], due_date: "2020-01-01", updated_at: day(-40) }),
    it("Done Co", { state_group: "completed", state_name: "Done", completed_at: day(-40), updated_at: day(-40) }),
    it("Fine Co"),
  ], NOW);
  assert.deepEqual(r.clients, []);
  assert.deepEqual(r.totals, { clients: 0, delayed: 0, quiet: 0, blocked: 0 });
});

test("a client that is quiet, delayed and blocked is one row with all three reasons", () => {
  const r = clientAlert([
    it("Acme", { due_date: "2020-01-01", updated_at: day(-9) }),
    it("Acme", { labels: ["Blocker"], updated_at: day(-9) }),
  ], NOW);
  assert.equal(r.clients.length, 1);
  const [c] = r.clients;
  assert.ok(c.quiet >= 9 && c.delayed.length === 1 && c.blocked.length === 1);
  assert.deepEqual(r.totals, { clients: 1, delayed: 1, quiet: 1, blocked: 1 });
});

test("FR-002: blocked clients come first, then delayed, then quiet", () => {
  const r = clientAlert([
    it("Quiet Co", { updated_at: day(-30) }),
    it("Late Co", { due_date: "2020-01-01" }),
    it("Stuck Co", { labels: ["Blocker"] }),
  ], NOW);
  assert.deepEqual(r.clients.map(c => c.name), ["Stuck Co", "Late Co", "Quiet Co"]);
});

test("no items: an empty alert, not an error", () => {
  assert.deepEqual(clientAlert([], NOW).clients, []);
});
