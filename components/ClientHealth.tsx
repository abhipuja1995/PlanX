"use client";
// Insights > Client health (specs/features/client-health). The server decides who gets this data.
import { useCallback, useEffect, useState } from "react";
import { HEALTH, MEASURE, type ClientHealthSummary, type Health, type HealthData } from "@/lib/client-health";

const count = (n: number) => n.toLocaleString("en-IN");
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const points = (actual: number, benchmark: number) => { const d = Math.round((actual - benchmark) * 100) / 100; return `${d > 0 ? "+" : ""}${d} pts`; };

function Badge({ health, number }: { health: Health; number?: number }) {
  return <span className={`health health-${health.toLowerCase().replace(" ", "-")}${number === 0 ? " health-zero" : ""}`}>{number === undefined ? health : `${number} ${health}`}</span>;
}

function Overview({ clients, onPick }: { clients: ClientHealthSummary[]; onPick: (name: string) => void }) {
  return (
    // Focusable, so a keyboard can scroll the table sideways on a narrow screen.
    <div className="table-scroll" role="region" aria-label="Health of all clients" tabIndex={0}>
      <table className="health-table">
        <thead><tr><th scope="col">Client</th><th scope="col">Allocated LANs</th><th scope="col">Health of product lines</th><th scope="col">Latest comment</th></tr></thead>
        <tbody>
          {clients.map(c => (
            <tr key={c.name}>
              <th scope="row">
                <button type="button" className="health-link" onClick={() => onPick(c.name)}>{c.name}</button>
                {!c.inList && <span className="chip">Not in client list</span>}
              </th>
              <td>{c.lines.length ? count(c.lans) : "No allocation"}</td>
              <td><div className="health-counts">{HEALTH.map(h => <Badge key={h} health={h} number={c.counts[h]} />)}</div></td>
              <td>{c.comments[0] ? <><span className="health-comment">{c.comments[0].text}</span><small>{day(c.comments[0].date)}{c.comments[0].lender && `, ${c.comments[0].lender}`}</small></> : "None"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OneClient({ client }: { client: ClientHealthSummary }) {
  return (
    <>
      <h3 className="health-title">Products and allocation</h3>
      {client.lines.length === 0 ? <p className="client-note">No allocation for this client yet.</p> : (
        <div className="table-scroll" role="region" aria-label="Products and allocation" tabIndex={0}>
          <table className="health-table">
            <thead><tr>{["Product", "Stage", "Segment", "Allocated LANs", "Measure", "Benchmark", "Actual", "Difference", "Health", "As of"].map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>
              {client.lines.map(l => (
                <tr key={`${l.product}|${l.stage}|${l.segment}`}>
                  <th scope="row">{l.product}</th><td>{l.stage}</td><td>{l.segment || "—"}</td><td>{count(l.lans)}</td><td>{MEASURE[l.stage]}</td>
                  <td>{l.benchmark}%</td><td>{l.actual === null ? "—" : `${l.actual}%`}</td><td>{l.actual === null ? "—" : points(l.actual, l.benchmark)}</td>
                  <td><Badge health={l.health} /></td><td>{day(l.asOf)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <h3 className="health-title">Lender comments</h3>
      {client.comments.length === 0 ? <p className="client-note">No comments for this client yet.</p> : (
        <ul className="client-card client-items">
          {client.comments.map((c, i) => (
            <li key={`${c.date}|${i}`} className="health-note">
              <p>{c.text}</p>
              <span>{day(c.date)}{c.product && `, ${c.product}`}</span>
              <span>Lender: {c.lender || "not given"}</span>
              <span>Our owner: {c.owner || "not given"}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function ClientHealth() {
  const [data, setData] = useState<HealthData | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [picked, setPicked] = useState(""); // "" means all clients

  const load = useCallback(async (refresh: boolean) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/client-health${refresh ? "?refresh=1" : ""}`, { cache: "no-store" });
      const body = await res.json(); // an expired sign-in returns a page, not JSON, and lands in catch
      if (!res.ok) {
        setData(null); // never leave old figures on screen as if they were current
        setProblem(body.missing ? `${body.error} Missing server settings: ${body.missing.join(", ")}.` : body.error);
      } else {
        setData(body);
        setProblem(null);
      }
    } catch {
      setData(null);
      setProblem("Client health could not be loaded. Reload the page and sign in again.");
    }
    setBusy(false);
  }, []);

  useEffect(() => { load(false); }, [load]);

  const names = data ? Array.from(new Set([...data.clientList, ...data.clients.map(c => c.name)])).sort((a, b) => a.localeCompare(b)) : [];
  const chosen = data?.clients.find(c => c.name === picked);

  return (
    <div>
      <div className="client-heading health-bar">
        <label>
          Client name
          <select value={picked} onChange={e => setPicked(e.target.value)} disabled={!data}>
            <option value="">All clients</option>
            {names.map(name => <option key={name} value={name}>{name}{data!.clientList.includes(name) ? "" : " (not in client list)"}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => load(true)} disabled={busy}>{busy ? "Reading the sheet…" : "Refresh sheet"}</button>
      </div>

      {problem && <p className="client-note" role="alert">{problem}</p>}
      {busy && !data && !problem && <p className="client-note" role="status">Reading the sheet…</p>}
      {data && (
        <>
          {data.skipped.length > 0 && (
            <p className="health-warning" role="status">
              {data.skipped.length} sheet {data.skipped.length === 1 ? "row was" : "rows were"} left out because a value is missing or unreadable:{" "}
              {data.skipped.map(s => `${s.tab} row ${s.row}`).join(", ")}.
            </p>
          )}
          {picked === "" ? (
            data.clients.length ? <Overview clients={data.clients} onPick={setPicked} /> : <p className="client-note">The sheet has no usable rows yet.</p>
          ) : chosen ? <OneClient client={chosen} /> : <p className="client-note">No allocation or comments for this client yet.</p>}
          <p className="health-read">Sheet read at {new Date(data.readAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}.</p>
        </>
      )}
    </div>
  );
}
