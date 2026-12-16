// Run: node --test tests/*/*.test.mjs   (module hooks need Node 22.15+ or 23.5+)
// Loads the real mailer route with a fake fetch. Nothing leaves the machine and no email is sent.
import { test, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const lib = name => new URL(`../../lib/${name}.ts`, import.meta.url).href;
const NEXT_STUB = "data:text/javascript,export const NextResponse = { json: (body, init) => Response.json(body, init) };";
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "next/server") return { url: NEXT_STUB, shortCircuit: true };
    if (specifier.startsWith("@/lib/")) return { url: lib(specifier.slice("@/lib/".length)), shortCircuit: true };
    return /^\.\/[\w-]+$/.test(specifier) ? next(specifier + ".ts", context) : next(specifier, context);
  },
});

const SECRET = "s".repeat(40); // made up
// Every value that reaches the email carries a quote and a tag, so a missing escape shows.
const BAD = '"<zz';
Object.assign(process.env, {
  PLANE_BASE_URL: `http://plane.test/base${BAD}`, PLANE_WORKSPACE_SLUG: `ws${BAD}`, PLANE_API_KEY: "made-up-key",
  PLANE_PROJECT_IDENTIFIERS: `ABC${BAD}`, BREVO_API_KEY: "made-up-brevo", SMTP_FROM_EMAIL: "from@example.test",
});
const { GET } = await import("../../app/api/mailer/route.ts");
const { resetPlaneState } = await import("../../lib/plane-client.ts");

const EVIL = '<img src=x onerror=alert(1)>';
const LINK = '<a href="https://evil.test">click</a>';
const MEMBER = { id: "m1", email: "person@example.test", display_name: `Asha ${LINK}` };
const ISSUE = { id: `i1${BAD}`, name: `Fix R&D ${EVIL}`, sequence_id: `7${BAD}`, priority: `high${BAD}`, state: "s1",
  target_date: "2020-01-01", start_date: null, assignees: ["m1"], created_by: "m1" };

let plane, brevo, brevoKeys, logged, failPlane, failBrevo;
beforeEach(() => {
  mock.restoreAll();
  resetPlaneState(); // no reads kept from an earlier test
  plane = []; brevo = []; brevoKeys = []; logged = []; failPlane = false; failBrevo = false;
  process.env.BREVO_API_KEY = "made-up-brevo";
  for (const level of ["log", "error", "warn"]) mock.method(console, level, (...a) => logged.push(a.map(String).join(" ")));
  process.env.MAILER_SECRET = SECRET;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u === "https://api.brevo.com/v3/smtp/email") {
      new Headers(init.headers); // rejects a bad header value, repeating it, as the real fetch does
      brevoKeys.push(init.headers["api-key"]);
      brevo.push(JSON.parse(init.body));
      return failBrevo ? new Response(`bad recipient ${MEMBER.email}`, { status: 400 }) : Response.json({ messageId: "1" });
    }
    assert.ok(u.startsWith("http://plane.test/"), `unexpected host: ${u}`);
    plane.push(u);
    if (failPlane) return new Response("detail from the server", { status: 500 });
    const path = new URL(u).pathname;
    if (path.endsWith("/members/")) return Response.json([MEMBER]);
    if (path.endsWith("/projects/")) return Response.json([{ id: `p1${BAD}`, identifier: `ABC${BAD}`, name: `Ops "<b>"` }]);
    if (path.endsWith("/issues/")) return Response.json([ISSUE]);
    if (path.endsWith("/states/")) return Response.json([{ id: "s1", name: `Doing ${EVIL}`, group: "started" }]);
    throw new Error(`unexpected path: ${path}`);
  };
});

const call = (query = "", authorization = `Bearer ${SECRET}`) =>
  GET(new Request(`http://app.test/api/mailer${query}`, { headers: authorization === null ? {} : { authorization } }));
const settle = async count => {
  for (let i = 0; i < 100 && brevo.length < count; i++) await new Promise(r => setTimeout(r, 50));
  await new Promise(r => setTimeout(r, 700)); // past the gap between sends, so the last log line is written
};

for (const [name, secret] of [["unset", undefined], ["empty", ""], ["31 characters long", "s".repeat(31)]]) {
  test(`AC-001: with the secret ${name}, every call is refused and nothing is read or sent`, async () => {
    if (secret === undefined) delete process.env.MAILER_SECRET; else process.env.MAILER_SECRET = secret;
    for (const auth of [null, "Bearer ", `Bearer ${secret ?? ""}`, "Bearer undefined"]) {
      assert.equal((await call("?dry=1", auth)).status, 401);
    }
    assert.equal(plane.length + brevo.length, 0);
  });
}

test("AC-002: only the right bearer header is accepted", async () => {
  for (const [query, auth] of [["?dry=1", null], ["?dry=1", "Bearer wrong"], ["?dry=1", SECRET], ["?dry=1", `Bearer ${SECRET}x`],
    [`?dry=1&secret=${SECRET}`, null], ["", `bearer ${SECRET}`]]) {
    assert.equal((await call(query, auth)).status, 401, `${query} ${auth}`);
  }
  assert.equal(plane.length + brevo.length, 0);
  assert.equal((await call("?dry=1")).status, 200);
});

test("AC-003: a dry run lists type, count and issue keys, with no name or address", async () => {
  const body = await (await call("?dry=1")).json();
  const text = JSON.stringify(body);
  assert.ok(!text.includes("@") && !text.includes("Asha"), text);
  assert.deepEqual(body.preview.map(p => Object.keys(p).sort()), [["issueCount", "issues", "type"], ["issueCount", "issues", "type"]]);
  assert.ok(body.preview.every(p => p.issues[0].startsWith(`ABC${BAD}-7`)));
  assert.equal(brevo.length, 0);
});

test("AC-003, AC-004, AC-005: a send ignores test_to and reports and logs no address", async () => {
  const body = await (await call("?test_to=attacker@example.test")).json();
  await settle(2);
  assert.deepEqual(brevo.map(m => m.to), [[{ email: MEMBER.email }], [{ email: MEMBER.email }]]);
  const text = JSON.stringify(body);
  assert.ok(!text.includes("@") && !text.includes("Asha"), text);
  assert.equal(body.queued, 2);
  assert.ok(!logged.join("\n").includes("@"), logged.join("\n"));
});

test("AC-005: a Brevo error that repeats an address is not logged", async () => {
  failBrevo = true;
  await call();
  await settle(2);
  assert.ok(logged.some(l => l.includes("Brevo 400")));
  assert.ok(!logged.join("\n").includes("@"), logged.join("\n"));
});

test("AC-005: a failed request returns a fixed message", async () => {
  failPlane = true;
  const res = await call("?dry=1");
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { error: "Mailer failed. See the server log." });
});

test("AC-006: Plane text is escaped in the email, and still reads correctly", async () => {
  await call();
  await settle(2);
  assert.equal(brevo.length, 2);
  const safe = "&quot;&lt;zz";
  for (const { htmlContent } of brevo) {
    assert.ok(!htmlContent.includes("<zz"), "a value reached the email unescaped");
    // Issue link (base URL, workspace, project and issue IDs), issue key, and the footer link.
    for (const part of [`base${safe}/ws${safe}/projects/p1${safe}/issues/i1${safe}/`, `>ABC${safe}-7${safe}</a>`, `href="http://plane.test/base${safe}/ws${safe}"`]) {
      assert.ok(htmlContent.includes(part), part);
    }
    assert.ok(!htmlContent.includes("<img") && !htmlContent.includes('href="https://evil.test"') && !htmlContent.includes('"<b>"'));
    for (const part of ["Fix R&amp;D &lt;img", "Asha &lt;a href=&quot;https://evil.test&quot;&gt;", "Ops &quot;&lt;b&gt;&quot;", "Doing &lt;img"]) {
      assert.ok(htmlContent.includes(part), part);
    }
  }
  assert.ok(brevo.some(m => m.htmlContent.includes(`>high${safe}</span>`)), "priority");
});

// specs/bugs/brevo-key-in-logs (its own acceptance criteria). No NUL case: a setting cannot hold one
// (process.env cuts the value off at it), so it can never reach the route.
for (const [name, key] of [["a line break inside", "FAKEONE\nFAKETWO"], ["a Windows line break inside", "FAKEONE\r\nFAKETWO"],
  ["a lone carriage return inside", "FAKEONE\rFAKETWO"], ["no value", undefined], ["an empty value", ""], ["only spaces", "  \n "]]) {
  test(`brevo key AC-001/002/004: with ${name}, the send fails and the key is not logged`, async () => {
    if (key === undefined) delete process.env.BREVO_API_KEY; else process.env.BREVO_API_KEY = key;
    const res = await call();
    await new Promise(r => setTimeout(r, 1500)); // time for a background send to try and log
    const seen = logged.join("\n") + JSON.stringify(await res.json());
    assert.ok(!seen.includes("FAKEONE") && !seen.includes("FAKETWO"), seen);
    assert.equal(res.status, 500);
    assert.ok(logged.some(l => l.includes("BREVO_API_KEY") && l.includes("one line")), logged.join("\n"));
    assert.equal(plane.length + brevo.length, 0);
  });
}

test("brevo key AC-003: spaces and line breaks around the key are ignored", async () => {
  process.env.BREVO_API_KEY = "  made-up-brevo\r\n";
  await call();
  await settle(2);
  assert.deepEqual(brevoKeys, ["made-up-brevo", "made-up-brevo"]);
});

test("brevo key AC-005: a dry run works without a key", async () => {
  delete process.env.BREVO_API_KEY;
  assert.equal((await call("?dry=1")).status, 200);
});
