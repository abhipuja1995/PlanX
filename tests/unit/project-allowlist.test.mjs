// Run: node --test tests/*/*.test.mjs   (Node 22.18+ / 23.6+ loads the .ts import directly)
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { allowedProjects } from "../../lib/project-allowlist.ts";

const projects = ["CLIENTPROJ", "QCRCAFIXES", "AGENTWORKS", "BUILDER", "SAASWORKSP", "LEGAL", "JATAYU"]
  .map(identifier => ({ id: identifier.toLowerCase(), identifier }));
const ids = list => list.map(p => p.identifier);
const FOUR = "CLIENTPROJ,QCRCAFIXES,AGENTWORKS,BUILDER";

test("keeps only listed projects", () => {
  assert.deepEqual(ids(allowedProjects(projects, FOUR)), FOUR.split(","));
});

test("ignores case, spaces, repeated and trailing commas", () => {
  assert.deepEqual(ids(allowedProjects(projects, " builder ,, Legal,builder, ")), ["BUILDER", "LEGAL"]);
});

test("normalises the project's own identifier too", () => {
  assert.deepEqual(ids(allowedProjects([{ identifier: " builder " }], "BUILDER")), [" builder "]);
});

test("a missing or empty list is an error, never everything", () => {
  for (const raw of [undefined, "", "  ", " , ,"]) {
    assert.throws(() => allowedProjects(projects, raw), /PLANE_PROJECT_IDENTIFIERS is not set/, String(raw));
  }
});

test("no listed project visible is an error", () => {
  assert.throws(() => allowedProjects(projects, "NOPE"), /visible/);
  assert.throws(() => allowedProjects([], FOUR), /visible/);
});

test("warns about a listed project the key cannot see", () => {
  const warn = mock.method(console, "warn", () => {});
  assert.deepEqual(ids(allowedProjects(projects, "BUILDER,GHOST")), ["BUILDER"]);
  assert.equal(warn.mock.calls.length, 1);
  assert.match(warn.mock.calls[0].arguments[0], /GHOST/);
  warn.mock.restore();
});

test("a project without an identifier is excluded", () => {
  assert.deepEqual(ids(allowedProjects([{ id: "x" }, ...projects], "BUILDER")), ["BUILDER"]);
});
