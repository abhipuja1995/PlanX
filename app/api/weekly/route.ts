/* eslint-disable @typescript-eslint/no-explicit-any */
// The Monday weekly report (specs/features/weekly-report). Same secret header as /api/mailer.
import { NextResponse } from "next/server";
import { PlaneClient } from "@/lib/plane-client";
import { loadWorkspace, type Loaded } from "@/lib/plane-load";
import { buildWeekly, overdueFor } from "@/lib/report-math";
import { weeklyHtml, weeklySubject } from "@/lib/report-html";
import { isAuthorized, brevoKeyOk, mailConfig, parseRecipients, plan, sendInBackground, CatchupError, type MailJob } from "@/lib/mail-kit";

const WS = process.env.PLANE_WORKSPACE_SLUG!;
const PLANE_BASE = process.env.PLANE_BASE_URL ?? "https://nirmaan.credresolve.com";
const client = new PlaneClient(process.env.PLANE_API_KEY!, process.env.PLANE_BASE_URL!);
const link = (i: Loaded) => `${PLANE_BASE}/${WS}/projects/${i.project_id}/issues/${i.id}/`;

export async function GET(req: Request) {
  if (!isAuthorized(req.headers.get("authorization"))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const dry = searchParams.get("dry") === "1";
  const catchup = searchParams.get("catchup") === "1";
  const cfg = mailConfig();
  if (!dry && !brevoKeyOk(cfg.brevoKey)) {
    console.error("[weekly] BREVO_API_KEY is missing or has a line break or NUL. Paste the key again as one line.");
    return NextResponse.json({ error: "Weekly report failed. See the server log." }, { status: 500 });
  }

  try {
    const { members, items } = await loadWorkspace(client, WS, { allow: process.env.PLANE_PROJECT_IDENTIFIERS });
    const now = new Date();
    const model = buildWeekly(items, now);
    const names = Object.fromEntries(Object.entries(members).map(([id, m]) => [id, m.name]));
    const subject = weeklySubject(model);

    // FR-001: everyone in the table gets the team part and their own part.
    const jobs: MailJob[] = [];
    const personal = new Set<string>();
    for (const p of model.people) {
      const member = members[p.id];
      if (!member) continue;
      const late = overdueFor(model.items, p.id, now.getTime()).map(({ item, days }) => ({ key: item.key, name: item.name, url: link(item), days }));
      personal.add(member.email.toLowerCase());
      jobs.push({ to: member.email, subject, html: weeklyHtml(model, names, { id: p.id, name: member.name, late }, `${PLANE_BASE}/${WS}`), label: "weekly report (personal)", kind: "weekly" });
    }

    // FR-012: the listed addresses get the team part only. They live in a Render setting, never in the repo.
    const extra = parseRecipients(process.env.WEEKLY_REPORT_TO);
    const teamHtml = weeklyHtml(model, names, null, `${PLANE_BASE}/${WS}`);
    for (const email of extra.valid) {
      if (!personal.has(email)) jobs.push({ to: email, subject, html: teamHtml, label: "weekly report (team)", kind: "weekly" });
    }

    const summary = { week: model.week, prevWeek: model.prevWeek, mtd: model.mtd, lastMtd: model.lastMtd, people: model.people.length, extraRecipients: extra.valid.length, extraSkipped: extra.skipped };
    if (dry) return NextResponse.json({ ok: true, dryRun: true, recipients: jobs.length, ...summary });

    const { send, skipped } = await plan(jobs, { catchup, cfg });
    sendInBackground(send, cfg);
    return NextResponse.json({ ok: true, dryRun: false, queued: send.length, skipped, ...summary });
  } catch (err: any) {
    if (err instanceof CatchupError) {
      console.error(`[weekly] catch-up stopped: Brevo's recent mails could not be used (${err.message}). Nothing sent.`);
      return NextResponse.json({ error: "Could not read Brevo's recent mails. Nothing sent." }, { status: 502 });
    }
    console.error("[weekly] failed:", err?.name ?? "error"); // the error text can carry Plane data
    return NextResponse.json({ error: "Weekly report failed. See the server log." }, { status: 500 });
  }
}
