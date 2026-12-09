// Product & Development projects (specs/features/product-view-legal-jatayu).
const PRODUCT_PROJECTS = ["AGENTWORKS", "PLATFORMEN", "LEGAL", "JATAYU"] as const;

// The dashboard's "Workspace" choices. A view only narrows what is shown; it is not access control.
export const VIEWS = [
  { key: "all",     label: "All",                    projects: null },
  { key: "sales",   label: "Sales & Client Service", projects: ["CLIENTPROJ"] },
  { key: "bugs",    label: "Bugs",                   projects: ["QCRCAFIXES"] },
  { key: "product", label: "Product & Development",  projects: PRODUCT_PROJECTS },
] as const;

export type ViewKey = (typeof VIEWS)[number]["key"];

export function issuesInView<T extends { project_identifier: string }>(issues: T[], view: ViewKey): T[] {
  const projects: readonly string[] | null = VIEWS.find(v => v.key === view)!.projects;
  return projects ? issues.filter(i => projects.includes((i.project_identifier ?? "").toUpperCase())) : issues;
}

interface Kind { project_identifier: string; labels: string[] }
const inProject = (i: { project_identifier: string }, ...ids: string[]) =>
  ids.includes((i.project_identifier ?? "").toUpperCase());

// Everything in Bot QC is a bug; elsewhere only items labelled "Bug".
export function isBug(i: Kind): boolean {
  return inProject(i, "QCRCAFIXES") || i.labels.includes("Bug");
}

export function isFeature(i: Kind): boolean {
  return inProject(i, ...PRODUCT_PROJECTS) && !isBug(i);
}

interface Progress { state_group: string; state_name: string }

export function isDone(i: Progress): boolean {
  return i.state_group === "completed" || i.state_name.toLowerCase() === "done";
}

export function isOpen(i: Progress): boolean {
  return !isDone(i) && i.state_group !== "cancelled";
}

// Whole days since `date` ended, or null if it is missing, today or later.
export function overdueDays(date: string | null): number | null {
  if (!date) return null;
  const due = new Date(date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  const diff = Math.floor((today.getTime() - due.getTime()) / 86400000);
  return diff > 0 ? diff : null;
}

// The Overdue tab. An item is in at most one of bugs/features/other; backlog may repeat it.
export function splitOverdue<T extends Kind & Progress & { due_date: string | null; cycle_end_date: string | null }>(issues: T[]) {
  const open = issues.filter(isOpen);
  const late = open.filter(i => overdueDays(i.due_date) !== null)
    .sort((a, b) => overdueDays(b.due_date)! - overdueDays(a.due_date)!);
  return {
    bugs: late.filter(i => isBug(i)),
    features: late.filter(i => isFeature(i)),
    other: late.filter(i => !isBug(i) && !isFeature(i)),
    backlog: open.filter(i => overdueDays(i.cycle_end_date) !== null)
      .sort((a, b) => Date.parse(a.cycle_end_date!) - Date.parse(b.cycle_end_date!)),
  };
}

// Meeting notes are stored as Plane items (specs/features/meeting-notes-tab). The daily email has no modules,
// so for it the title alone decides.
export function isMeetingNote(i: { name: string; modules: string[] }): boolean {
  return i.modules.some(m => m.trim().toLowerCase() === "minutes of meeting") || /\bmom\b|\bminutes of meeting\b/i.test(i.name);
}

// The Plane state decides, in the spellings people use (specs/features/deprecated-list).
export function isDeprecated(i: { state_name: string }): boolean {
  return /^(deprecat|depricat|depreciat)|^depriciated$/i.test(i.state_name.trim());
}

// ISO dates, newest first; items without one go last. Returns a new list.
export function newestFirst<K extends string, T extends Record<K, string | null>>(items: T[], field: K): T[] {
  return [...items].sort((a, b) => (b[field] ?? "").localeCompare(a[field] ?? ""));
}

export function matchesSearch(i: { project_identifier: string; sequence_id: number; name: string }, term: string): boolean {
  const wanted = term.trim().toLowerCase();
  return !wanted || `${i.project_identifier}-${i.sequence_id} ${i.name}`.toLowerCase().includes(wanted);
}

interface FilterableIssue {
  project_id: string; project_name: string; state_name: string; priority: string;
  assignees: string[]; created_by: string; cycle: string | null; modules: string[];
}

const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

export interface DashboardFilters {
  projects: string[]; createdBys: string[]; assignees: string[]; modules: string[]; cycles: string[];
  priorities: string[]; states: string[]; dateFrom: string; dateTo: string;
}

// One place for the dashboard filters, so every tab narrows the same way (specs/features/filters-all-tabs).
export function applyFilters<T extends FilterableIssue & { created_at?: string | null }>(issues: T[], f: DashboardFilters): T[] {
  let list = issues;
  if (f.projects.length)   list = list.filter(i => f.projects.includes(i.project_id));
  if (f.createdBys.length) list = list.filter(i => f.createdBys.includes(i.created_by));
  if (f.assignees.length)  list = list.filter(i => i.assignees.some(a => f.assignees.includes(a)));
  if (f.modules.length)    list = list.filter(i => i.modules.some(m => f.modules.includes(m)));
  if (f.cycles.length)     list = list.filter(i => i.cycle && f.cycles.includes(i.cycle));
  if (f.priorities.length) list = list.filter(i => f.priorities.includes(i.priority));
  if (f.states.length)     list = list.filter(i => f.states.includes(i.state_name));
  if (f.dateFrom)          list = list.filter(i => !!i.created_at && i.created_at.slice(0, 10) >= f.dateFrom);
  if (f.dateTo)            list = list.filter(i => !!i.created_at && i.created_at.slice(0, 10) <= f.dateTo);
  return list;
}

interface KnownProject { id: string; name: string; identifier?: string }

// Allowed projects of the chosen Workspace, from /api/issues `filters.projects` (specs/features/project-filter-all-projects).
export function projectsInView<T extends KnownProject>(projects: T[], view: ViewKey): T[] {
  const wanted: readonly string[] | null = VIEWS.find(v => v.key === view)!.projects;
  return wanted ? projects.filter(p => wanted.includes((p.identifier ?? "").toUpperCase())) : projects;
}

// `known` lists projects even when they have no issues; projects found in `issues` are always kept too.
export function filterChoices(issues: FilterableIssue[], known: KnownProject[] = []) {
  const priorities = new Set(issues.map(i => i.priority));
  const projects = new Map<string, string>(known.map(p => [p.id, p.name]));
  issues.forEach(i => projects.set(i.project_id, i.project_name));
  return {
    projects: Array.from(projects, ([id, name]) => ({ id, name })),
    members: unique(issues.flatMap(i => [...i.assignees, i.created_by])),
    states: unique(issues.map(i => i.state_name)),
    priorities: ["urgent", "high", "medium", "low", "none"].filter(p => priorities.has(p)),
    cycles: unique(issues.map(i => i.cycle ?? "")),
    modules: unique(issues.flatMap(i => i.modules)),
  };
}
