"use client";
// Insights > Clients in the Sales & Client Service view (specs/features/client-funnel).
import { useMemo, useState } from "react";
import { buildClientView, type ClientIssue, type ClientSummary } from "@/lib/client-funnel";

type Item = ClientIssue & { id: string; sequence_id: number; project_identifier: string };
type Choice = { funnel: "sales" | "service"; step: string } | null;

const date = (value: string) => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

function Funnel({ title, note, rows, chosen, onChoose }: {
  title: string; note: string; rows: { step: string; count: number }[]; chosen: string | null; onChoose: (step: string) => void;
}) {
  const most = Math.max(1, ...rows.map(r => r.count));
  return (
    <section className="funnel">
      <h2>{title}</h2>
      <p>{note}</p>
      {rows.map(({ step, count }) => (
        <button key={step} type="button" className="funnel-step" aria-pressed={chosen === step} onClick={() => onChoose(step)}>
          <span className="funnel-bar" style={{ width: `${(count / most) * 100}%` }} aria-hidden="true" />
          <span>{step}</span>
          <strong>{count}</strong>
        </button>
      ))}
    </section>
  );
}

function ClientCard<T extends Item>({ client, items, open, kind, hrefFor }: {
  client: ClientSummary<T>; items: T[]; open: boolean; kind: "client" | "dropped" | "none"; hrefFor: (item: T) => string;
}) {
  const lateDays = new Map(client.overdue.map(o => [o.issue.id, o.days]));
  const figures: [string, string | number][] = [
    ["Open work", client.open.length], ["Overdue", client.overdue.length], ["Due today or in 7 days", client.dueSoon.length],
    ["Waiting on client", client.waiting.length], ["Urgent or high", client.urgentHigh.length], ["No owner", client.noOwner.length],
    ["No due date", client.noDue.length], ["Meeting notes", client.meetings], ["Latest update", client.lastUpdate ? date(client.lastUpdate) : "None"],
  ];
  return (
    <details className="client-card" open={open || undefined}>
      <summary>
        <span className="client-name">{client.name}</span>
        {kind === "client" && <span className="chip">{client.servicing ? "Servicing" : "Sales"}</span>}
        {kind === "client" && <span className="chip">{client.stage ? `${client.stage}${client.suggested ? " (suggested)" : ""}` : "No stage"}</span>}
        {kind === "dropped" && <span className="chip">Dropped</span>}
        {kind !== "none" && !client.confirmed && <span className="chip">Unconfirmed</span>}
        {client.overdue.length > 0 && <span className="chip chip-late">{client.overdue.length} overdue, up to {Math.max(...client.overdue.map(o => o.days))}d</span>}
        {client.dueSoon.length > 0 && <span className="chip chip-soon">{client.dueSoon.length} due soon</span>}
        {client.waiting.length > 0 && <span className="chip chip-soon">{client.waiting.length} waiting on client</span>}
      </summary>
      <dl className="client-figures">
        {figures.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <ul className="client-items">
        {items.map(item => (
          <li key={item.id}>
            <a href={hrefFor(item)} target="_blank" rel="noopener noreferrer">{item.project_identifier}-{item.sequence_id} {item.name}</a>
            <span>
              {item.state_name}
              {item.due_date && `, due ${date(item.due_date)}`}
              {lateDays.has(item.id) && <strong className="late">, {lateDays.get(item.id)}d overdue</strong>}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function ClientsTab<T extends Item>({ issues, status, hrefFor, listSet = true }: {
  issues: T[]; status: "loading" | "unavailable" | "ready"; hrefFor: (item: T) => string; listSet?: boolean;
}) {
  const view = useMemo(() => buildClientView(issues), [issues]);
  const [choice, setChoice] = useState<Choice>(null);

  // Modules decide who is a servicing client and what is a meeting note, so nothing is grouped without them.
  if (status !== "ready") {
    return <p className="client-note" role="status">{status === "loading" ? "Loading module data…" : "Module data is unavailable, so clients cannot be grouped. Press Refresh to try again."}</p>;
  }
  const notice = listSet ? null : <p className="client-note" role="note">No client list is set (PLANE_CLIENTS in Render), so names are only guessed from titles that contain {"<>"} or MOM.</p>;
  if (!view.clients.length && !view.dropped.length && !view.unmatched) return <>{notice}<p className="client-note">No clients to show.</p></>;

  const choose = (funnel: "sales" | "service") => (step: string) =>
    setChoice(current => (current?.funnel === funnel && current.step === step ? null : { funnel, step }));
  const counted = new Set(choice?.funnel === "service" ? view.serviceFunnel.find(s => s.step === choice.step)!.items.map(i => i.id) : []);
  const shown = view.clients.filter(c => {
    if (!choice) return true;
    if (choice.funnel === "sales") return !c.servicing && (c.stage ?? "No stage") === choice.step;
    return c.items.some(i => counted.has(i.id));
  });

  return (
    <div>
      {notice}
      <div className="funnels">
        <Funnel title="Sales funnel" note="Sales clients, each at its furthest stage. Stages from titles are marked suggested."
          rows={view.salesFunnel.map(s => ({ step: s.stage, count: s.clients.length }))}
          chosen={choice?.funnel === "sales" ? choice.step : null} onChoose={choose("sales")} />
        <Funnel title="Servicing funnel" note="All work items of servicing clients, except meeting notes."
          rows={view.serviceFunnel.map(s => ({ step: s.step, count: s.items.length }))}
          chosen={choice?.funnel === "service" ? choice.step : null} onChoose={choose("service")} />
      </div>

      <div className="client-heading">
        <h2 aria-live="polite">{choice ? `${shown.length} ${shown.length === 1 ? "client" : "clients"}: ${choice.step}` : `Clients (${shown.length})`}</h2>
        {choice && <button type="button" onClick={() => setChoice(null)}>Show all</button>}
      </div>
      {shown.length === 0 && <p className="client-note">No clients here.</p>}
      {shown.map(c => (
        // The key resets open or closed when the funnel choice changes.
        <ClientCard key={`${c.name}|${choice?.funnel}|${choice?.step}`} client={c} kind="client" hrefFor={hrefFor}
          open={choice?.funnel === "service"} items={choice?.funnel === "service" ? c.items.filter(i => counted.has(i.id)) : c.items} />
      ))}

      {!choice && view.dropped.map(c => <ClientCard key={c.name} client={c} items={c.items} open={false} kind="dropped" hrefFor={hrefFor} />)}
      {!choice && view.unmatched && <ClientCard client={view.unmatched} items={view.unmatched.items} open={false} kind="none" hrefFor={hrefFor} />}
    </div>
  );
}
