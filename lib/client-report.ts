// What the Friday client report says (specs/features/client-report). A thin layer over buildClientView, so the
// email can never have its own idea of "open" or "overdue" (BR-001).
import { buildClientView, isNote, type ClientIssue, type ClientSummary } from "./client-funnel";
import { isDone } from "./dashboard-views";

export interface ReportIssue extends ClientIssue { key: string; created_at: string | null; completed_at: string | null }

const WEEK = 7 * 86_400_000;

export function clientReport<T extends ReportIssue>(issues: T[], now: Date) {
  const view = buildClientView(issues);
  const since = now.getTime() - WEEK;
  const closedLast7 = (items: T[]) =>
    items.filter(i => !isNote(i) && isDone(i) && !!i.completed_at && Date.parse(i.completed_at) >= since).length;

  // FR-001. buildClientView already puts clients with overdue items first, then due soon, then waiting.
  const clients = view.clients.map(c => ({
    name: c.name, stage: c.stage, suggested: c.suggested,
    open: c.open.length,
    overdue: c.overdue.map(({ issue, days }) => ({ key: issue.key, name: issue.name, days })),
    dueSoon: c.dueSoon.length, waiting: c.waiting.length, urgentHigh: c.urgentHigh.length,
    closed7: closedLast7(c.items), meetings: c.meetings, lastUpdate: c.lastUpdate,
  }));

  // FR-003. Open work with no client name, oldest first.
  const nameless = (view.unmatched?.open ?? []).slice()
    .sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? ""));

  return {
    clients,
    totals: { clients: clients.length, overdue: clients.reduce((n, c) => n + c.overdue.length, 0), waiting: clients.reduce((n, c) => n + c.waiting, 0) },
    salesFunnel: view.salesFunnel,                                                                 // FR-002
    serviceFunnel: view.serviceFunnel.map(s => ({ step: s.step, count: s.items.length })),
    nameless: { count: nameless.length, oldest: nameless.slice(0, 10).map(i => ({ key: i.key, name: i.name })) },
  };
}

// The daily client alert (specs/features/client-daily-alert): only clients that are quiet, delayed or blocked.
const QUIET_DAYS = 5;
export const isBlocker = (i: ClientIssue) => i.labels.some(l => ["blocker", "blocked"].includes(l.trim().toLowerCase())); // Plane has had a "Blocked" label from the start

// The three tests, shared with the Clients view's "Needs attention today" (specs/features/client-crm FR-013).
export function alertReasons<T extends ClientIssue>(c: ClientSummary<T>, now: Date) {
  const idle = c.lastUpdate ? Math.floor((now.getTime() - Date.parse(c.lastUpdate)) / 86_400_000) : 0;
  const quiet = c.open.length > 0 && idle > QUIET_DAYS ? idle : null; // BR-002: nothing open, nothing to chase
  const stuck = c.stage === "Live" ? [] : [...c.open.filter(isBlocker), ...c.waiting];
  return { idle, quiet, delayed: c.overdue, blocked: Array.from(new Set(stuck)) };
}

export function clientAlert<T extends ReportIssue>(issues: T[], now: Date) {
  const rows = buildClientView(issues).clients.flatMap(c => { // already without dropped clients
    const reasons = alertReasons(c, now);
    const quiet = reasons.quiet;
    const delayed = reasons.delayed.map(({ issue, days }) => ({ key: issue.key, name: issue.name, days }));
    const blocked = reasons.blocked.map(i => ({ key: i.key, name: i.name }));
    if (quiet === null && !delayed.length && !blocked.length) return [];
    const group = blocked.length ? 0 : delayed.length ? 1 : 2;
    const severity = group === 0 ? blocked.length : group === 1 ? Math.max(...delayed.map(d => d.days)) : quiet!;
    return [{ name: c.name, stage: c.stage, suggested: c.suggested, quiet, delayed, blocked, lastUpdate: c.lastUpdate, group, severity }];
  }).sort((a, b) => a.group - b.group || b.severity - a.severity || a.name.localeCompare(b.name));

  return {
    clients: rows.map(r => ({ name: r.name, stage: r.stage, suggested: r.suggested, quiet: r.quiet, delayed: r.delayed, blocked: r.blocked, lastUpdate: r.lastUpdate })),
    totals: { clients: rows.length, delayed: rows.filter(r => r.delayed.length).length, quiet: rows.filter(r => r.quiet !== null).length, blocked: rows.filter(r => r.blocked.length).length },
  };
}
