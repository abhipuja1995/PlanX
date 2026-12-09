// Run: node --test tests/*/*.test.mjs   (Node 22.18+ / 23.6+ loads the .ts import directly)
import { test } from "node:test";
import assert from "node:assert/strict";
import { VIEWS, issuesInView, isBug, isFeature, isOpen, splitOverdue, filterChoices, projectsInView, applyFilters, isDeprecated } from "../../lib/dashboard-views.ts";

const issue = (project_identifier, extra = {}) => ({
  project_identifier, project_id: "id-" + project_identifier, project_name: "Name " + project_identifier,
  state_name: "Doing", priority: "none", assignees: [], created_by: "", cycle: null, modules: [], labels: [],
  ...extra,
});
const all = ["CLIENTPROJ", "QCRCAFIXES", "AGENTWORKS", "PLATFORMEN", "LEGAL", "JATAYU", "SAASWORKSP", "OTHER"].map(i => issue(i));
const ids = list => list.map(i => i.project_identifier);

test("offers the four choices with All first; SaaS is a Project filter choice, not a workspace", () => {
  assert.deepEqual(VIEWS.map(v => v.label), ["All", "Sales & Client Service", "Bugs", "Product & Development"]);
  assert.ok(ids(issuesInView(all, "all")).includes("SAASWORKSP"));
  assert.equal(VIEWS[0].key, "all");
});

test("each choice keeps only its projects; unmapped projects show in All only", () => {
  assert.deepEqual(ids(issuesInView(all, "all")), ids(all));
  assert.deepEqual(ids(issuesInView(all, "sales")), ["CLIENTPROJ"]);
  assert.deepEqual(ids(issuesInView(all, "bugs")), ["QCRCAFIXES"]);
  assert.deepEqual(ids(issuesInView(all, "product")), ["AGENTWORKS", "PLATFORMEN", "LEGAL", "JATAYU"]);
});

test("matches identifiers ignoring case", () => {
  assert.equal(issuesInView([issue("qcrcafixes")], "bugs").length, 1);
});

test("a choice with no loaded project is empty", () => {
  assert.deepEqual(issuesInView([issue("PLATFORMEN")], "sales"), []);
});

test("a bug is any Bot QC item, or any item labelled Bug", () => {
  assert.equal(isBug(issue("QCRCAFIXES")), true);
  assert.equal(isBug(issue("qcrcafixes")), true);
  assert.equal(isBug(issue("CLIENTPROJ", { labels: ["Bug"] })), true);
  assert.equal(isBug(issue("PLATFORMEN")), false);
});

test("a feature is a non-bug item in a Product & Development project", () => {
  assert.equal(isFeature(issue("AGENTWORKS")), true);
  assert.equal(isFeature(issue("platformen")), true);
  assert.equal(isFeature(issue("LEGAL")), true);
  assert.equal(isFeature(issue("jatayu")), true);
  assert.equal(isFeature(issue("LEGAL", { labels: ["Bug"] })), false);
  assert.equal(isBug(issue("JATAYU", { labels: ["Bug"] })), true);
  assert.equal(isFeature(issue("PLATFORMEN", { labels: ["Bug"] })), false);
  assert.equal(isFeature(issue("CLIENTPROJ")), false);
  assert.equal(isFeature(issue("QCRCAFIXES")), false);
});

const day = offset => { const d = new Date(); d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const item = (id, project, extra = {}) =>
  issue(project, { id, state_group: "started", due_date: null, cycle_end_date: null, ...extra });
const names = list => list.map(i => i.id);

test("open means not completed, not cancelled and not in a Done state", () => {
  assert.equal(isOpen(item("a", "PLATFORMEN")), true);
  assert.equal(isOpen(item("b", "PLATFORMEN", { state_group: "completed" })), false);
  assert.equal(isOpen(item("c", "PLATFORMEN", { state_group: "cancelled" })), false);
  assert.equal(isOpen(item("d", "PLATFORMEN", { state_name: "Done" })), false);
});

test("each overdue item is in exactly one section, most overdue first", () => {
  const split = splitOverdue([
    item("feat-1", "PLATFORMEN", { due_date: day(-1) }),
    item("feat-9", "AGENTWORKS", { due_date: day(-9) }),
    item("bug-label", "PLATFORMEN", { due_date: day(-2), labels: ["Bug"] }),
    item("bug-qc", "QCRCAFIXES", { due_date: day(-3) }),
    item("other", "CLIENTPROJ", { due_date: day(-4) }),
    item("legal-5", "LEGAL", { due_date: day(-5) }),
    item("jatayu-6", "JATAYU", { due_date: day(-6) }),
    item("jatayu-bug", "JATAYU", { due_date: day(-7), labels: ["Bug"] }),
    item("saas-8", "SAASWORKSP", { due_date: day(-8) }),
    item("saas-bug", "SAASWORKSP", { due_date: day(-10), labels: ["Bug"] }),
  ]);
  assert.deepEqual(names(split.features), ["feat-9", "jatayu-6", "legal-5", "feat-1"]);
  assert.deepEqual(names(split.bugs), ["saas-bug", "jatayu-bug", "bug-qc", "bug-label"]);
  assert.deepEqual(names(split.other), ["saas-8", "other"]); // SaaS late items are ordinary, not Delayed Features
});

test("due today, no due date, completed and cancelled are not overdue", () => {
  const split = splitOverdue([
    item("today", "PLATFORMEN", { due_date: day(0) }),
    item("none", "PLATFORMEN"),
    item("done", "PLATFORMEN", { due_date: day(-5), state_group: "completed" }),
    item("cancelled", "QCRCAFIXES", { due_date: day(-5), cycle_end_date: day(-5), state_group: "cancelled" }),
  ]);
  assert.deepEqual([split.bugs, split.features, split.other, split.backlog].map(l => l.length), [0, 0, 0, 0]);
});

test("cycle backlog is every open item from an ended cycle, oldest end first", () => {
  const split = splitOverdue([
    item("recent", "PLATFORMEN", { cycle_end_date: day(-1), due_date: day(5) }),
    item("old", "CLIENTPROJ", { cycle_end_date: day(-20) }),
    item("late-too", "QCRCAFIXES", { cycle_end_date: day(-3), due_date: day(-2) }),
    item("ends-today", "PLATFORMEN", { cycle_end_date: day(0) }),
    item("running", "PLATFORMEN", { cycle_end_date: day(4) }),
    item("closed", "PLATFORMEN", { cycle_end_date: day(-9), state_group: "completed" }),
  ]);
  assert.deepEqual(names(split.backlog), ["old", "late-too", "recent"]);
  assert.deepEqual(names(split.bugs), ["late-too"]); // may also be overdue
});

test("filter choices come only from the given issues, without blanks or repeats", () => {
  const choices = filterChoices([
    issue("PLATFORMEN", { assignees: ["Asha"], created_by: "Ravi", cycle: "C1", modules: ["M1"], priority: "low" }),
    issue("PLATFORMEN", { assignees: ["Asha"], created_by: "", priority: "urgent", state_name: "Done" }),
  ]);
  assert.deepEqual(choices, {
    projects: [{ id: "id-PLATFORMEN", name: "Name PLATFORMEN" }],
    members: ["Asha", "Ravi"],
    states: ["Doing", "Done"],
    priorities: ["urgent", "low"],
    cycles: ["C1"],
    modules: ["M1"],
  });
});

test("Project filter lists every project of the Workspace, even with no issues (project-filter-all-projects)", () => {
  const known = ["CLIENTPROJ", "AGENTWORKS", "SAASWORKSP"].map(i => ({ id: `id-${i}`, name: `Name ${i}`, identifier: i }));
  // AC-001: SaaS has no issues but is listed in All; AC-003: a project with issues is listed once
  const inAll = filterChoices([issue("AGENTWORKS")], projectsInView(known, "all")).projects;
  assert.deepEqual(inAll.map(p => p.id), ["id-CLIENTPROJ", "id-AGENTWORKS", "id-SAASWORKSP"]);
  // AC-002: in a Workspace, only that Workspace's projects
  assert.deepEqual(projectsInView(known, "product").map(p => p.id), ["id-AGENTWORKS"]);
  assert.deepEqual(projectsInView(known, "sales").map(p => p.id), ["id-CLIENTPROJ"]);
  // an old reply without projects falls back to the issues
  assert.deepEqual(filterChoices([issue("AGENTWORKS")]).projects, [{ id: "id-AGENTWORKS", name: "Name AGENTWORKS" }]);
  // matching ignores case
  assert.equal(projectsInView([{ id: "x", name: "X", identifier: "qcrcafixes" }], "bugs").length, 1);
});

const noFilters = { projects: [], createdBys: [], assignees: [], modules: [], cycles: [], priorities: [], states: [], dateFrom: "", dateTo: "" };

test("applyFilters: no filter keeps everything; each filter narrows (filters-all-tabs)", () => {
  const items = [
    issue("CLIENTPROJ", { assignees: ["Asha"], created_by: "Ravi", cycle: "C1", modules: ["M1"], priority: "low", state_name: "Todo", created_at: "2026-12-01T10:00:00Z" }),
    issue("AGENTWORKS", { assignees: ["Bo"], created_by: "Sam", cycle: null, modules: [], priority: "urgent", state_name: "Done", created_at: "2026-12-05T10:00:00Z" }),
  ];
  const names = list => list.map(i => i.project_identifier);
  assert.deepEqual(names(applyFilters(items, noFilters)), ["CLIENTPROJ", "AGENTWORKS"]);
  assert.deepEqual(names(applyFilters(items, { ...noFilters, projects: ["id-AGENTWORKS"] })), ["AGENTWORKS"]);
  assert.deepEqual(names(applyFilters(items, { ...noFilters, createdBys: ["Ravi"] })), ["CLIENTPROJ"]);
  assert.deepEqual(names(applyFilters(items, { ...noFilters, assignees: ["Bo"] })), ["AGENTWORKS"]);
  assert.deepEqual(names(applyFilters(items, { ...noFilters, modules: ["M1"] })), ["CLIENTPROJ"]);
  assert.deepEqual(names(applyFilters(items, { ...noFilters, cycles: ["C1"] })), ["CLIENTPROJ"]);
  assert.deepEqual(names(applyFilters(items, { ...noFilters, priorities: ["urgent"] })), ["AGENTWORKS"]);
  assert.deepEqual(names(applyFilters(items, { ...noFilters, states: ["Done"] })), ["AGENTWORKS"]);
  assert.deepEqual(names(applyFilters(items, { ...noFilters, dateFrom: "2026-12-03" })), ["AGENTWORKS"]);
  assert.deepEqual(names(applyFilters(items, { ...noFilters, dateTo: "2026-12-03" })), ["CLIENTPROJ"]);
  assert.deepEqual(names(applyFilters(items, { ...noFilters, projects: ["id-CLIENTPROJ"], states: ["Done"] })), []);
});

test("filtering before the Deprecated/MOM split keeps those tabs filtered and in place (BR-002)", () => {
  const items = [
    issue("CLIENTPROJ", { state_name: "Deprecated" }),
    issue("AGENTWORKS", { state_name: "Deprecated" }),
    issue("AGENTWORKS"),
  ];
  const filtered = applyFilters(items, { ...noFilters, projects: ["id-AGENTWORKS"] });
  assert.equal(filtered.filter(isDeprecated).length, 1);
  assert.equal(filtered.filter(i => !isDeprecated(i)).length, 1);
});

test("Platform Engineering replaced Builder in Product & Development", () => {
  assert.deepEqual(issuesInView([issue("BUILDER")], "product"), []);
  assert.equal(isFeature(issue("BUILDER")), false);
});
