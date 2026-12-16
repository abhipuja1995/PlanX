// Client funnel rules (specs/features/client-funnel). No client name belongs in this file: the repo is public.
import { isDone, isOpen, overdueDays } from "./dashboard-views";

export const SALES_STAGES = ["Meeting", "Demo", "Documentation and compliance", "Integration", "Live"] as const;
export const SERVICE_STEPS = ["Requested", "In progress", "Waiting on client", "Done"] as const;
export type SalesStage = (typeof SALES_STAGES)[number];
export type ServiceStep = (typeof SERVICE_STEPS)[number];

// ── Who is this item for? ─────────────────────────────────────────────────
export interface ListedClient { name: string; spellings: string[] }

// PLANE_CLIENTS: "Name=Other spelling|Another; Next name"
export function parseClients(raw: string | undefined): ListedClient[] {
  return (raw ?? "").split(/[;\n]/).flatMap(entry => {
    const [name = "", others = ""] = entry.split("=");
    const spellings = [name, ...others.split("|")].map(s => s.trim()).filter(Boolean);
    return name.trim() ? [{ name: name.trim(), spellings }] : [];
  });
}

// specs/features/client-names: a `Client: <name>` label wins; else a listed spelling anywhere in the title.
export function clientOf(title: string, listed: ListedClient[], labels: string[] = []): { name: string; confirmed: boolean } | null {
  const text = title.trim(), lower = text.toLowerCase().replace(/\s+/g, " ");
  const isWord = (ch: string) => /[a-z0-9]/i.test(ch);

  const tagged = labels.map(l => /^\s*client\s*:\s*(.*\S)/i.exec(l)?.[1].replace(/\s+/g, " ")).find(Boolean);
  if (tagged) {
    const same = listed.find(c => c.spellings.some(s => s.toLowerCase() === tagged.toLowerCase()));
    return { name: same?.name ?? tagged, confirmed: true };
  }

  let best: { name: string; length: number; at: number } | null = null;
  for (const { name, spellings } of listed) {
    for (const spelling of spellings) {
      const word = spelling.toLowerCase().replace(/\s+/g, " ");
      // Whole words only, so "Acme" does not claim "Acmeville".
      for (let at = lower.indexOf(word); at >= 0; at = lower.indexOf(word, at + 1)) {
        // Read the neighbours from `lower`: lowercasing can change a text's length, so `text` indexes can shift.
        if (isWord(lower.charAt(at - 1)) || isWord(lower.charAt(at + word.length))) continue;
        if (!best || word.length > best.length || (word.length === best.length && at < best.at)) best = { name, length: word.length, at };
        break; // the first whole-word spot is the nearest the start
      }
    }
  }
  if (best) return { name: best.name, confirmed: true };

  const cut = text.search(/<>|\bMOM\b/i);
  const guess = cut > 0 ? text.slice(0, cut).replace(/\s+/g, " ").replace(/[\s:|\u2013\u2014-]+$/, "") : "";
  return guess ? { name: guess, confirmed: false } : null;
}

// ── Where does it stand? ──────────────────────────────────────────────────
export interface ClientIssue {
  name: string; client: string | null; client_confirmed: boolean; labels: string[]; modules: string[];
  state_group: string; state_name: string; priority: string; assignees: string[];
  due_date: string | null; updated_at: string | null;
}

const has = (values: string[], wanted: string) => values.some(v => v.trim().toLowerCase() === wanted.toLowerCase());
export const isNote = (i: { modules: string[] }) => has(i.modules, "Minutes of Meeting");

// First match wins.
const TITLE_STAGES: [RegExp, SalesStage][] = [
  [/\btraining\b/i, "Live"],
  [/\bdemo\b/i, "Demo"],
  [/\b(infosec|documentation|checklist|vendor code|onboarding)\b/i, "Documentation and compliance"],
  [/\b(integration|api|use case)\b/i, "Integration"],
];

export function stageOf(issue: { name: string; labels: string[]; modules: string[] }): { stage: SalesStage; suggested: boolean } | null {
  const chosen = SALES_STAGES.filter(stage => has(issue.labels, `Stage: ${stage}`)).pop(); // furthest, if several
  if (chosen) return { stage: chosen, suggested: false };
  const guess = TITLE_STAGES.find(([words]) => words.test(issue.name))?.[1] ?? (isNote(issue) ? "Meeting" : undefined);
  return guess ? { stage: guess, suggested: true } : null;
}

const isWaiting = (i: ClientIssue) => has(i.labels, "Pending: Client") && !isDone(i) && i.state_group !== "cancelled";

export function serviceStep(i: ClientIssue): ServiceStep | null {
  if (isDone(i)) return "Done";
  if (i.state_group === "cancelled") return null;
  if (isWaiting(i)) return "Waiting on client";
  if (i.state_group === "started") return "In progress";
  return i.state_group === "backlog" || i.state_group === "unstarted" ? "Requested" : null;
}

// Whole days from today to `date`; 0 is today.
function daysUntil(date: string): number {
  const due = new Date(date), today = new Date();
  due.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  return Math.round((due.getTime() - today.getTime()) / 86400000);
}

// ── One summary per client ────────────────────────────────────────────────
function summarise<T extends ClientIssue>(name: string, items: T[]) {
  const work = items.filter(i => !isNote(i)); // meeting notes are never open or overdue work
  const open = work.filter(isOpen);
  let furthest: { rank: number; suggested: boolean } | null = null;
  for (const item of items.filter(i => i.state_group !== "cancelled")) {
    const found = stageOf(item);
    if (!found) continue;
    const rank = SALES_STAGES.indexOf(found.stage);
    // At the same stage, a label beats a suggestion.
    if (!furthest || rank > furthest.rank || (rank === furthest.rank && !found.suggested)) furthest = { rank, suggested: found.suggested };
  }
  return {
    name, items, open,
    confirmed: items.some(i => i.client_confirmed),
    servicing: items.some(i => has(i.modules, "Existing Clients Requirements")),
    dropped: items.some(i => has(i.labels, "Client Dropped")),
    stage: furthest ? SALES_STAGES[furthest.rank] : null,
    suggested: furthest?.suggested ?? false,
    overdue: open.flatMap(issue => { const days = overdueDays(issue.due_date); return days === null ? [] : [{ issue, days }]; }),
    dueSoon: open.filter(i => { if (!i.due_date) return false; const d = daysUntil(i.due_date); return d >= 0 && d <= 7; }),
    waiting: work.filter(isWaiting),
    urgentHigh: open.filter(i => i.priority === "urgent" || i.priority === "high"),
    noOwner: open.filter(i => i.assignees.length === 0),
    noDue: open.filter(i => !i.due_date),
    meetings: items.length - work.length,
    lastUpdate: items.map(i => i.updated_at ?? "").sort().pop() || null,
  };
}

export type ClientSummary<T extends ClientIssue> = ReturnType<typeof summarise<T>>;

export function buildClientView<T extends ClientIssue>(issues: T[]) {
  const groups = new Map<string, { name: string; items: T[] }>();
  const nameless: T[] = [];
  for (const issue of issues) {
    if (!issue.client) { nameless.push(issue); continue; }
    const key = issue.client.toLowerCase();
    const group = groups.get(key) ?? { name: issue.client, items: [] };
    group.items.push(issue);
    groups.set(key, group);
  }

  const urgency = (c: ClientSummary<T>) => (c.overdue.length ? 0 : c.dueSoon.length ? 1 : c.waiting.length ? 2 : 3);
  const all = Array.from(groups.values(), g => summarise(g.name, g.items))
    .sort((a, b) => urgency(a) - urgency(b) || a.name.localeCompare(b.name));
  const clients = all.filter(c => !c.dropped);
  const sales = clients.filter(c => !c.servicing);
  const requests = clients.filter(c => c.servicing).flatMap(c => c.items.filter(i => !isNote(i)));

  return {
    clients,
    dropped: all.filter(c => c.dropped),
    unmatched: nameless.length ? summarise("No client", nameless) : null,
    salesFunnel: [...SALES_STAGES, "No stage" as const].map(stage => ({
      stage, clients: sales.filter(c => (c.stage ?? "No stage") === stage).map(c => c.name),
    })),
    serviceFunnel: SERVICE_STEPS.map(step => ({ step, items: requests.filter(i => serviceStep(i) === step) })),
  };
}
