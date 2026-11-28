// Run: node --test tests/*/*.test.mjs   (Node 22.18+ / 23.6+ loads the .ts import directly)
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { PlaneClient } from "../../lib/plane-client.ts";

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

// Fake Plane: serves `pages[n]` for cursor "<per_page>:n:0" and records each call.
function fakePlane(pages, { cursorFor = (per, n) => `${per}:${n}:0`, failPage } = {}) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const q = new URL(url).searchParams;
    const per = q.get("per_page") ?? "1000";
    const n = Number((q.get("cursor") ?? `${per}:0:0`).split(":")[1]);
    calls.push({ url, init });
    if (calls.length > 20) throw new Error("runaway requests");
    if (n === failPage) return new Response("{}", { status: 429 });
    return Response.json({
      results: pages[n],
      next_cursor: cursorFor(per, n + 1),
      next_page_results: n + 1 < pages.length,
    });
  };
  return calls;
}
const client = () => new PlaneClient("fake-key", "http://plane.test");
const items = (from, count) => Array.from({ length: count }, (_, i) => ({ id: `i${from + i}` }));
// Same unpacking as arr() in both routes.
const rows = data => data?.results ?? data;

test("listIssues returns every page and keeps per_page", async () => {
  const calls = fakePlane([items(0, 250), items(250, 250), items(500, 100)]);
  const issues = rows(await client().listIssues("ws", "p1"));
  assert.equal(issues.length, 600);
  assert.equal(calls.filter(c => c.init.cache === "no-store").length, 3);
  assert.ok(calls.every(c => new URL(c.url).searchParams.get("per_page") === "250"));
});

test("lists without a page size follow pages too", async () => {
  for (const method of ["listProjects", "listStates", "listLabels", "listCycles", "listModules"]) {
    fakePlane([items(0, 2), items(2, 1)]);
    assert.equal(rows(await client()[method]("ws", "p1")).length, 3, method);
  }
  for (const method of ["listCycleIssues", "listModuleIssues"]) {
    fakePlane([items(0, 2), items(2, 1)]);
    assert.equal(rows(await client()[method]("ws", "p1", "c1")).length, 3, method);
  }
});

test("member lists follow pages too", async () => {
  for (const method of ["listProjectMembers", "listWorkspaceMembers"]) {
    fakePlane([items(0, 2), items(2, 1)]);
    assert.equal(rows(await client()[method]("ws", "p1")).length, 3, method);
  }
});

test("a response without pages is returned unchanged", async () => {
  globalThis.fetch = async () => Response.json([{ id: "m1" }]);
  assert.deepEqual(await client().listProjectMembers("ws", "p1"), [{ id: "m1" }]);
  assert.deepEqual(await client().listWorkspaceMembers("ws"), [{ id: "m1" }]);
});

test("an item repeated across pages is kept once", async () => {
  fakePlane([items(0, 3), items(2, 2)]);
  const issues = rows(await client().listIssues("ws", "p1"));
  assert.deepEqual(issues.map(i => i.id), ["i0", "i1", "i2", "i3"]);
});

test("a failing later page fails the whole call", async () => {
  fakePlane([items(0, 2), items(2, 2)], { failPage: 1 });
  await assert.rejects(client().listIssues("ws", "p1"), /429/);
});

test("a later page without results fails the whole call", async () => {
  globalThis.fetch = async url => Response.json(
    url.includes("cursor=") ? {} : { results: items(0, 2), next_cursor: "250:1:0", next_page_results: true });
  await assert.rejects(client().listIssues("ws", "p1"), /pagination/);
});

test("a repeated cursor fails instead of looping", async () => {
  fakePlane([items(0, 1), items(1, 1), items(2, 1)], { cursorFor: per => `${per}:1:0` });
  await assert.rejects(client().listIssues("ws", "p1"), /pagination/);
});

test("more pages without a cursor fails", async () => {
  fakePlane([items(0, 1), items(1, 1)], { cursorFor: () => null });
  await assert.rejects(client().listIssues("ws", "p1"), /pagination/);
});

test("noCache applies to every page", async () => {
  const calls = fakePlane([items(0, 1), items(1, 1)]);
  await client().listIssues("ws", "p1", "", { noCache: true });
  assert.deepEqual(calls.map(c => c.init.cache), ["no-store", "no-store"]);
});

test("noCache and extra params reach every list and page", async () => {
  const args = { listProjects: ["ws"], listWorkspaceMembers: ["ws"], listProjectMembers: ["ws", "p1"],
    listStates: ["ws", "p1"], listLabels: ["ws", "p1"], listCycles: ["ws", "p1"], listModules: ["ws", "p1"],
    listCycleIssues: ["ws", "p1", "c1"], listModuleIssues: ["ws", "p1", "m1"], listIssues: ["ws", "p1", "&x=1"] };
  for (const [method, list] of Object.entries(args)) {
    const calls = fakePlane([items(0, 1), items(1, 1)]);
    await client()[method](...list, { noCache: true });
    assert.deepEqual(calls.map(c => c.init.cache), ["no-store", "no-store"], method);
    if (method === "listIssues") assert.ok(calls.every(c => new URL(c.url).searchParams.get("x") === "1"));
  }
});

// Next caches each page URL on its own, so cached pages can be of different ages.
test("a multi-page list is never assembled from cached pages", async () => {
  globalThis.fetch = async (url, init) => {
    const live = init.cache === "no-store";
    const second = url.includes("cursor=");
    return Response.json(second
      ? { results: live ? items(2, 2) : items(2, 1), next_page_results: false }
      : { results: items(0, 2), next_cursor: "250:1:0", next_page_results: true });
  };
  assert.equal(rows(await client().listIssues("ws", "p1")).length, 4);
});

test("a single-page list still uses the cache", async () => {
  const calls = fakePlane([items(0, 2)]);
  await client().listIssues("ws", "p1");
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].init.next, { revalidate: 300 });
});

test("endless new cursors stop at a page limit", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    if (++calls > 500) throw new Error("runaway requests");
    return Response.json({ results: items(calls, 1), next_cursor: `250:${calls}:0`, next_page_results: true });
  };
  await assert.rejects(client().listIssues("ws", "p1"), /pagination/);
});
