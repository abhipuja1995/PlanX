// Run: node --test tests/*/*.test.mjs   (module hooks need Node 22.15+ or 23.5+)
// Loads the real issues route with a fake Plane. Every name here is made up.
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const lib = name => new URL(`../../lib/${name}.ts`, import.meta.url).href;
const NEXT_STUB = "data:text/javascript,export const NextResponse = { json: (body, init) => Response.json(body, init) };";
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "next/server") return { url: NEXT_STUB, shortCircuit: true };
    if (specifier.startsWith("@/lib/")) return { url: lib(specifier.slice("@/lib/".length)), shortCircuit: true };
    if (specifier === "./dashboard-views") return { url: lib("dashboard-views"), shortCircuit: true };
    return next(specifier, context);
  },
});
Object.assign(process.env, {
  PLANE_BASE_URL: "http://plane.test", PLANE_WORKSPACE_SLUG: "ws", PLANE_API_KEY: "made-up-key",
  PLANE_PROJECT_IDENTIFIERS: "CLIENTPROJ,OTHER", PLANE_CLIENTS: "Acme Bank=Acme",
});
const { GET } = await import("../../app/api/issues/route.ts");

let failing = null; // the project whose module lookup fails
globalThis.fetch = async url => {
  const path = new URL(url).pathname;
  assert.ok(String(url).startsWith("http://plane.test/"), `unexpected host: ${url}`);
  const project = path.match(/projects\/(\w+)\//)?.[1];
  if (path.endsWith("/module-issues/")) return project === failing ? new Response("broken", { status: 500 }) : Response.json([{ id: `${project}-1` }]);
  if (path.endsWith("/projects/")) return Response.json([{ id: "sales", identifier: "CLIENTPROJ", name: "S" }, { id: "other", identifier: "OTHER", name: "O" }]);
  if (path.endsWith("/modules/")) return Response.json([{ id: "m1", name: "Minutes of Meeting" }]);
  if (path.endsWith("/labels/")) return Response.json([{ id: "l1", name: "Client: Zed" }, { id: "l2", name: "Client: acme" }]);
  if (path.endsWith("/issues/")) {
    const first = { id: `${project}-1`, name: "Acme <> Pilot", state: "s" }; // the title names a client; only labels count
    return Response.json(project === "sales" ? [{ ...first, labels: ["l2"] }, { id: "sales-2", name: "Untitled work", state: "s", labels: ["l1"] }, { id: "sales-3", name: "Acme <> No label", state: "s" }] : [{ ...first, labels: ["l1"] }]);
  }
  return Response.json([]);
};
mock.method(console, "log", () => {});
mock.method(console, "warn", () => {});
mock.method(console, "error", () => {});

const load = async query => (await GET(new Request(`http://app.test/api/issues${query}`))).json();

test("client names come from Client labels, in Sales project items only", async () => {
  const { issues } = await load("");
  assert.deepEqual(issues.map(i => [i.project_identifier, i.client]), [["CLIENTPROJ", "Acme Bank"], ["CLIENTPROJ", "Zed"], ["CLIENTPROJ", null], ["OTHER", null]]);
});

test("a failed Sales module lookup is reported, not silently treated as no module", async () => {
  failing = "sales";
  assert.equal((await load("?enrich=1")).clientDataIncomplete, true);
});

test("a failure elsewhere, or no failure, leaves client data complete", async () => {
  failing = "other";
  assert.equal((await load("?enrich=1")).clientDataIncomplete, false);
  failing = null;
  const data = await load("?enrich=1");
  assert.equal(data.clientDataIncomplete, false);
  assert.deepEqual(data.issues[0].modules, ["Minutes of Meeting"]);
});

