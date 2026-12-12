/* eslint-disable @typescript-eslint/no-explicit-any */
// Reads what the weekly and client reports need from Plane. Read only.
import type { PlaneClient } from "./plane-client";
import { allowedProjects } from "./project-allowlist";
import { clientOf, type ListedClient } from "./client-funnel";

const arr = (data: any): any[] => data?.results ?? (Array.isArray(data) ? data : []);

export interface Loaded {
  id: string; key: string; project_id: string; project_identifier: string; project_name: string;
  name: string; state_name: string; state_group: string; priority: string;
  assignees: string[]; labels: string[]; modules: string[];
  created_at: string | null; completed_at: string | null; target_date: string | null; due_date: string | null; updated_at: string | null;
  client: string | null; client_confirmed: boolean;
}
export type Members = Record<string, { email: string; name: string }>;

export async function loadWorkspace(client: PlaneClient, ws: string, o: {
  allow: string | undefined;
  only?: readonly string[];       // keep these project identifiers only
  withModules?: boolean;          // one extra read per module: only for the Sales project
  listed?: ListedClient[];        // set: read client names from titles and labels
}): Promise<{ members: Members; items: Loaded[] }> {
  const members: Members = {};
  for (const m of arr(await client.listWorkspaceMembers(ws))) {
    const mem = m.member ?? m;
    if (mem?.id && mem?.email) {
      members[mem.id] = { email: mem.email, name: mem.display_name ?? (`${mem.first_name ?? ""} ${mem.last_name ?? ""}`.trim() || mem.email) };
    }
  }

  let projects = allowedProjects(arr(await client.listProjects(ws)), o.allow);
  if (o.only) projects = projects.filter((p: any) => o.only!.includes(String(p.identifier).toUpperCase()));

  const items: Loaded[] = [];
  for (const project of projects) {
    const [issues, states, labels] = await Promise.all([
      client.listIssues(ws, project.id).then(arr),
      client.listStates(ws, project.id).then(arr),
      client.listLabels(ws, project.id).then(arr),
    ]);
    const stateOf = Object.fromEntries(states.map((s: any) => [s.id, s]));
    const labelOf = Object.fromEntries(labels.map((l: any) => [l.id, l.name]));

    // A failed module read throws: a report with wrong "servicing" or "note" flags must not be sent.
    const modulesOf: Record<string, string[]> = {};
    if (o.withModules) {
      for (const mod of arr(await client.listModules(ws, project.id))) {
        for (const mi of arr(await client.listModuleIssues(ws, project.id, mod.id))) {
          const iid = mi.id ?? mi.issue ?? mi.issue_id;
          if (iid) (modulesOf[iid] ??= []).includes(mod.name) || modulesOf[iid].push(mod.name);
        }
      }
    }

    for (const issue of issues) {
      const state = stateOf[issue.state] ?? {};
      const labelNames: string[] = (issue.labels ?? issue.label_ids ?? []).map((id: string) => labelOf[id]).filter(Boolean);
      const found = o.listed ? clientOf(issue.name ?? "", o.listed, labelNames) : null;
      items.push({
        id: issue.id, key: `${project.identifier}-${issue.sequence_id}`,
        project_id: project.id, project_identifier: project.identifier, project_name: project.name,
        name: issue.name ?? "", state_name: state.name ?? "—", state_group: state.group ?? "", priority: issue.priority ?? "none",
        assignees: issue.assignees ?? [], labels: labelNames, modules: modulesOf[issue.id] ?? [],
        created_at: issue.created_at ?? null, completed_at: issue.completed_at ?? null,
        target_date: issue.target_date ?? null, due_date: issue.target_date ?? null, updated_at: issue.updated_at ?? null,
        client: found?.name ?? null, client_confirmed: found?.confirmed ?? false,
      });
    }
  }
  return { members, items };
}
