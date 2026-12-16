"use client";
// Insights > Clients in the Sales & Client Service view (specs/features/client-funnel).
import { useEffect, useMemo, useState } from "react";
import { buildClientView, type ClientIssue, type ClientSummary } from "@/lib/client-funnel";
import { journey, needsAttention, nextStep, untaggedRisk, type Reason } from "@/lib/client-crm"; // specs/features/client-crm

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

const REASON_LABEL: Record<Reason, (r: { maxOverdue: number; idle: number }) => string> = {
  blocked: () => "Blocked", delayed: r => `Delayed ${r.maxOverdue}d`, quiet: r => `Quiet ${r.idle}d`,
};

function ClientCard<T extends Item>({ client, items, open, kind, hrefFor, id }: {
  client: ClientSummary<T>; items: T[]; open: boolean; kind: "client" | "dropped" | "none"; hrefFor: (item: T) => string; id?: string;
}) {
  const lateDays = new Map(client.overdue.map(o => [o.issue.id, o.days]));
  const path = kind === "client" ? journey(client) : null;
  const owners = Array.from(new Set(client.open.flatMap(i => i.assignees)));
  const figures: [string, string | number][] = [
    ["Owners", owners.join(", ") || "None"], ["Open work", client.open.length], ["Overdue", client.overdue.length], ["Due today or in 7 days", client.dueSoon.length],
    ["Waiting on client", client.waiting.length], ["Urgent or high", client.urgentHigh.length], ["No owner", client.noOwner.length],
    ["No due date", client.noDue.length], ["Meeting notes", client.meetings], ["Latest update", client.lastUpdate ? date(client.lastUpdate) : "None"],
  ];
  return (
    <details className={kind === "none" ? "client-card client-risk" : "client-card"} id={id} open={open || undefined}>
      <summary>
        <span className="client-name">{client.name}</span>
        {kind === "client" && <span className="chip">{client.servicing ? "Servicing" : "Sales"}</span>}
        {kind === "client" && <span className="chip">{client.stage ? `${client.stage}${client.suggested ? " (suggested)" : ""}` : "No stage"}</span>}
        {kind === "dropped" && <span className="chip">Dropped</span>}
        {kind === "none" && <span className="chip chip-late">Risk: no client tag</span>}
        {client.overdue.length > 0 && <span className="chip chip-late">{client.overdue.length} overdue, up to {Math.max(...client.overdue.map(o => o.days))}d</span>}
        {client.dueSoon.length > 0 && <span className="chip chip-soon">{client.dueSoon.length} due soon</span>}
        {client.waiting.length > 0 && <span className="chip chip-soon">{client.waiting.length} waiting on client</span>}
      </summary>
      {kind === "none" && <p className="client-risk-note">These tickets have no <strong>Client: &lt;name&gt;</strong> label. Add one in Plane so they count under the right client.</p>}
      {path && (
        <div className="client-path">
          <ol aria-label="Where this client is">
            {path.steps.map(s => <li key={s.name} data-state={s.state} aria-current={s.state === "here" ? "step" : undefined}>{s.state === "done" ? "✓ " : ""}{s.name}</li>)}
          </ol>
          {path.servicing && <p>{path.servicing.map(s => `${s.step} ${s.count}`).join(", ")}</p>}
          <p className="next-step"><strong>Next step:</strong> {nextStep(client)}</p>
        </div>
      )}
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

export function ClientsTab<T extends Item>({ issues, status, hrefFor }: {
  issues: T[]; status: "loading" | "unavailable" | "ready"; hrefFor: (item: T) => string;
}) {
  const view = useMemo(() => buildClientView(issues), [issues]);
  const [choice, setChoice] = useState<Choice>(null);
  const [focus, setFocus] = useState<{ name: string } | null>(null); // a new object each time, so choosing the same client again scrolls again
  const [showAll, setShowAll] = useState(false);
  const attention = useMemo(() => needsAttention(view.clients, new Date()), [view]);
  const risk = untaggedRisk(view.unmatched);
  const cardId = (name: string) => `client-${encodeURIComponent(name)}`;
  useEffect(() => { if (focus) document.getElementById(cardId(focus.name))?.scrollIntoView({ block: "start" }); }, [focus]);
  const openClient = (name: string) => { setChoice(null); setFocus({ name }); };

  // Modules decide who is a servicing client and what is a meeting note, so nothing is grouped without them.
  if (status !== "ready") {
    return <p className="client-note" role="status">{status === "loading" ? "Loading module data…" : "Module data is unavailable, so clients cannot be grouped. Press Refresh to try again."}</p>;
  }
  if (!view.clients.length && !view.dropped.length && !view.unmatched) return <p className="client-note">No clients to show.</p>;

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
      <section className="attention" aria-labelledby="attention-title">
        <h2 id="attention-title">Needs attention today ({attention.length + (risk ? 1 : 0)})</h2>
        <p>Clients that are delayed, blocked or quiet for more than 5 days: the same rules as the daily client email.</p>
        {attention.length === 0 && !risk && <p className="client-note">No client needs attention today.</p>}
        <ul>
          {risk && (
            <li>
              <button type="button" className="attention-risk" onClick={() => openClient(risk.name)}>
                <span className="client-name">{risk.name}</span>
                <span className="chip chip-late">Untagged</span>
                <span className="attention-next">{risk.open} open {risk.open === 1 ? "ticket has" : "tickets have"} no client tag{risk.overdue ? `, ${risk.overdue} overdue` : ""}</span>
              </button>
            </li>
          )}
          {(showAll ? attention : attention.slice(0, 10)).map(r => (
            <li key={r.name}>
              <button type="button" onClick={() => openClient(r.name)}>
                <span className="client-name">{r.name}</span>
                <span className="chip">{r.servicing ? "Servicing" : r.stage ?? "No stage"}</span>
                {r.reasons.map(reason => <span key={reason} className={`chip ${reason === "quiet" ? "chip-soon" : "chip-late"}`}>{REASON_LABEL[reason](r)}</span>)}
                <span className="attention-next">{r.next}{r.owners.length ? `, owner ${r.owners.join(", ")}` : ", no owner"}</span>
              </button>
            </li>
          ))}
        </ul>
        {attention.length > 10 && <button type="button" className="attention-more" onClick={() => setShowAll(s => !s)}>{showAll ? "Show top 10" : `Show all ${attention.length}`}</button>}
      </section>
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
      {!choice && view.unmatched && <ClientCard key={`others|${focus?.name === view.unmatched.name}`} id={cardId(view.unmatched.name)} client={view.unmatched} items={view.unmatched.items} open={focus?.name === view.unmatched.name} kind="none" hrefFor={hrefFor} />}
      {shown.length === 0 && <p className="client-note">No clients here.</p>}
      {shown.map(c => (
        // The key resets open or closed when the funnel choice changes.
        <ClientCard key={`${c.name}|${choice?.funnel}|${choice?.step}|${focus?.name === c.name}`} client={c} kind="client" hrefFor={hrefFor} id={cardId(c.name)}
          open={choice?.funnel === "service" || focus?.name === c.name} items={choice?.funnel === "service" ? c.items.filter(i => counted.has(i.id)) : c.items} />
      ))}

      {!choice && view.dropped.map(c => <ClientCard key={c.name} client={c} items={c.items} open={false} kind="dropped" hrefFor={hrefFor} />)}
    </div>
  );
}
