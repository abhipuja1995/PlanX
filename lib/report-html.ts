// The bodies of the weekly and client report emails. Plain HTML tables: bars are cells, no images, no scripts.
import { esc } from "./mail-kit";
import { change, type buildWeekly } from "./report-math";
import type { clientReport, clientAlert } from "./client-report";

export type WeeklyModel = ReturnType<typeof buildWeekly>;
export type ClientModel = ReturnType<typeof clientReport>;
export interface LateItem { key: string; name: string; url: string; days: number }

const dmy = (ms: number) => new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const td = "padding:8px 12px;border-bottom:1px solid #f1f5f9;font-size:13px;color:#1e293b";
const th = "text-align:left;padding:8px 12px;font-size:11px;font-weight:700;color:#64748b;border-bottom:2px solid #e2e8f0;white-space:nowrap";
const h2 = (text: string) => `<h2 style="margin:28px 0 10px;font-size:15px;color:#0f172a">${esc(text)}</h2>`;
const table = (head: string[], rows: string) =>
  `<div style="overflow-x:auto;border:1px solid #e2e8f0;border-radius:8px"><table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><thead><tr style="background:#f8fafc">${head.map(h => `<th style="${th}">${h}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;

function bar(value: number, max: number, color: string) {
  const width = max > 0 ? Math.round((value / max) * 100) : 0;
  return `<table width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:0;width:70%"><div style="background:${color};height:10px;border-radius:3px;width:${width}%;min-width:${value > 0 ? 3 : 0}px"></div></td><td style="padding:0 0 0 6px;font-size:12px;color:#475569;white-space:nowrap">${value}</td></tr></table>`;
}

function shell(opts: { sub: string; greeting?: string; body: string; planeUrl: string }) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nirmaan</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Inter','Segoe UI',sans-serif">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table width="660" cellpadding="0" cellspacing="0" style="max-width:660px;width:100%">
  <tr><td style="background:#0f172a;border-radius:12px 12px 0 0;padding:24px 32px">
    <div style="font-size:22px;font-weight:800;color:#60a5fa;letter-spacing:-0.5px">Nirmaan</div>
    <div style="font-size:12px;color:#94a3b8;margin-top:4px">${esc(opts.sub)}</div>
  </td></tr>
  <tr><td style="background:#ffffff;padding:28px 32px">
    ${opts.greeting ? `<p style="margin:0 0 8px;font-size:15px;color:#0f172a">Hi <strong>${esc(opts.greeting)}</strong>,</p>` : ""}
    ${opts.body}
  </td></tr>
  <tr><td style="background:#f8fafc;border-radius:0 0 12px 12px;padding:16px 32px;border-top:1px solid #e2e8f0">
    <p style="margin:0;font-size:12px;color:#94a3b8">An automated report from <strong>Nirmaan</strong>. <a href="${esc(opts.planeUrl)}" style="color:#3b82f6;text-decoration:none">Open Workspace →</a></p>
  </td></tr>
</table></td></tr></table></body></html>`;
}

// ── Weekly report ──────────────────────────────────────────────────────────
export const weeklySubject = (m: WeeklyModel) => `📊 Weekly report: ${m.week.closed} closed, ${m.week.overdue} overdue — week of ${dmy(m.win.week.start)}`;

function compare(title: string, now: string, before: string, a: WeeklyModel["week"], b: WeeklyModel["week"]) {
  const rows: [string, number, number, boolean][] = [
    ["Created", a.created, b.created, false], ["Closed", a.closed, b.closed, false],
    ["Open at the end", a.open, b.open, true], ["Overdue at the end", a.overdue, b.overdue, true],
  ];
  const cells = rows.map(([label, cur, prev, lowerIsBetter]) => {
    const c = change(cur, prev);
    const color = c.diff === 0 ? "#64748b" : (c.diff > 0) === lowerIsBetter ? "#ef4444" : "#16a34a";
    return `<tr><td style="${td}">${label}</td><td style="${td};font-weight:700">${cur}</td><td style="${td}">${prev}</td><td style="${td};color:${color};font-weight:600">${c.diff > 0 ? "+" : ""}${c.diff} (${c.pct})</td></tr>`;
  }).join("");
  return `${h2(title)}${table(["", esc(now), esc(before), "Change"], cells)}`;
}

export function weeklyHtml(m: WeeklyModel, names: Record<string, string>, reader: { id: string; name: string; late: LateItem[] } | null, planeUrl: string) {
  const w = m.win;
  const range = `${dmy(w.week.start)} to ${dmy(w.week.end - 1)}`;
  const maxDay = Math.max(1, ...m.daily.map(d => Math.max(d.created, d.closed)));
  const days = m.daily.map(d => `<tr><td style="${td};width:48px">${d.label}</td><td style="${td}">${bar(d.created, maxDay, "#3b82f6")}</td><td style="${td}">${bar(d.closed, maxDay, "#16a34a")}</td></tr>`).join("");

  const maxOf = (k: "assigned" | "open" | "delayed" | "closed") => Math.max(1, ...m.people.map(p => p[k]));
  const rows = m.people.map(p => {
    const own = reader?.id === p.id;
    return `<tr style="${own ? "background:#eff6ff" : ""}"><td style="${td};white-space:nowrap">${esc(names[p.id] ?? "Unknown")}${own ? " (you)" : ""}</td>`
      + `<td style="${td}">${bar(p.assigned, maxOf("assigned"), "#64748b")}</td><td style="${td}">${bar(p.open, maxOf("open"), "#3b82f6")}</td>`
      + `<td style="${td}">${bar(p.delayed, maxOf("delayed"), "#ef4444")}</td><td style="${td}">${bar(p.closed, maxOf("closed"), "#16a34a")}</td></tr>`;
  }).join("");

  const mine = reader?.late.length
    ? `${h2("Your overdue items")}<ul style="margin:0;padding-left:18px">${reader.late.map(i =>
        `<li style="margin:6px 0;font-size:13px;color:#1e293b"><a href="${esc(i.url)}" style="color:#3b82f6;font-weight:700;text-decoration:none;font-family:monospace;font-size:12px">${esc(i.key)}</a> ${esc(i.name)} <span style="color:#ef4444;font-size:12px">— ${i.days}d overdue</span></li>`).join("")}</ul>`
    : "";

  const body = `<p style="margin:0 0 4px;font-size:14px;color:#475569;line-height:1.6">The team's week, ${esc(range)}: <strong>${m.week.closed} closed</strong>, <strong>${m.week.created} created</strong>, <strong style="color:#ef4444">${m.week.overdue} overdue</strong> at the end of the week.</p>`
    + compare("This week against last week", "This week", "Last week", m.week, m.prevWeek)
    + compare("Month to date against last month to date", "Month to date", "Last month to date", m.mtd, m.lastMtd)
    + `${h2("Created and closed, day by day")}${table(["Day", "Created", "Closed"], days)}`
    + `${h2("Everyone's tasks")}${table(["Person", "Assigned", "Open", "Delayed", "Closed this week"], rows)}`
    + mine;
  return shell({ sub: `Weekly report · ${range}`, greeting: reader?.name, body, planeUrl });
}

// ── Client report ──────────────────────────────────────────────────────────
export const clientSubject = (m: ClientModel, date: number) =>
  `Client report: ${m.totals.clients} clients, ${m.totals.overdue} overdue, ${m.totals.waiting} waiting on client — ${dmy(date)}`;

export function clientHtml(m: ClientModel, opts: { listSet: boolean; date: number; planeUrl: string }) {
  const chip = (label: string, value: number, color: string) =>
    `<span style="display:inline-block;margin:2px 6px 2px 0;padding:2px 8px;border-radius:9999px;font-size:11px;font-weight:600;background:#f1f5f9;color:${value ? color : "#94a3b8"}">${esc(label)} ${value}</span>`;
  const blocks = m.clients.map(c => {
    const late = c.overdue.slice(0, 5).map(o => `${esc(o.key)} (${o.days}d)`).join(", ");
    return `<tr><td style="${td}"><strong>${esc(c.name)}</strong> <span style="color:#64748b;font-size:12px">${c.stage ? esc(c.stage) + (c.suggested ? " (suggested)" : "") : "No stage"}</span><br>`
      + `${chip("Open", c.open, "#1e293b")}${chip("Overdue", c.overdue.length, "#ef4444")}${chip("Due in 7 days", c.dueSoon, "#f97316")}${chip("Waiting on client", c.waiting, "#a16207")}${chip("Urgent or high", c.urgentHigh, "#ef4444")}${chip("Closed in 7 days", c.closed7, "#16a34a")}`
      + `${late ? `<div style="margin-top:4px;font-size:12px;color:#ef4444">Overdue: ${late}${c.overdue.length > 5 ? ", …" : ""}</div>` : ""}`
      + `<div style="margin-top:2px;font-size:11px;color:#94a3b8">Last update ${c.lastUpdate ? esc(dmy(Date.parse(c.lastUpdate))) : "—"}</div></td></tr>`;
  }).join("");

  const sales = m.salesFunnel.map(s => `<tr><td style="${td};white-space:nowrap">${esc(s.stage)}</td><td style="${td}">${s.clients.length ? s.clients.map(esc).join(", ") : "—"}</td></tr>`).join("");
  const service = m.serviceFunnel.map(s => `<tr><td style="${td}">${esc(s.step)}</td><td style="${td};font-weight:700">${s.count}</td></tr>`).join("");
  const lone = m.nameless.count
    ? `${h2(`Items with no client name (${m.nameless.count})`)}<ul style="margin:0;padding-left:18px">${m.nameless.oldest.map(i => `<li style="margin:4px 0;font-size:13px"><span style="font-family:monospace;color:#3b82f6;font-size:12px">${esc(i.key)}</span> ${esc(i.name)}</li>`).join("")}</ul>`
    : "";

  const body = (opts.listSet ? "" : `<p style="margin:0 0 12px;padding:8px 12px;background:#fef3c7;border-radius:6px;font-size:12px;color:#92400e">No client list is set, so only clients named by a Client label or a title with <> are shown.</p>`)
    + `<p style="margin:0 0 4px;font-size:14px;color:#475569;line-height:1.6"><strong>${m.totals.clients} clients</strong>: ${m.totals.overdue} overdue items and ${m.totals.waiting} waiting on the client.</p>`
    + `${h2("Clients")}${m.clients.length ? table(["Client"], blocks) : "<p style=\"font-size:13px;color:#64748b\">No clients to show.</p>"}`
    + `${h2("Sales funnel")}${table(["Stage", "Clients"], sales)}`
    + `${h2("Service requests")}${table(["Step", "Items"], service)}`
    + lone;
  return shell({ sub: `Client report · ${dmy(opts.date)}`, body, planeUrl: opts.planeUrl });
}

// ── Daily client alert (specs/features/client-daily-alert) ─────────────────
export type AlertModel = ReturnType<typeof clientAlert>;

export const alertSubject = (m: AlertModel, date: number) =>
  `Client alert: ${m.totals.clients} ${m.totals.clients === 1 ? "client needs" : "clients need"} action (${m.totals.delayed} delayed, ${m.totals.quiet} quiet, ${m.totals.blocked} blocked) — ${dmy(date)}`;

export function alertHtml(m: AlertModel, opts: { date: number; planeUrl: string }) {
  const items = (color: string, label: string, list: { key: string; name: string; days?: number }[]) => list.length
    ? `<div style="margin-top:4px;font-size:12px;color:${color}"><strong>${esc(label)}</strong><br>${list.slice(0, 5).map(i => `<span style="font-family:monospace">${esc(i.key)}</span> ${esc(i.name)}${i.days ? ` (${i.days}d late)` : ""}`).join("<br>")}${list.length > 5 ? `<br>+ ${list.length - 5} more` : ""}</div>`
    : "";
  const rows = m.clients.map(c => {
    const why = [c.blocked.length ? "Blocked" : "", c.delayed.length ? "Delayed" : "", c.quiet !== null ? `No update for ${c.quiet} days` : ""].filter(Boolean).join(" · ");
    return `<tr><td style="${td}"><strong>${esc(c.name)}</strong> <span style="color:#64748b;font-size:12px">${c.stage ? esc(c.stage) + (c.suggested ? " (suggested)" : "") : "No stage"}</span>`
      + `<div style="margin-top:2px;font-size:12px;font-weight:600;color:#ef4444">${esc(why)}</div>`
      + items("#a16207", "Blocking go-live", c.blocked) + items("#ef4444", "Overdue", c.delayed)
      + `<div style="margin-top:4px;font-size:11px;color:#94a3b8">Last update ${c.lastUpdate ? esc(dmy(Date.parse(c.lastUpdate))) : "—"}</div></td></tr>`;
  }).join("");
  const body = `<p style="margin:0 0 4px;font-size:14px;color:#475569;line-height:1.6"><strong>${m.totals.clients} ${m.totals.clients === 1 ? "client needs" : "clients need"} action</strong>: ${m.totals.blocked} blocked, ${m.totals.delayed} delayed, ${m.totals.quiet} with no update for more than 5 days.</p>`
    + `${h2("Clients")}${table(["Client"], rows)}`;
  return shell({ sub: `Client alert · ${dmy(opts.date)}`, body, planeUrl: opts.planeUrl });
}
