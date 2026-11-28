// The dashboard's "Workspace" choices. A view only narrows what is shown; it is not access control.
export const VIEWS = [
  { key: "all",     label: "All",                    projects: null },
  { key: "sales",   label: "Sales & Client Service", projects: ["CLIENTPROJ"] },
  { key: "bugs",    label: "Bugs",                   projects: ["QCRCAFIXES"] },
  { key: "product", label: "Product & Development",  projects: ["AGENTWORKS", "PLATFORMEN"] },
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
  return inProject(i, "AGENTWORKS", "PLATFORMEN") && !isBug(i);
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

interface FilterableIssue {
  project_id: string; project_name: string; state_name: string; priority: string;
  assignees: string[]; created_by: string; cycle: string | null; modules: string[];
}

const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

export function filterChoices(issues: FilterableIssue[]) {
  const priorities = new Set(issues.map(i => i.priority));
  return {
    projects: Array.from(new Map(issues.map(i => [i.project_id, i.project_name])), ([id, name]) => ({ id, name })),
    members: unique(issues.flatMap(i => [...i.assignees, i.created_by])),
    states: unique(issues.map(i => i.state_name)),
    priorities: ["urgent", "high", "medium", "low", "none"].filter(p => priorities.has(p)),
    cycles: unique(issues.map(i => i.cycle ?? "")),
    modules: unique(issues.flatMap(i => i.modules)),
  };
}
