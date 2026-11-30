// Client health rules and sheet parsing (specs/features/client-health). No client data belongs here: the repo is public.
import { parseClients } from "./client-funnel";

export const STAGES = ["Pre-due", "Bucket", "Settlement/NPA"] as const;
export type Stage = (typeof STAGES)[number];
export const MEASURE: Record<Stage, string> = { "Pre-due": "Bounce %", Bucket: "Collection %", "Settlement/NPA": "Resolution %" };
export const HEALTH = ["Red", "Amber", "Green", "No data"] as const;
export type Health = (typeof HEALTH)[number];

export function healthOf(stage: Stage, benchmark: number, actual: number | null): Health {
  if (actual === null) return "No data";
  const miss = stage === "Pre-due" ? actual - benchmark : benchmark - actual; // bounce is better when lower
  if (miss <= 0) return "Green";
  return miss <= benchmark * 0.1 + 1e-9 ? "Amber" : "Red"; // the tolerance keeps an exact 10% miss Amber
}

// ── Who may see it ────────────────────────────────────────────────────────
// The admin sign-in puts its user ID in the session's email; Google puts the verified company address there.
export function canSeeHealth(email: string | null | undefined, env: Record<string, string | undefined>): boolean {
  const who = (email ?? "").trim().toLowerCase();
  if (!who) return false;
  if (who === (env.ADMIN_USERNAME ?? "").trim().toLowerCase()) return true;
  return (env.HEALTH_VIEWERS ?? "").split(/[,;\s]+/).some(v => v.toLowerCase() === who);
}

// ── Reading the sheet ─────────────────────────────────────────────────────
export class SheetError extends Error {} // its message is safe to show: tab and column names only

export interface Line { client: string; inList: boolean; product: string; stage: Stage; segment: string; lans: number; benchmark: number; actual: number | null; asOf: string }
export interface Comment { client: string; inList: boolean; product: string; date: string; lender: string; text: string; owner: string }
export interface Skipped { tab: string; row: number }
// Each tab twice, from one read: as displayed, and as held. A number or date cell arrives as its exact number,
// whatever the sheet's format or locale shows.
export interface SheetRows { allocation: unknown[][]; allocationRaw: unknown[][]; comments: unknown[][]; commentsRaw: unknown[][] }

const text = (value: unknown) => String(value ?? "").trim();

const SERIAL_2000 = 36526, SERIAL_2100 = 73051;

function isoDate(shown: unknown, raw: unknown): string | null {
  // A date cell: days since 30 December 1899. A typed number such as 2026 or 20261130 is not a date.
  if (typeof raw === "number") {
    if (raw < SERIAL_2000 || raw >= SERIAL_2100) return null;
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(raw) * 86400000).toISOString().slice(0, 10);
  }
  const value = text(shown);
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null;
  // The round trip rejects dates such as 30 February.
  return parsed && !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value) ? value : null;
}

// A percentage from 0 to 100. The held number is used, because the displayed text may be rounded:
// rounding 35.6 to 36 would turn a Red line Amber.
function percent(shown: unknown, held: unknown): number | null {
  const label = text(shown);
  if (typeof held === "number") {
    const decimals = /\.(\d+)/.exec(label)?.[1].length ?? 0;
    // A percent-formatted cell holds 0.356 for 35.6%. A cell that only prints a "%" holds 35.6 itself.
    const fraction = label.includes("%") && Number((held * 100).toFixed(decimals)) === Number(label.replace(/[^\d.-]/g, ""));
    const value = Math.round((fraction ? held * 100 : held) * 1e6) / 1e6;
    return value >= 0 && value <= 100 ? value : null;
  }
  const cleaned = label.replace(/[%\s]/g, "");
  return /^\d+(\.\d+)?$/.test(cleaned) && Number(cleaned) <= 100 ? Number(cleaned) : null;
}

// A whole number of loan accounts, from the held number so that a format such as "10K" cannot change it.
function wholeNumber(shown: string, held: unknown): number | null {
  if (typeof held === "number") return Number.isInteger(held) && held >= 0 ? held : null;
  const cleaned = shown.replace(/,/g, "");
  return /^\d+$/.test(cleaned) ? Number(cleaned) : null;
}

type Cells = { cell: (column: string) => string; held: (column: string) => unknown; date: (column: string) => string | null };

function readTab<T>(tab: string, shown: unknown[][], raw: unknown[][], columns: string[],
  toRecord: (cells: Cells) => T | null, skipped: Skipped[]): T[] {
  const header = (shown[0] ?? []).map(h => text(h).toLowerCase());
  const at = new Map(columns.map(column => [column, header.indexOf(column.toLowerCase())]));
  const missing = columns.filter(column => at.get(column) === -1);
  if (missing.length) throw new SheetError(`Tab ${tab} is missing the column: ${missing.join(", ")}`);

  return shown.slice(1).flatMap((row, i) => {
    if (row.every(value => !text(value))) return []; // blank rows are normal in a sheet
    const held = (column: string) => raw[i + 1]?.[at.get(column)!];
    const record = toRecord({
      cell: column => text(row[at.get(column)!]),
      held,
      date: column => isoDate(row[at.get(column)!], held(column)),
    });
    if (record) return [record];
    skipped.push({ tab, row: i + 2 });
    return [];
  });
}

export function parseSheet(rows: SheetRows, clientList: string | undefined) {
  const listed = parseClients(clientList);
  const nameFor = (value: string) => {
    const lower = value.toLowerCase();
    const match = listed.find(c => c.spellings.some(s => s.toLowerCase() === lower));
    return { client: match?.name ?? value, inList: Boolean(match) };
  };
  const skipped: Skipped[] = [];

  const lines = readTab<Line>("Allocation", rows.allocation, rows.allocationRaw,
    ["Client", "Product", "Stage", "Segment", "Allocated LANs", "Benchmark %", "Actual %", "As of"],
    ({ cell, held, date }) => {
      const stage = STAGES.find(s => s.toLowerCase() === cell("Stage").toLowerCase().replace(/\s*\/\s*/, "/"));
      const lans = wholeNumber(cell("Allocated LANs"), held("Allocated LANs"));
      const benchmark = percent(cell("Benchmark %"), held("Benchmark %"));
      const actual = cell("Actual %") ? percent(cell("Actual %"), held("Actual %")) : null;
      const asOf = date("As of");
      const unreadableActual = Boolean(cell("Actual %")) && actual === null;
      if (!cell("Client") || !cell("Product") || !stage || lans === null || benchmark === null || unreadableActual || !asOf) return null;
      return { ...nameFor(cell("Client")), product: cell("Product"), stage, segment: cell("Segment"), lans, benchmark, actual, asOf };
    }, skipped);

  const comments = readTab<Comment>("Comments", rows.comments, rows.commentsRaw,
    ["Client", "Product", "Date", "Lender person", "Comment", "Our owner"],
    ({ cell, date }) => {
      const day = date("Date");
      if (!cell("Client") || !cell("Comment") || !day) return null;
      return { ...nameFor(cell("Client")), product: cell("Product"), date: day, lender: cell("Lender person"), text: cell("Comment"), owner: cell("Our owner") };
    }, skipped);

  return { lines, comments, skipped };
}

// ── What the tab shows ────────────────────────────────────────────────────
export function buildHealth(lines: Line[], comments: Comment[]) {
  // Latest "As of" per client, product, stage and segment; on the same date the lower row wins.
  const latest = new Map<string, Line>();
  for (const line of lines) {
    const key = [line.client, line.product, line.stage, line.segment].join("\u0000").toLowerCase();
    const kept = latest.get(key);
    if (!kept || line.asOf >= kept.asOf) latest.set(key, line);
  }
  const scored = Array.from(latest.values(), line => ({ ...line, health: healthOf(line.stage, line.benchmark, line.actual) }));

  const names = new Map<string, { name: string; inList: boolean }>();
  for (const { client, inList } of [...scored, ...comments]) {
    if (!names.has(client.toLowerCase())) names.set(client.toLowerCase(), { name: client, inList });
  }

  return Array.from(names, ([key, { name, inList }]) => {
    // Capitals must not change the order: people type the same product both ways.
    const alike = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base" });
    const own = scored.filter(l => l.client.toLowerCase() === key).sort((a, b) =>
      alike(a.product, b.product) || STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage) || alike(a.segment, b.segment));
    const counts = Object.fromEntries(HEALTH.map(h => [h, own.filter(l => l.health === h).length])) as Record<Health, number>;
    return {
      name, inList, counts, lines: own,
      lans: own.reduce((sum, l) => sum + l.lans, 0),
      // Newest first; on the same date the lower (later added) row comes first.
      comments: comments.filter(c => c.client.toLowerCase() === key).reverse().sort((a, b) => b.date.localeCompare(a.date)),
    };
  }).sort((a, b) => b.counts.Red - a.counts.Red || b.counts.Amber - a.counts.Amber || a.name.localeCompare(b.name));
}

export type ClientHealthSummary = ReturnType<typeof buildHealth>[number];
export interface HealthData { clients: ClientHealthSummary[]; clientList: string[]; skipped: Skipped[]; readAt: string }
