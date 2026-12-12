/* eslint-disable @typescript-eslint/no-explicit-any */
// The Friday client report for Sales & Client Service (specs/features/client-report). Same secret header as /api/mailer.
import { NextResponse } from "next/server";
import { PlaneClient } from "@/lib/plane-client";
import { VIEWS } from "@/lib/dashboard-views";
import { parseClients } from "@/lib/client-funnel";
import { clientReport } from "@/lib/client-report";
import { loadWorkspace } from "@/lib/plane-load";
import { clientHtml, clientSubject } from "@/lib/report-html";
import { isAuthorized, brevoKeyOk, mailConfig, parseRecipients, plan, sendInBackground, CatchupError, type MailJob } from "@/lib/mail-kit";

const WS = process.env.PLANE_WORKSPACE_SLUG!;
const PLANE_BASE = process.env.PLANE_BASE_URL ?? "https://nirmaan.credresolve.com";
const client = new PlaneClient(process.env.PLANE_API_KEY!, process.env.PLANE_BASE_URL!);
const SALES_PROJECTS = VIEWS.find(v => v.key === "sales")!.projects!;

export async function GET(req: Request) {
  if (!isAuthorized(req.headers.get("authorization"))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const dry = searchParams.get("dry") === "1";
  const catchup = searchParams.get("catchup") === "1";
  const cfg = mailConfig();
  if (!dry && !brevoKeyOk(cfg.brevoKey)) {
    console.error("[client-report] BREVO_API_KEY is missing or has a line break or NUL. Paste the key again as one line.");
    return NextResponse.json({ error: "Client report failed. See the server log." }, { status: 500 });
  }

  try {
    const listed = parseClients(process.env.PLANE_CLIENTS);
    const { members, items } = await loadWorkspace(client, WS, { allow: process.env.PLANE_PROJECT_IDENTIFIERS, only: SALES_PROJECTS, withModules: true, listed });
    const now = new Date();
    const report = clientReport(items, now);

    // FR-004: everyone who is an assignee in the Sales project, then the listed addresses (a Render setting, never in the repo).
    const to = new Set<string>();
    for (const item of items) for (const id of item.assignees) if (members[id]) to.add(members[id].email.toLowerCase());
    const extra = parseRecipients(process.env.CLIENT_REPORT_TO);
    extra.valid.forEach(e => to.add(e));

    const subject = clientSubject(report, now.getTime());
    const html = clientHtml(report, { listSet: listed.length > 0, date: now.getTime(), planeUrl: `${PLANE_BASE}/${WS}` });
    const jobs: MailJob[] = items.length === 0 ? [] : Array.from(to).map(email => ({ to: email, subject, html, label: "client report", kind: "client" as const }));

    const summary = { clients: report.totals.clients, overdue: report.totals.overdue, waiting: report.totals.waiting, unnamed: report.nameless.count, extraRecipients: extra.valid.length, extraSkipped: extra.skipped };
    if (dry) return NextResponse.json({ ok: true, dryRun: true, recipients: jobs.length, ...summary });

    const { send, skipped } = await plan(jobs, { catchup, cfg });
    sendInBackground(send, cfg);
    return NextResponse.json({ ok: true, dryRun: false, queued: send.length, skipped, ...summary });
  } catch (err: any) {
    if (err instanceof CatchupError) {
      console.error(`[client-report] catch-up stopped: Brevo's recent mails could not be used (${err.message}). Nothing sent.`);
      return NextResponse.json({ error: "Could not read Brevo's recent mails. Nothing sent." }, { status: 502 });
    }
    console.error("[client-report] failed:", err?.name ?? "error"); // the error text can carry Plane data
    return NextResponse.json({ error: "Client report failed. See the server log." }, { status: 500 });
  }
}
