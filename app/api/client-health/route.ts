// specs/features/client-health. The middleware requires sign-in; this route also decides who may see the data.
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { buildHealth, canSeeHealth, parseSheet, SheetError, type HealthData } from "@/lib/client-health";
import { parseClients } from "@/lib/client-funnel";
import { HEALTH_SETTINGS, readHealthSheet } from "@/lib/health-sheet";

export const dynamic = "force-dynamic";

const KEEP_MS = 5 * 60_000;
// shortcut: kept in memory, so each server instance reads the sheet on its own.
let kept: { at: number; data: HealthData } | null = null;

// Never cached by a proxy or the browser: the answer depends on who is asking.
const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return reply({ error: "Sign in to continue." }, 401);
  if (!canSeeHealth(session.user.email, process.env)) return reply({ error: "You do not have access to client health." }, 403);

  const { searchParams } = new URL(req.url);
  if (searchParams.get("access") === "1") return reply({ allowed: true }); // lets the page show the tab; reads nothing

  const missing = HEALTH_SETTINGS.filter(name => !process.env[name]?.trim());
  if (missing.length) return reply({ error: "The client health sheet is not set up.", missing }, 503);

  if (searchParams.get("refresh") !== "1" && kept && Date.now() - kept.at < KEEP_MS) return reply(kept.data);

  try {
    const { lines, comments, skipped } = parseSheet(await readHealthSheet(process.env), process.env.PLANE_CLIENTS);
    const data: HealthData = {
      clients: buildHealth(lines, comments),
      clientList: parseClients(process.env.PLANE_CLIENTS).map(c => c.name),
      skipped,
      readAt: new Date().toISOString(),
    };
    kept = { at: Date.now(), data };
    return reply(data);
  } catch (error) {
    kept = null; // after a failed read, never answer with older data as if it were current
    const safe = error instanceof SheetError ? error.message : null;
    console.error("[client-health] read failed:", safe ?? (error instanceof Error ? error.message : "unknown error"));
    return reply({ error: safe ?? "The client health sheet could not be read. See the server log." }, 502);
  }
}
