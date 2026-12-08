// Run: node --test tests/*/*.test.mjs
// specs/features/mailer-reliable-trigger: wake the site, retry only when the call never reached the app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SCRIPT = new URL("../../scripts/call-mailer.sh", import.meta.url).pathname;
const WORKFLOW = new URL("../../.github/workflows/daily-mailer.yml", import.meta.url).pathname;
const SECRET = "s".repeat(40);

// A fake site. `wake` and `mailer` list the status codes to answer in order; the last one repeats.
async function run({ wake = [200], mailer = [200] }) {
  const calls = { wake: 0, mailer: 0 };
  const pick = (list, n) => list[Math.min(n, list.length - 1)];
  let auth = null;
  const server = createServer((req, res) => {
    if (req.url === "/login") { res.statusCode = pick(wake, calls.wake++); res.end("page"); }
    else if (req.url === "/api/mailer") {
      auth = req.headers.authorization;
      res.statusCode = pick(mailer, calls.mailer++);
      res.setHeader("content-type", "application/json");
      res.end('{"memberCount":2,"queued":3}');
    } else { res.statusCode = 404; res.end(); }
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const out = join(mkdtempSync(join(tmpdir(), "mailer-")), "output");
  writeFileSync(out, "");
  const env = {
    ...process.env, MAILER_URL: `http://127.0.0.1:${server.address().port}`, MAILER_SECRET: SECRET,
    WAKE_TRIES: "3", WAKE_SLEEP: "0", RETRY_SLEEP: "0", GITHUB_OUTPUT: out,
  };
  const child = spawn("bash", [SCRIPT], { env });
  let log = "";
  child.stdout.on("data", d => { log += d; });
  child.stderr.on("data", d => { log += d; });
  const code = await new Promise(resolve => child.on("close", resolve));
  server.close();
  return { code, calls, log, auth, output: readFileSync(out, "utf8") };
}

test("wakes the site once, then calls the mailer once with the secret", async () => {
  const r = await run({});
  assert.equal(r.code, 0);
  assert.deepEqual(r.calls, { wake: 1, mailer: 1 });
  assert.equal(r.auth, `Bearer ${SECRET}`);
  assert.match(r.output, /queued=3/);
});

test("keeps asking until the sleeping site answers 200", async () => {
  const r = await run({ wake: [503, 503, 200] });
  assert.equal(r.code, 0);
  assert.deepEqual(r.calls, { wake: 3, mailer: 1 });
});

test("a site that never wakes fails the run and the mailer is never called", async () => {
  const r = await run({ wake: [503] });
  assert.notEqual(r.code, 0);
  assert.deepEqual(r.calls, { wake: 3, mailer: 0 });
});

test("retries after 503 and stops at the first 200: exactly 3 calls", async () => {
  const r = await run({ mailer: [503, 503, 200] });
  assert.equal(r.code, 0);
  assert.equal(r.calls.mailer, 3);
});

test("gives up after 3 calls when the answer stays 503", async () => {
  const r = await run({ mailer: [503] });
  assert.notEqual(r.code, 0);
  assert.equal(r.calls.mailer, 3);
});

test("never retries 500, 502, 504 or 401: the mail may already be queued", async () => {
  for (const status of [500, 502, 504, 401]) {
    const r = await run({ mailer: [status] });
    assert.notEqual(r.code, 0, `status ${status}`);
    assert.equal(r.calls.mailer, 1, `status ${status}`);
  }
});

test("the secret is never printed", async () => {
  const r = await run({ mailer: [401] });
  assert.ok(!r.log.includes(SECRET));
});

test("refuses plain http addresses that are not exactly this machine", async () => {
  for (const url of ["http://example.com", "http://127.0.0.1:1@example.com", "http://127.0.0.1:80.example.com"]) {
    const child = spawn("bash", [SCRIPT], { env: { ...process.env, MAILER_URL: url, MAILER_SECRET: SECRET } });
    const code = await new Promise(resolve => child.on("close", resolve));
    assert.notEqual(code, 0, url);
  }
});

test("the workflow runs the script instead of its own curl", () => {
  const yml = readFileSync(WORKFLOW, "utf8");
  assert.match(yml, /bash scripts\/call-mailer\.sh/);
  assert.ok(!/\bcurl\b/.test(yml));
});
