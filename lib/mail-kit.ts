// Shared by the mail routes: /api/mailer, /api/weekly, /api/client-report, /api/client-daily.
// specs/features/mailer-never-missed. Nothing here prints a name, an address or a secret.
import { same } from "@/lib/admin-login";

export const MIN_SECRET_LENGTH = 32;
export const CATCHUP_WINDOW_MS = 4 * 3600_000;

// The words after the emoji in each subject. A kind is read from these, never from the emoji.
export const KIND = { overdue: "Action Required", anomaly: "Escalation", weekly: "Weekly report", client: "Client report", clientdaily: "Client alert" } as const;
export type Kind = keyof typeof KIND;

export interface MailJob { to: string; subject: string; html: string; label: string; kind: Kind }
export interface MailConfig { brevoKey: string; fromEmail: string; fromName: string; replyTo: string }
interface Deps { fetch?: typeof fetch; sleep?: (ms: number) => Promise<void> }

// For every value from Plane or from settings that goes into email HTML.
export const esc = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// These routes sit outside the sign-in middleware, so this is their only guard. No usable secret: nobody gets in.
export function isAuthorized(authorization: string | null, secret = process.env.MAILER_SECRET ?? ""): boolean {
  return secret.length >= MIN_SECRET_LENGTH && same(authorization ?? "", `Bearer ${secret}`);
}

// Checked before any email is built: fetch's "invalid header value" error repeats the whole key into the log.
export const brevoKeyOk = (key: string) => !!key && !/[\0\r\n]/.test(key);

export function mailConfig(env = process.env): MailConfig {
  return {
    brevoKey: (env.BREVO_API_KEY ?? "").trim(),
    fromEmail: env.SMTP_FROM_EMAIL ?? "abhijit.scd@gmail.com",
    fromName: env.SMTP_FROM_NAME ?? "Nirmaan",
    replyTo: env.SMTP_REPLY_TO ?? "abhijit.scd@gmail.com",
  };
}

// "a@x.com, b@y.com" -> valid lower-case addresses without repeats, and how many entries were skipped.
export function parseRecipients(raw: string | undefined): { valid: string[]; skipped: number } {
  const valid: string[] = [];
  let skipped = 0;
  for (const part of (raw ?? "").split(/[,;\n]/).map(p => p.trim()).filter(Boolean)) {
    const address = part.toLowerCase();
    if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(address)) { skipped++; continue; }
    if (!valid.includes(address)) valid.push(address);
  }
  return { valid, skipped };
}

// One try more after 429 or a 5xx, two seconds later. Any other refusal is final.
export async function sendOne(cfg: MailConfig, job: MailJob, deps: Deps = {}): Promise<void> {
  const doFetch = deps.fetch ?? fetch;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>(r => setTimeout(r, ms)));
  for (let attempt = 1; ; attempt++) {
    const res = await doFetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": cfg.brevoKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender: { name: cfg.fromName, email: cfg.fromEmail },
        to: [{ email: job.to }],
        replyTo: { email: cfg.replyTo },
        subject: job.subject,
        htmlContent: job.html,
        tags: [job.kind], // read back by the catch-up: Brevo's event list may leave the subject out
      }),
    });
    if (res.ok) return;
    if (attempt === 1 && (res.status === 429 || res.status >= 500)) { await sleep(2000); continue; }
    throw new Error(`Brevo ${res.status}`); // status only: Brevo's error text can repeat the address
  }
}

export interface SentMail { email: string; subject: string; tag: string; event: string; at: number }

// Brevo's events of the last two days (newest first). /smtp/emails is not used: it needs an email,
// template or message filter. Events carry no required subject, so the kind is read from the tag.
export async function recentMails(cfg: MailConfig, deps: Deps = {}): Promise<SentMail[]> {
  const doFetch = deps.fetch ?? fetch;
  const res = await doFetch("https://api.brevo.com/v3/smtp/statistics/events?days=2&sort=desc&limit=2500", { headers: { "api-key": cfg.brevoKey, accept: "application/json" } });
  if (!res.ok) throw new Error(`Brevo ${res.status}`);
  const body = await res.json().catch(() => null);
  if (!body || !Array.isArray(body.events)) throw new Error("Brevo list unreadable");
  return body.events.map((m: any) => ({ email: String(m.email ?? "").toLowerCase(), subject: String(m.subject ?? ""), tag: String(m.tag ?? ""), event: String(m.event ?? ""), at: Date.parse(m.date) }));
}

export function kindOf(subject: string): Kind | null {
  const words = subject.replace(/^[^A-Za-z]+/, "");
  return (Object.keys(KIND) as Kind[]).find(k => words.startsWith(KIND[k])) ?? null;
}

const FAILED = new Set(["blocked", "invalid", "error"]);
const mailKind = (m: SentMail): Kind | null =>
  (Object.keys(KIND) as Kind[]).find(k => m.tag.split(",").map(t => t.trim()).includes(k)) ?? kindOf(m.subject);
const inWindow = (sent: SentMail[], now: Date) => sent.filter(m => m.at >= now.getTime() - CATCHUP_WINDOW_MS && m.at <= now.getTime() + 60_000);

// Keeps only the jobs whose address has no mail of the same kind inside the window.
export function withoutDone(jobs: MailJob[], sent: SentMail[], now: Date): { send: MailJob[]; skipped: number } {
  const done = new Set(inWindow(sent, now).filter(m => !FAILED.has(m.event)).map(m => `${mailKind(m)}|${m.email.toLowerCase()}`));
  const send = jobs.filter(j => !done.has(`${j.kind}|${j.to.toLowerCase()}`));
  return { send, skipped: jobs.length - send.length };
}

export class CatchupError extends Error {}

// Normal run: everything is sent. Catch-up run: only what is missing. If the list cannot be read it sends
// nothing, because sending blind would send twice.
export async function plan(jobs: MailJob[], opts: { catchup: boolean; cfg: MailConfig; now?: Date; deps?: Deps }) {
  if (!opts.catchup) return { send: jobs, skipped: 0 };
  const now = opts.now ?? new Date();
  let sent: SentMail[];
  try { sent = await recentMails(opts.cfg, opts.deps); }
  catch (err: any) { throw new CatchupError(err?.message ?? "Brevo list unreadable"); }
  // Mails in the window but none with a kind: sending now could send everything twice.
  const recent = inWindow(sent, now);
  if (recent.length && !recent.some(mailKind)) throw new CatchupError("Brevo mails carry no kind");
  return withoutDone(jobs, sent, now);
}

// The reply goes out first; sending carries on after it. Failures are logged by label only.
export function sendInBackground(jobs: MailJob[], cfg: MailConfig, deps: Deps = {}) {
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>(r => setTimeout(r, ms)));
  setImmediate(async () => {
    for (const job of jobs) {
      try { await sendOne(cfg, job, deps); console.log(`[mailer] sent: ${job.label}`); }
      catch (err: any) { console.error(`[mailer] failed: ${job.label} —`, err.message); }
      await sleep(500); // gap between sends
    }
    console.log(`[mailer] all ${jobs.length} jobs complete`);
  });
}
