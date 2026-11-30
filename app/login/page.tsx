"use client";
import { signIn, useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";

const labelStyle: React.CSSProperties = { display: "block", color: "var(--c-slate-400)", fontSize: "0.8rem", fontWeight: 600, marginBottom: 6 };
// 16px text stops phones zooming in on focus.
const inputStyle: React.CSSProperties = { display: "block", width: "100%", padding: "10px 12px", marginBottom: 16, background: "var(--field-bg)", border: "1px solid var(--control-border)", borderRadius: 10, color: "var(--c-slate-50)", fontSize: "1rem" };

function LoginContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const error = searchParams.get("error");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (status === "authenticated") router.replace("/");
  }, [status, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFailed(false);
    try {
      const res = await signIn("credentials", { username, password, redirect: false });
      if (res?.ok && !res.error) { window.location.assign("/"); return; }
    } catch {
      // network failure: same message as below
    }
    setBusy(false);
    setFailed(true);
  }

  // `failed` is a password attempt on this page; any other `error` in the address comes back from Google.
  const passwordError = "Sign-in failed. Check your user ID and password.";
  // Nothing while a password attempt is pending, or an earlier Google error would reappear.
  const errorMessage = busy
    ? null
    : failed
    ? passwordError
    : error === "unauthorized_domain"
    ? "Access denied. Only @credresolve.com accounts are allowed."
    : error === "CredentialsSignin"
    ? passwordError
    : error
    ? "Google sign-in failed. Try again, or use your user ID and password."
    : null;

  return (
    <main style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", minHeight: "100vh", padding: 16,
      background: "var(--bg-dark)", fontFamily: "-apple-system, BlinkMacSystemFont, 'Inter', sans-serif",
    }}>
      <div style={{
        background: "var(--surface)", border: "1px solid var(--overlay-08)",
        borderRadius: 16, padding: "48px 32px", width: "100%", maxWidth: 400,
        boxShadow: "0 25px 50px var(--shadow)", textAlign: "center",
      }}>
        {/* Logo */}
        <div style={{
          fontSize: "2rem", fontWeight: 800,
          background: "linear-gradient(to right, var(--c-blue-400), var(--c-purple-400))",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          backgroundClip: "text", marginBottom: 8,
        }}>
          Nirmaan
        </div>
        <p style={{ color: "var(--c-slate-400)", fontSize: "0.9rem", margin: "0 0 32px" }}>
          Issue Tracker · cr-product workspace
        </p>

        {/* Error */}
        {errorMessage && (
          <div role="alert" style={{
            background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)",
            borderRadius: 8, padding: "10px 14px", marginBottom: 24,
            color: "var(--c-red-300)", fontSize: "0.85rem", lineHeight: 1.5,
          }}>
            {errorMessage}
          </div>
        )}

        {/* signIn rejects if the request itself fails (server restarting, network): show the Google message. */}
        <button type="button" onClick={() => signIn("google", { callbackUrl: "/" }).catch(() => window.location.assign("/login?error=OAuthSignin"))}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, width: "100%",
            padding: "12px 20px", background: "#fff", border: "1px solid var(--control-border)", borderRadius: 10, fontSize: "0.95rem",
            fontWeight: 600, color: "#1e293b", cursor: "pointer" }}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
          </svg>
          Sign in with Google
        </button>
        <p style={{ marginTop: 10, fontSize: "0.8rem", color: "var(--c-slate-400)" }}>
          Google sign-in is for <strong style={{ color: "var(--c-slate-200)" }}>@credresolve.com</strong> accounts.
        </p>

        <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "24px 0 20px", color: "var(--c-slate-400)", fontSize: "0.78rem" }}>
          <span aria-hidden="true" style={{ flex: 1, height: 1, background: "var(--overlay-12)" }} />
          or use the admin password
          <span aria-hidden="true" style={{ flex: 1, height: 1, background: "var(--overlay-12)" }} />
        </div>

        {/* method="post": a submit before the page's script loads must not put the password in the URL */}
        <form method="post" onSubmit={submit} style={{ textAlign: "left" }}>
          <label htmlFor="username" style={labelStyle}>User ID</label>
          <input id="username" name="username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false}
            required value={username} onChange={e => setUsername(e.target.value)} style={inputStyle} />
          <label htmlFor="password" style={labelStyle}>Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password"
            required value={password} onChange={e => setPassword(e.target.value)} style={inputStyle} />
          <button type="submit" disabled={busy}
            style={{ width: "100%", marginTop: 8, padding: "12px 20px", background: "#2563eb", border: "none", borderRadius: 10, fontSize: "0.95rem", fontWeight: 600, color: "#fff", cursor: busy ? "wait" : "pointer", opacity: busy ? 0.7 : 1 }}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginContent />
    </Suspense>
  );
}
