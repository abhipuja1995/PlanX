// The numbers of the weekly report (specs/features/weekly-report). Pure: no Plane, no clock except `now`.
import { isDeprecated, isDone, isMeetingNote } from "./dashboard-views";

const IST = 330 * 60_000;
const DAY = 86_400_000;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export interface Win { start: number; end: number } // end is not inside
export interface Item {
  name: string; state_name: string; state_group: string;
  created_at: string | null; completed_at: string | null; target_date: string | null; assignees: string[];
}

export const istDay = (ms: number) => new Date(ms + IST).toISOString().slice(0, 10);
const istMidnight = (ms: number) => Math.floor((ms + IST) / DAY) * DAY - IST;

// FR-007. The report week is the last full Monday to Sunday (IST) before `now`.
export function windows(now: Date) {
  const n = now.getTime();
  const today = istMidnight(n);
  const sinceMonday = (new Date(today + IST).getUTCDay() + 6) % 7;
  const thisMonday = today - sinceMonday * DAY;
  const ist = new Date(n + IST);
  const monthStart = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1) - IST;
  const lastMonthStart = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() - 1, 1) - IST;
  return {
    week: { start: thisMonday - 7 * DAY, end: thisMonday },
    prevWeek: { start: thisMonday - 14 * DAY, end: thisMonday - 7 * DAY },
    mtd: { start: monthStart, end: n },
    // The same stretch of the month before, but never past that month's end.
    lastMtd: { start: lastMonthStart, end: Math.min(lastMonthStart + (n - monthStart), monthStart) },
  };
}

// FR-008. Meeting notes (by title: the report has no module data), Deprecated and cancelled items are not counted.
export const counted = <T extends Item>(items: T[]): T[] =>
  items.filter(i => i.state_group !== "cancelled" && !isDeprecated(i) && !isMeetingNote({ name: i.name, modules: [] }));

const when = (iso: string | null) => (iso ? Date.parse(iso) : NaN);
const inWin = (iso: string | null, w: Win) => { const t = when(iso); return t >= w.start && t < w.end; };

export const createdIn = <T extends Item>(items: T[], w: Win) => items.filter(i => inWin(i.created_at, w));
// BR-001: closed needs a done state and a completion time inside the window.
export const closedIn = <T extends Item>(items: T[], w: Win) => items.filter(i => isDone(i) && inWin(i.completed_at, w));

// BR-002: open at a moment = created by then and not completed by then. Done without a time counts as closed.
const openAt = (i: Item, t: number) => when(i.created_at) <= t && (!isDone(i) || when(i.completed_at) > t);
const lateAt = (i: Item, t: number) => openAt(i, t) && !!i.target_date && i.target_date.slice(0, 10) < istDay(t);

export const openAtCount = (items: Item[], t: number) => items.filter(i => openAt(i, t)).length;
export const overdueAt = <T extends Item>(items: T[], t: number) => items.filter(i => lateAt(i, t));

export function metrics(items: Item[], w: Win) {
  const t = w.end - 1;
  return { created: createdIn(items, w).length, closed: closedIn(items, w).length, open: openAtCount(items, t), overdue: overdueAt(items, t).length };
}

export function change(current: number, before: number): { diff: number; pct: string } {
  const diff = current - before;
  return { diff, pct: before === 0 ? "n/a" : `${diff >= 0 ? "+" : ""}${Math.round((diff / before) * 100)}%` };
}

// FR-003: the seven days of the report week.
export function daily(items: Item[], week: Win) {
  return Array.from({ length: 7 }, (_, d) => {
    const day = { start: week.start + d * DAY, end: week.start + (d + 1) * DAY };
    return { label: WEEKDAYS[new Date(day.start + IST).getUTCDay()], created: createdIn(items, day).length, closed: closedIn(items, day).length };
  });
}

// FR-001 and FR-004. One row per person with an open item now, or a closed item since the start of last month.
export function people(items: Item[], w: ReturnType<typeof windows>, now: number) {
  const since = { start: w.lastMtd.start, end: now + 1 };
  const rows = new Map<string, { id: string; assigned: number; open: number; delayed: number; closed: number }>();
  const row = (id: string) => rows.get(id) ?? rows.set(id, { id, assigned: 0, open: 0, delayed: 0, closed: 0 }).get(id)!;
  for (const i of items) {
    const isOpenNow = openAt(i, now);
    const closedWeek = inWin(i.completed_at, w.week) && isDone(i);
    const recent = isOpenNow || (isDone(i) && inWin(i.completed_at, since));
    for (const id of Array.from(new Set(i.assignees))) {
      if (!recent) continue;
      const r = row(id);
      if (isOpenNow) { r.open++; if (lateAt(i, now)) r.delayed++; }
      if (closedWeek) r.closed++;
    }
  }
  const list = Array.from(rows.values());
  for (const r of list) r.assigned = r.open + r.closed;
  return list.sort((a, b) => b.delayed - a.delayed || b.open - a.open || a.id.localeCompare(b.id));
}

// FR-005: a person's late items, oldest due date first, at most ten.
export function overdueFor<T extends Item>(items: T[], id: string, now: number): { item: T; days: number }[] {
  const today = istDay(now);
  return items.filter(i => i.assignees.includes(id) && lateAt(i, now))
    .sort((a, b) => a.target_date!.localeCompare(b.target_date!))
    .slice(0, 10)
    .map(item => ({ item, days: Math.round((Date.parse(today) - Date.parse(item.target_date!.slice(0, 10))) / DAY) }));
}

export function buildWeekly<T extends Item>(all: T[], now: Date) {
  const items = counted(all);
  const win = windows(now);
  return {
    win, items,
    week: metrics(items, win.week), prevWeek: metrics(items, win.prevWeek),
    mtd: metrics(items, win.mtd), lastMtd: metrics(items, win.lastMtd),
    daily: daily(items, win.week),
    people: people(items, win, now.getTime()),
  };
}
