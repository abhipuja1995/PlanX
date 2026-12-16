// Client CRM, phase 1 (specs/features/client-crm): the path, the next step and "Needs attention today".
// Everything is read from buildClientView, so a client, a stage and "overdue" mean what they mean everywhere else.
// No client name belongs in this file: the repo is public.
import { SALES_STAGES, SERVICE_STEPS, isNote, serviceStep, type ClientIssue, type ClientSummary } from "./client-funnel";
import { isDone } from "./dashboard-views";
import { alertReasons, isBlocker } from "./client-report";

// FR-006. The first rule that applies wins; the AI (phase 2) only words the answer.
export type NextStep =
  | "Chase the client" | "Fix the overdue items" | "Assign an owner" | "Set a due date"
  | "Clear the blocker" | "Move to the next stage" | "No action";

export function nextStep<T extends ClientIssue>(c: ClientSummary<T>): NextStep {
  if (c.waiting.length) return "Chase the client";
  if (c.overdue.length) return "Fix the overdue items";
  if (c.noOwner.length) return "Assign an owner";
  if (c.noDue.length) return "Set a due date";
  if (c.open.some(isBlocker)) return "Clear the blocker";
  // Only a sales client with finished work and nothing left open is ready to move on.
  const finished = c.items.some(i => !isNote(i) && isDone(i));
  if (!c.servicing && c.stage && c.stage !== "Live" && !c.open.length && finished) return "Move to the next stage";
  return "No action";
}

// FR-002. One line from the first meeting to servicing, with the client's place marked.
const PATH = [...SALES_STAGES, "Servicing"] as const;
export type PathState = "done" | "here" | "next";

export function journey<T extends ClientIssue>(c: ClientSummary<T>) {
  const at = c.servicing ? PATH.length - 1 : c.stage ? SALES_STAGES.indexOf(c.stage) : -1;
  return {
    steps: PATH.map((name, i) => ({ name, state: (i < at ? "done" : i === at ? "here" : "next") as PathState })),
    servicing: c.servicing
      ? SERVICE_STEPS.map(step => ({ step, count: c.items.filter(i => !isNote(i) && serviceStep(i) === step).length }))
      : null,
  };
}

// specs/features/client-from-labels FR-008: untagged work is a risk of its own, shown as one row, first.
export function untaggedRisk<T extends ClientIssue>(others: ClientSummary<T> | null) {
  return others && others.open.length ? { name: others.name, open: others.open.length, overdue: others.overdue.length } : null;
}

// FR-013. The same three tests as the daily client alert; most reasons first, then days overdue, then days quiet.
export type Reason = "blocked" | "delayed" | "quiet";

export function needsAttention<T extends ClientIssue>(clients: ClientSummary<T>[], now: Date) {
  return clients
    .flatMap(c => {
      const { idle, quiet, delayed, blocked } = alertReasons(c, now);
      const reasons: Reason[] = [];
      if (blocked.length) reasons.push("blocked");
      if (delayed.length) reasons.push("delayed");
      if (quiet !== null) reasons.push("quiet");
      if (!reasons.length) return [];
      return [{
        name: c.name, stage: c.stage, suggested: c.suggested, servicing: c.servicing, reasons,
        maxOverdue: Math.max(0, ...delayed.map(d => d.days)), idle,
        owners: Array.from(new Set(c.open.flatMap(i => i.assignees))), next: nextStep(c),
      }];
    })
    .sort((a, b) => b.reasons.length - a.reasons.length || b.maxOverdue - a.maxOverdue || b.idle - a.idle || a.name.localeCompare(b.name));
}
