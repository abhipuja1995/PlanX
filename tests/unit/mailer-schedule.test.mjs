// specs/features/mailer-reliable-trigger (FR-004): cron-job.org sends the digest at 10:00 and 19:00 IST.
// The workflow has no schedule of its own, so a GitHub run never doubles a cron-job.org send.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(new URL("../../.github/workflows/daily-mailer.yml", import.meta.url), "utf8");

test("the workflow has no schedule: cron-job.org is the only timer", () => {
  assert.doesNotMatch(workflow, /^\s*schedule:/m);
  assert.doesNotMatch(workflow, /^\s*-\s*cron:/m);
});

test("the workflow can still be started by hand", () => {
  assert.match(workflow, /^\s*workflow_dispatch:/m);
});
