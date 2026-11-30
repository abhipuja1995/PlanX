// The temporary single admin account (specs/features/password-login). Values come only from the environment.
import { createHash, timingSafeEqual } from "node:crypto";

const MIN_PASSWORD_LENGTH = 16;
const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60_000;

const digest = (value: string) => createHash("sha256").update(value).digest();
export const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b)); // constant time, any length

type Headers = Record<string, string | string[] | undefined>;

// cf-connecting-ip is set by the proxy in front of Render and overrides anything a visitor sends.
// shortcut: on a host without that proxy both headers can be forged; the long password is the main defence.
function clientAddress(headers: Headers): string {
  const first = (name: string) => String(headers[name] ?? "").split(",")[0].trim();
  return first("cf-connecting-ip") || first("x-forwarded-for") || "unknown";
}

export function createAdminSignIn({
  env = () => process.env as Record<string, string | undefined>,
  now = () => Date.now(),
  delay = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)),
} = {}) {
  // shortcut: kept in memory, so a restart clears it and each instance counts separately.
  const attempts = new Map<string, { failures: number[]; blockedUntil: number }>();

  return async function signIn(given: { username?: string; password?: string }, headers: Headers) {
    const key = clientAddress(headers);
    const time = now();
    if ((attempts.get(key)?.blockedUntil ?? 0) > time) {
      await delay(1000);
      return null;
    }

    const username = env().ADMIN_USERNAME?.trim() ?? "";
    const password = env().ADMIN_PASSWORD ?? "";
    // A JSON request can send anything: non-text must fail like any other wrong value, not throw.
    const text = (value: unknown) => (typeof value === "string" ? value : "");
    const userOk = same(text(given.username).trim(), username);
    const passwordOk = same(text(given.password), password);
    if (username && password.length >= MIN_PASSWORD_LENGTH && userOk && passwordOk) {
      attempts.delete(key);
      return { id: username, name: username, email: username };
    }

    // Recorded before the delay, so parallel guesses cannot all get in first.
    if (attempts.size > 1000) {
      attempts.forEach((a, k) => {
        if (a.blockedUntil <= time && a.failures.every(t => time - t >= WINDOW_MS)) attempts.delete(k);
      });
    }
    const failures = (attempts.get(key)?.failures ?? []).filter(t => time - t < WINDOW_MS).concat(time);
    const blocked = failures.length >= MAX_FAILURES;
    attempts.set(key, { failures: blocked ? [] : failures, blockedUntil: blocked ? time + WINDOW_MS : 0 });
    await delay(1000);
    return null;
  };
}
