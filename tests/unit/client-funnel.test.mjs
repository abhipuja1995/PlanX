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
const named = title => { const c = clientOf(title, LISTED); return c && [c.name, c.confirmed]; };

test("AC-002: the longest listed spelling that starts the title wins, as whole words", () => {
  assert.deepEqual(named("Acme Bank <> Rollout"), ["Acme Bank", true]);
  assert.deepEqual(named("acme MOM <> 01/01/2026"), ["Acme Bank", true]);
  assert.deepEqual(named("Acme Bank Cards Demo MOM"), ["Acme Bank Cards", true]);
  assert.deepEqual(named("Zed+ 100 Integration <> Other"), ["Zed+", true]);
  assert.deepEqual(named("Zed Plus<> Setup"), ["Zed+", true]);
  assert.deepEqual(named("Orbit Finance Infosec Checklist"), ["Orbit Finance", true]);
});

test("AC-002: unlisted titles use the text before <> or MOM, marked unconfirmed", () => {
  assert.deepEqual(named("Nova Credit <> Pilot"), ["Nova Credit", false]);
  assert.deepEqual(named("Kite MOM <> 02/02/2026"), ["Kite", false]);
  assert.deepEqual(named("Acmeville <> Pilot"), ["Acmeville", false]); // not the listed "Acme"
  // A separator or extra space before MOM must not make a second client.
  for (const title of ["Nova Credit - MOM <> 1/1", "Nova Credit: MOM", "Nova  Credit <> Pilot", "Nova Credit | <> x"]) assert.equal(clientOf(title, LISTED)?.name, "Nova Credit", title);
  for (const title of ["- MOM", "Weekly review", "<> Pilot", "MOM", "Momentum plan", ""]) assert.equal(clientOf(title, LISTED), null, title);
  assert.deepEqual(clientOf("Nova <> x", parseClients(undefined)), { name: "Nova", confirmed: false });
});

// specs/features/client-names (every name made up)
const NAMES = parseClients("Orbit Finance; Ant&Co=AntCo|Ant and Co; Kite; Kite Cards; Zork");
const found = (title, labels = []) => { const c = clientOf(title, NAMES, labels); return c && [c.name, c.confirmed]; };

test("client-names AC-001: a listed name is found anywhere in the title, longest first, then nearest the start", () => {
  assert.deepEqual(found("Network Architecture for Orbit Finance"), ["Orbit Finance", true]);
  assert.deepEqual(found("orbit finance tech call"), ["Orbit Finance", true]);
  assert.deepEqual(found("Review for Kite Cards"), ["Kite Cards", true]);
  assert.deepEqual(found("Kite and Orbit Finance call"), ["Orbit Finance", true]);
  assert.deepEqual(found("Zork then Kite"), ["Zork", true]); // same length: nearest the start
  assert.deepEqual(found("Kite then Zork"), ["Kite", true]);
  assert.deepEqual(found("Review of Ant&Co rollout"), ["Ant&Co", true]);
  assert.deepEqual(found("Demo for Ant and Co."), ["Ant&Co", true]);
  assert.deepEqual(found("Kite+ 100 Integration"), ["Kite", true]);
});

test("client-names AC-001: only whole words match, in the middle of a title too", () => {
  for (const title of ["Review Kiteville", "Review Akite", "Review 2Kite", "Kite2 plan"]) assert.equal(clientOf(title, NAMES), null, title);
  assert.deepEqual(clientOf("Review Kiteville <> Pilot", NAMES), { name: "Review Kiteville", confirmed: false });
});

test("client-names AC-001: odd text does not shift the whole-word check", () => {
  assert.deepEqual(found("\u0130stanbul Kite call"), ["Kite", true]); // lowercasing the dotted capital I adds a character
  assert.deepEqual(found("\u0130stanbul Kiteville"), null);
  assert.deepEqual(found("Call  with   Orbit    Finance"), ["Orbit Finance", true]);
  assert.deepEqual(clientOf("Review of Zed+ Pay", parseClients("Zed+")), { name: "Zed+", confirmed: true });
  assert.equal(clientOf("Review of Zedx", parseClients("Zed")), null);
});

test("client-names AC-001: a title with no listed name still falls back as before", () => {
  assert.equal(found("Commercial Proposal for Pre Due"), null);
  assert.deepEqual(found("Nova Credit <> Pilot"), ["Nova Credit", false]);
});

test("client-names AC-001: a Client label wins over the title and uses the listed name", () => {
  assert.deepEqual(found("Commercial Proposal for Pre Due", ["Client: orbit finance"]), ["Orbit Finance", true]);
  assert.deepEqual(found("Call Recording Dashboard", ["Bug", "Client: AntCo"]), ["Ant&Co", true]);
  assert.deepEqual(found("Kite demo", ["Client: Orbit Finance"]), ["Orbit Finance", true]);
  assert.deepEqual(found("Weekly review", ["Client: Nova  Credit "]), ["Nova Credit", true]);
  assert.deepEqual(found("Weekly review", ["client :Zork"]), ["Zork", true]);
  assert.deepEqual(found("Weekly review", ["Client: Zork", "Client: Kite"]), ["Zork", true]); // the first
});

test("client-names AC-001: other labels and an empty Client label are not client labels", () => {
  for (const label of ["Client Dropped", "Pending: Client", "Client:", "Client:   ", "Clients: Zork", "Stage: Demo"]) {
    assert.equal(found("Weekly review", [label]), null, label);
    assert.deepEqual(found("Kite demo", [label]), ["Kite", true], label);
  }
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
