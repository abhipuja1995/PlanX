// Run: node --test tests/*/*.test.mjs   (module hooks need Node 22.15+ or 23.5+)
// specs/features/client-funnel. Every client name here is made up.
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    return specifier === "./dashboard-views" ? next("./dashboard-views.ts", context) : next(specifier, context);
  },
});
const { parseClients, clientOf, stageOf, buildClientView } = await import("../../lib/client-funnel.ts");

const LISTED = parseClients("Acme Bank=Acme; Acme Bank Cards ;Zed+=Zed Plus;;  Orbit Finance ");

// specs/bugs/plain-client-labels: the label is the client, unless the app reads it for something else
test("plain-client-labels: a plain label names the client, and a Client: label wins over it", () => {
  assert.equal(clientOf(["Zork Finance ltd"], LISTED), "Zork Finance ltd");
  assert.equal(clientOf(["Blocker", "acme"], LISTED), "Acme Bank");
  assert.equal(clientOf(["Bug", "Client: Kite"], LISTED), "Kite");
});

test("plain-client-labels: labels the app reads for something else are never the client", () => {
  for (const label of ["Blocker", " blocked ", "Client Dropped", "Pending: Client", "Stage: Demo", "Client:", "Client:   ", "   "]) assert.equal(clientOf([label], LISTED), null, label);
});

// specs/features/client-from-labels (every name made up)
test("client-from-labels AC-001: the Client label names the client, whatever the title says", () => {
  assert.equal(clientOf(["Client: Credit+"], LISTED), "Credit+");
  assert.equal(clientOf(["Bug", "client :Zork"], LISTED), "Zork");
  assert.equal(clientOf(["Client: Nova  Credit "], LISTED), "Nova Credit");
});

test("client-from-labels AC-002: no client label means no client, including titles that used to match", () => {
  assert.equal(clientOf([], LISTED), null);
  assert.equal(clientOf(["Stage: Demo", "Blocker"], LISTED), null);
});

test("client-from-labels AC-003: a label equal to a listed spelling uses the listed name", () => {
  assert.equal(clientOf(["Client: acme"], LISTED), "Acme Bank");
  assert.equal(clientOf(["Client: Zed Plus"], LISTED), "Zed+");
  assert.equal(clientOf(["Client: Orbit Finance"], LISTED), "Orbit Finance");
  assert.equal(clientOf(["Client: Kite"], LISTED), "Kite");
  assert.equal(clientOf(["Client: Kite"], parseClients(undefined)), "Kite");
});

test("client-from-labels AC-005: of several client labels the first wins", () => {
  assert.equal(clientOf(["Client: Zork", "Client: Kite"], LISTED), "Zork");
  assert.equal(clientOf(["Zork", "Kite"], LISTED), "Zork");
});

test("AC-003: stage comes from a Stage label, else from the title, first match wins", () => {
  const stage = (name, extra = {}) => stageOf({ name, labels: [], modules: [], ...extra });
  assert.deepEqual(stage("A <> Platform Training MOM"), { stage: "Live", suggested: true });
  assert.deepEqual(stage("A <> Bot Demo"), { stage: "Demo", suggested: true });
  assert.deepEqual(stage("A <> Vendor Code and Digital Onboarding"), { stage: "Documentation and compliance", suggested: true });
  assert.deepEqual(stage("A <> API Integration"), { stage: "Integration", suggested: true });
  assert.deepEqual(stage("A <> Settlement Use Case Bot"), { stage: "Integration", suggested: true });
  assert.deepEqual(stage("A MOM", { modules: ["Minutes of Meeting"] }), { stage: "Meeting", suggested: true });
  assert.equal(stage("A <> Rapid growth"), null); // "api" inside a word does not count
  assert.deepEqual(stage("A <> Bot Demo", { labels: ["stage: live"] }), { stage: "Live", suggested: false });
  assert.deepEqual(stage("A <> Bot Demo", { labels: ["Stage: Won"] }), { stage: "Demo", suggested: true });
  assert.deepEqual(stage("A <> x", { labels: ["Stage: Demo", "Stage: Integration"] }), { stage: "Integration", suggested: false }); // furthest wins
});

const day = offset => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
let n = 0;
const item = (client, name, extra = {}) => ({
  id: String(++n), name, client, client_confirmed: true, labels: [], modules: ["Pipeline Clients"], state_group: "started", state_name: "In Progress",
  priority: "none", assignees: [], due_date: null, updated_at: "2026-01-01T00:00:00Z", ...extra,
});
const MOM = { modules: ["Minutes of Meeting"], state_group: "unstarted", state_name: "Todo" };
const REQ = { modules: ["Existing Clients Requirements"] };
const ITEMS = [
  item("Calm", "Calm <> Bot Demo", { due_date: day(30), assignees: ["p"] }),
  item("Calm", "Calm MOM", { ...MOM, due_date: day(-9), updated_at: "2026-03-03T00:00:00Z" }),
  item("Late", "Late <> Documentation", { due_date: day(-3), priority: "urgent" }),
  item("Late", "Late <> API Integration", { state_group: "cancelled", state_name: "Cancelled" }),
  item("Soon", "Soon <> Bot Demo", { due_date: day(0), priority: "high" }),
  item("Soon", "Soon <> Docs", { due_date: day(8) }),
  item("Served", "Served <> API", { ...REQ, labels: ["Pending: Client"] }),
  item("Served", "Served <> Setup", { ...REQ, state_group: "backlog", state_name: "Backlog" }),
  item("Served", "Served <> Done work", { ...REQ, state_group: "completed", state_name: "Done", labels: ["Pending: Client"], due_date: day(-5) }),
  item("Served", "Served MOM", MOM),
  item("Quiet", "Quiet <> Something"),
  item("Gone", "Gone Demo MOM", { ...MOM, labels: ["Client Dropped"], state_group: "cancelled", state_name: "Cancelled" }),
  item(null, "Weekly review", { due_date: day(-1) }),
];
const view = buildClientView(ITEMS);
const get = name => view.clients.find(c => c.name === name);

test("AC-004: clients are ordered overdue, due soon, waiting, then by name; dropped and unmatched are separate", () => {
  assert.deepEqual(view.clients.map(c => c.name), ["Late", "Soon", "Served", "Calm", "Quiet"]);
  assert.deepEqual(view.dropped.map(c => c.name), ["Gone"]);
  assert.equal(view.unmatched.items.length, 1);
});

test("AC-004: summary figures; meeting notes are not open or overdue work", () => {
  const calm = get("Calm");
  assert.deepEqual([calm.open.length, calm.overdue.length, calm.meetings, calm.noOwner.length, calm.noDue.length, calm.lastUpdate], [1, 0, 1, 0, 0, "2026-03-03T00:00:00Z"]);
  const late = get("Late");
  assert.deepEqual([late.open.length, late.overdue.map(o => o.days), late.urgentHigh.length, late.noOwner.length], [1, [3], 1, 1]);
  const soon = get("Soon");
  assert.deepEqual([soon.dueSoon.map(i => i.name), soon.overdue.length], [["Soon <> Bot Demo"], 0]); // today counts, 8 days does not
  const served = get("Served");
  assert.deepEqual([served.servicing, served.waiting.length, served.open.length, served.overdue.length, served.meetings], [true, 1, 2, 0, 1]);
});

test("AC-003: the sales funnel counts each sales client once, at its furthest stage", () => {
  assert.deepEqual(view.salesFunnel.map(s => [s.stage, s.clients]), [
    ["Meeting", []], ["Demo", ["Soon", "Calm"]], ["Documentation and compliance", ["Late"]],
    ["Integration", []], ["Live", []], ["No stage", ["Quiet"]],
  ]);
  assert.equal(get("Calm").stage, "Demo"); // further than its meeting note
  assert.equal(get("Late").stage, "Documentation and compliance"); // the cancelled integration item does not count
  assert.equal(get("Calm").suggested, true);
});

test("AC-003: the servicing funnel counts requirement items of servicing clients", () => {
  assert.deepEqual(view.serviceFunnel.map(s => [s.step, s.items.map(i => i.name)]), [
    ["Requested", ["Served <> Setup"]], ["In progress", []], ["Waiting on client", ["Served <> API"]], ["Done", ["Served <> Done work"]],
  ]);
});

test("no items gives empty funnels and no clients", () => {
  const empty = buildClientView([]);
  assert.deepEqual([empty.clients, empty.dropped, empty.unmatched], [[], [], null]);
  assert.ok(empty.salesFunnel.every(s => s.clients.length === 0) && empty.serviceFunnel.every(s => s.items.length === 0));
});
