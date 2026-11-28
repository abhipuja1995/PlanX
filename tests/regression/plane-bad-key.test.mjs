// Run: node --test tests/*/*.test.mjs   (Node 22.18+ / 23.6+ loads the .ts import directly)
// Uses the real fetch against a closed local port: the leak came from fetch's own error message.
import { test, mock, afterEach } from "node:test";
import assert from "node:assert/strict";
import { PlaneClient } from "../../lib/plane-client.ts";

const KEY = "plane_api_" + "ab".repeat(16); // made up
const PART = KEY.slice(25);
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; mock.restoreAll(); });

const BAD = {
  "line break inside": KEY.slice(0, 20) + "\n" + KEY.slice(20),
  "pasted twice": KEY + "\n" + KEY,
  "windows line break": KEY + "\r\n" + KEY,
  "name pasted above the key": "PLANE_API_KEY\n" + KEY,
  "NUL inside": KEY.slice(0, 20) + "\0" + KEY.slice(20),
};

for (const [name, value] of Object.entries(BAD)) {
  test(`a key with ${name} is refused without repeating it, and nothing is sent`, async () => {
    const logged = [];
    mock.method(console, "error", (...a) => logged.push(a.join(" ")));
    let sent = 0;
    globalThis.fetch = (...a) => { sent++; return realFetch(...a); };
    const error = await new PlaneClient(value, "http://127.0.0.1:9").listProjects("ws").then(() => null, e => e);
    assert.ok(error);
    const shown = `${error.message} ${error.stack} ${String(error.cause?.message ?? "")} ${logged.join(" ")}`;
    assert.ok(!shown.includes(PART), "the key must not appear");
    assert.match(error.message, /PLANE_API_KEY/);
    assert.equal(sent, 0);
  });
}

test("a key with only a trailing line break is still sent", async () => {
  let sent = 0;
  globalThis.fetch = async () => { sent++; return Response.json([]); };
  await new PlaneClient(KEY + "\n", "http://plane.test").listProjects("ws");
  assert.equal(sent, 1);
});
