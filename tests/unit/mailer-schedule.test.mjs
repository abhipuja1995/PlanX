// specs/features/mailer-twice-daily: the digest goes out at 10:00 and 19:00 IST (UTC+5:30), and nothing else.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(new URL("../../.github/workflows/daily-mailer.yml", import.meta.url), "utf8");

test("the workflow has exactly two schedules: 10:00 and 19:00 IST", () => {
  const crons = [...workflow.matchAll(/^\s*-\s*cron:\s*'([^']+)'/gm)].map(m => m[1]);
  assert.deepEqual(crons, ["30 4 * * *", "30 13 * * *"]);
});

test("the workflow can still be started by hand", () => {
  assert.match(workflow, /^\s*workflow_dispatch:/m);
});
