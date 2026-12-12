// specs/features/weekly-report AC-001 to AC-004. Every name here is made up.
// Run: node --test tests/*/*.test.mjs   (module hooks need Node 22.15+ or 23.5+)
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    return /^\.\/[\w-]+$/.test(specifier) ? next(specifier + ".ts", context) : next(specifier, context);
  },
});
const { windows, counted, metrics, change, daily, people, overdueFor, buildWeekly, istDay } = await import("../../lib/report-math.ts");

const ist = s => Date.parse(`${s}:00+05:30`); // "2026-12-14T10:00" -> that IST moment
const NOW = new Date(ist("2026-12-14T10:00")); // Monday 10:00 IST

test("AC-001: the week is the last full Monday to Sunday in IST, the month window is capped at last month's end", () => {
  const w = windows(NOW);
  assert.deepEqual([w.week.start, w.week.end], [ist("2026-12-07T00:00"), ist("2026-12-14T00:00")]);
  assert.deepEqual([w.prevWeek.start, w.prevWeek.end], [ist("2026-11-30T00:00"), ist("2026-12-07T00:00")]);
  assert.deepEqual([w.mtd.start, w.mtd.end], [ist("2026-12-01T00:00"), NOW.getTime()]);
  assert.deepEqual([w.lastMtd.start, w.lastMtd.end], [ist("2026-11-01T00:00"), ist("2026-11-14T10:00")]);
});

test("AC-001: a mid-week send still reports the last full week", () => {
  const w = windows(new Date(ist("2026-12-16T15:00"))); // Wednesday
  assert.deepEqual([w.week.start, w.week.end], [ist("2026-12-07T00:00"), ist("2026-12-14T00:00")]);
});

test("AC-001: month change, year change and the 31-day to 28-day step", () => {
  const feb = windows(new Date(ist("2027-02-01T10:00"))); // Monday, first of the month
  assert.deepEqual([feb.week.start, feb.week.end], [ist("2027-01-25T00:00"), ist("2027-02-01T00:00")]);
  assert.deepEqual([feb.mtd.start, feb.mtd.end], [ist("2027-02-01T00:00"), ist("2027-02-01T10:00")]);
  assert.deepEqual([feb.lastMtd.start, feb.lastMtd.end], [ist("2027-01-01T00:00"), ist("2027-01-01T10:00")]);

  const jan = windows(new Date(ist("2027-01-04T10:00"))); // Monday, new year
  assert.deepEqual([jan.week.start, jan.week.end], [ist("2026-12-28T00:00"), ist("2027-01-04T00:00")]);
  assert.equal(jan.lastMtd.start, ist("2026-12-01T00:00"));
  assert.equal(jan.lastMtd.end, ist("2026-12-04T10:00"));

  const mar = windows(new Date(ist("2027-03-29T10:00"))); // 28 days into March; February has only 28
  assert.equal(mar.lastMtd.start, ist("2027-02-01T00:00"));
  assert.equal(mar.lastMtd.end, ist("2027-03-01T00:00")); // capped: not into March
});

test("IST day boundaries: 23:30 UTC on Sunday is already Monday in IST", () => {
  assert.equal(istDay(Date.parse("2026-12-13T23:30:00Z")), "2026-12-14");
  assert.equal(istDay(Date.parse("2026-12-13T18:29:00Z")), "2026-12-13");
});

// a week-sized fixture
const it = (name, extra = {}) => ({ name, state_name: "Doing", state_group: "started", created_at: null, completed_at: null, target_date: null, assignees: [], ...extra });
const done = { state_name: "Done", state_group: "completed" };
const A = it("A", { created_at: "2026-12-08T05:00:00Z", target_date: "2026-12-09", assignees: ["u1"] });                            // open, late
const B = it("B", { ...done, created_at: "2026-12-01T05:00:00Z", completed_at: "2026-12-10T05:00:00Z", assignees: ["u1"] });       // closed in the week
const C = it("C", { ...done, created_at: "2026-11-20T05:00:00Z", completed_at: "2026-11-30T05:00:00Z", assignees: ["u2"] });       // closed the week before
const G = it("G", { created_at: "2026-12-03T05:00:00Z", target_date: "2026-12-20", assignees: ["u2"] });                            // open, not late
const MOM = it("Acme MOM <> 08/12", { created_at: "2026-12-08T05:00:00Z", assignees: ["u3"] });
const DEP = it("D", { state_name: "Deprecated", created_at: "2026-12-08T05:00:00Z", assignees: ["u3"] });
const CAN = it("F", { state_name: "Cancelled", state_group: "cancelled", created_at: "2026-12-08T05:00:00Z", assignees: ["u3"] });
const ALL = [A, B, C, G, MOM, DEP, CAN];

test("AC-003: meeting notes, Deprecated and cancelled items are not counted", () => {
  assert.deepEqual(counted(ALL).map(i => i.name), ["A", "B", "C", "G"]);
});

test("AC-002: created, closed, open and overdue match a fixed sample, for the week and the week before", () => {
  const w = windows(NOW), items = counted(ALL);
  assert.deepEqual(metrics(items, w.week), { created: 1, closed: 1, open: 2, overdue: 1 });
  assert.deepEqual(metrics(items, w.prevWeek), { created: 2, closed: 1, open: 2, overdue: 0 });
});

test("AC-002: month to date against last month to date", () => {
  const w = windows(NOW), items = counted(ALL);
  assert.deepEqual(metrics(items, w.mtd), { created: 3, closed: 1, open: 2, overdue: 1 });
  // C (created 20 Nov) is after the 14 Nov cut-off of last month's window, so nothing of the sample is in it.
  assert.deepEqual(metrics(items, w.lastMtd), { created: 0, closed: 0, open: 0, overdue: 0 });
  const early = it("Early", { ...done, created_at: "2026-11-05T05:00:00Z", completed_at: "2026-11-10T05:00:00Z", target_date: "2026-11-08", assignees: ["u1"] });
  const slow = it("Slow", { created_at: "2026-11-06T05:00:00Z", target_date: "2026-11-12", assignees: ["u1"] }); // still open at the cut-off, late
  assert.deepEqual(metrics([early, slow], w.lastMtd), { created: 2, closed: 1, open: 1, overdue: 1 });
});

test("AC-004: change shows n/a when the earlier number is 0", () => {
  assert.deepEqual(change(4, 0), { diff: 4, pct: "n/a" });
  assert.deepEqual(change(0, 0), { diff: 0, pct: "n/a" });
  assert.deepEqual(change(3, 2), { diff: 1, pct: "+50%" });
  assert.deepEqual(change(1, 4), { diff: -3, pct: "-75%" });
});

test("the daily chart has seven days from Monday, with created and closed counted on the right day", () => {
  const rows = daily(counted(ALL), windows(NOW).week);
  assert.deepEqual(rows.map(r => r.label), ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
  assert.deepEqual(rows.map(r => r.created), [0, 1, 0, 0, 0, 0, 0]); // A on Tuesday 8 Dec
  assert.deepEqual(rows.map(r => r.closed), [0, 0, 0, 1, 0, 0, 0]);  // B on Thursday 10 Dec
});

test("the people table counts assigned, open, delayed and closed, late first", () => {
  const rows = people(counted(ALL), windows(NOW), NOW.getTime());
  assert.deepEqual(rows, [
    { id: "u1", assigned: 2, open: 1, delayed: 1, closed: 1 },
    { id: "u2", assigned: 1, open: 1, delayed: 0, closed: 0 }, // C closed a week earlier: in the table, not in the week's closed
  ]);
});

test("a person whose only items were closed before last month is not listed", () => {
  const old = it("Old", { ...done, created_at: "2026-09-01T05:00:00Z", completed_at: "2026-09-05T05:00:00Z", assignees: ["u9"] });
  assert.deepEqual(people(counted([old]), windows(NOW), NOW.getTime()), []);
});

test("overdue items for a person: oldest due first, at most ten, with the days past due", () => {
  const many = Array.from({ length: 12 }, (_, n) => it(`T${n}`, { created_at: "2026-11-01T05:00:00Z", target_date: `2026-12-${String(12 - Math.min(n, 11)).padStart(2, "0")}`, assignees: ["u1"] }));
  const rows = overdueFor(many, "u1", NOW.getTime());
  assert.equal(rows.length, 10);
  assert.ok(rows[0].item.target_date <= rows[9].item.target_date);
  assert.equal(overdueFor([A], "u1", NOW.getTime())[0].days, 5); // due 9 Dec, today 14 Dec
  assert.deepEqual(overdueFor([A], "u2", NOW.getTime()), []);
});

test("buildWeekly puts it together", () => {
  const model = buildWeekly(ALL, NOW);
  assert.equal(model.items.length, 4);
  assert.deepEqual(model.week, { created: 1, closed: 1, open: 2, overdue: 1 });
  assert.equal(model.people.length, 2);
  assert.equal(model.daily.length, 7);
});
