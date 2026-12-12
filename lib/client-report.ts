// What the Friday client report says (specs/features/client-report). A thin layer over buildClientView, so the
// email can never have its own idea of "open" or "overdue" (BR-001).
import { buildClientView, isNote, type ClientIssue } from "./client-funnel";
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
