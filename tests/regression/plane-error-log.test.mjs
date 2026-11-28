// Run: node --test tests/*/*.test.mjs   (Node 22.18+ / 23.6+ loads the .ts import directly)
import { test, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { PlaneClient } from "../../lib/plane-client.ts";

const KEY = "plane_api_" + "0123456789abcdef".repeat(2); // made up
const sha8 = v => createHash("sha256").update(v).digest("hex").slice(0, 8);
const realFetch = globalThis.fetch;
let lines;
beforeEach(() => { lines = []; mock.method(console, "error", (...a) => lines.push(a.join(" "))); });
afterEach(() => { globalThis.fetch = realFetch; mock.restoreAll(); });

const refuse = (body, headers = {}) => { globalThis.fetch = async () => new Response(body, { status: 403, headers }); };
const call = (key = KEY) => new PlaneClient(key, "http://plane.test").listProjects("ws");
const message = /^Plane API GET \/api\/v1\/workspaces\/ws\/projects\/ → 403$/;

test("an error logs the reply details and facts about the key, never the key", async () => {
  refuse('{"detail":"Given API token is not valid"}',
    { "content-type": "application/json", server: "cloudflare", via: "1.1 Caddy", "cf-ray": "abc123-SIN" });
  await assert.rejects(call(), { message });
  assert.equal(lines.length, 1);
  for (const part of ["403", "application/json", "cloudflare", "1.1 Caddy", "abc123-SIN", "Given API token is not valid",
    '"length":42', '"normalShape":true', `"sha256_8":"${sha8(KEY)}"`]) {
    assert.ok(lines[0].includes(part), part);
  }
  assert.ok(!lines[0].includes(KEY) && !lines[0].includes(KEY.slice(10)));
});

test("a reply that repeats the key is redacted", async () => {
  refuse(`bad key ${KEY} and again ${KEY}`);
  await assert.rejects(call(), { message });
  assert.ok(!lines[0].includes(KEY.slice(10)));
});

test("a badly pasted value is reported as such and still redacted", async () => {
  const pasted = ` "${KEY}" `;
  refuse(`token was ${pasted} or ${pasted.trim()} or ${KEY} or Bearer ${KEY}`);
  await assert.rejects(call(pasted), { message });
  assert.ok(lines[0].includes('"normalShape":false') && lines[0].includes(`"length":${pasted.length}`));
  assert.ok(!lines[0].includes(KEY.slice(10)));
});

test("a value that is not a Plane key is redacted too", async () => {
  const other = "some-other-secret-value-123456";
  refuse(`you sent ${other}`);
  await assert.rejects(call(other), { message });
  assert.ok(!lines[0].includes(other));
});

test("only the first 200 characters of the reply are logged, on one line", async () => {
  refuse("<html>\n" + "x".repeat(500) + "END-MARKER");
  await assert.rejects(call(), { message });
  assert.ok(!lines[0].includes("END-MARKER") && !lines[0].includes("x".repeat(201)) && !lines[0].includes("\n"));
});

test("a key cut off by the 200 character limit does not leak", async () => {
  refuse("y".repeat(185) + KEY);
  await assert.rejects(call(), { message });
  assert.ok(!lines[0].includes(KEY.slice(10, 15)));
});

test("an empty key and an unreadable reply still give the same error", async () => {
  globalThis.fetch = async () => ({ ok: false, status: 403, headers: new Headers(), text: async () => { throw new Error("no body"); } });
  await assert.rejects(call(""), { message });
  assert.ok(lines[0].includes('"length":0'));
});

test("successful requests log nothing", async () => {
  globalThis.fetch = async () => Response.json([]);
  await call();
  assert.deepEqual(lines, []);
});
