"use client";
// The MOM and Deprecated tabs (specs/features/meeting-notes-tab, specs/features/deprecated-list).
import { useState } from "react";
import { matchesSearch, newestFirst } from "@/lib/dashboard-views";

interface Item {
  id: string; sequence_id: number; project_identifier: string; project_name: string; name: string; client: string | null;
  state_name: string; created_by: string; assignees: string[]; created_at: string; updated_at: string | null;
}

const date = (value: string | null) => (value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");

const LISTS = {
  mom: {
    label: "Meeting notes", sortBy: "created_at", search: false, empty: "No meeting notes in this workspace.",
    columns: [
      ["Client", (i: Item) => i.client ?? "—"], ["Project", (i: Item) => i.project_name], ["State", (i: Item) => i.state_name],
      ["Created by", (i: Item) => i.created_by || "—"], ["Created", (i: Item) => date(i.created_at)],
    ],
  },
  deprecated: {
    label: "Deprecated tickets", sortBy: "updated_at", search: true, empty: "No deprecated tickets in this workspace.",
    columns: [
      ["Project", (i: Item) => i.project_name], ["Created by", (i: Item) => i.created_by || "—"], ["Assignee", (i: Item) => i.assignees.join(", ") || "—"],
      ["Created", (i: Item) => date(i.created_at)], ["Last updated", (i: Item) => date(i.updated_at)],
    ],
  },
} as const;

export function RecordList<T extends Item>({ kind, items, hrefFor, note }: {
  kind: keyof typeof LISTS; items: T[]; hrefFor: (item: T) => string; note?: string | null;
}) {
  const { label, sortBy, search, empty, columns } = LISTS[kind];
  const [term, setTerm] = useState("");
  const shown = newestFirst<"created_at" | "updated_at", T>(items, sortBy).filter(i => matchesSearch(i, term));

  return (
    <div>
      {note && <p className="health-warning" role="status">{note}</p>}
      <div className="client-heading health-bar">
        <h2 aria-live="polite">{label} ({shown.length}{term.trim() ? ` of ${items.length}` : ""})</h2>
        {search && items.length > 0 && (
          <label>
            Search
            <input type="search" value={term} onChange={e => setTerm(e.target.value)} placeholder="Ticket key or title" />
          </label>
        )}
      </div>
      {shown.length === 0 ? <p className="client-note">{items.length ? "No ticket matches your search." : empty}</p> : (
        // Focusable, so a keyboard can scroll the table sideways on a narrow screen.
        <div className="table-scroll" role="region" aria-label={label} tabIndex={0}>
          <table className="health-table">
            <thead><tr><th scope="col">Ticket</th>{columns.map(([title]) => <th key={title} scope="col">{title}</th>)}</tr></thead>
            <tbody>
              {shown.map(item => (
                <tr key={item.id}>
                  <th scope="row" className="record-title">
                    <a href={hrefFor(item)} target="_blank" rel="noopener noreferrer">{item.project_identifier}-{item.sequence_id} {item.name}</a>
                  </th>
                  {columns.map(([title, value]) => <td key={title}>{value(item)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
