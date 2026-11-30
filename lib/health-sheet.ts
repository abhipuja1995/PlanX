// Reads the private client health sheet with a read-only Google service account. Server only.
// Errors carry a status or a fixed text: never the key, a token, Google's reply or any sheet data.
import { createSign } from "node:crypto";
import type { SheetRows } from "./client-health";

export const HEALTH_SETTINGS = ["HEALTH_SHEET_ID", "HEALTH_SA_EMAIL", "HEALTH_SA_KEY"] as const;
const TOKEN_URL = "https://oauth2.googleapis.com/token";

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

async function accessToken(email: string, key: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const body = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({ iss: email, scope: "https://www.googleapis.com/auth/spreadsheets.readonly", aud: TOKEN_URL, iat: now, exp: now + 600 })}`;
  let signature: string;
  try {
    // A key pasted into a settings box usually arrives with "\n" written out.
    signature = createSign("RSA-SHA256").update(body).sign(key.replace(/\\n/g, "\n").trim(), "base64url");
  } catch {
    throw new Error("the service account key could not be read");
  }
  const res = await fetch(TOKEN_URL, {
    method: "POST", cache: "no-store",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${body}.${signature}` }).toString(),
  });
  if (!res.ok) throw new Error(`Google sign-in returned ${res.status}`);
  const token = (await readJson(res, "Google sign-in")).access_token;
  // Checked here because a bad header value would be repeated in fetch's error, and so in the log.
  if (typeof token !== "string" || !/^[\x21-\x7e]+$/.test(token)) throw new Error("Google sign-in sent no usable token");
  return token;
}

// A parse error quotes the text it failed on, which could be sheet data: replace it.
async function readJson(res: Response, from: string) {
  try {
    return await res.json();
  } catch {
    throw new Error(`${from} sent a reply that could not be read`);
  }
}

interface Cell { formattedValue?: string; effectiveValue?: { numberValue?: number } }
interface Sheet { properties?: { title?: string }; data?: { rowData?: { values?: Cell[] }[] }[] }

export async function readHealthSheet(env: Record<string, string | undefined>): Promise<SheetRows> {
  const token = await accessToken(env.HEALTH_SA_EMAIL!.trim(), env.HEALTH_SA_KEY!);
  // One read returns what each cell shows and holds, so an edit made meanwhile cannot mix up rows.
  const query = new URLSearchParams([["ranges", "Allocation"], ["ranges", "Comments"], ["fields", "sheets(properties(title),data(rowData(values(formattedValue,effectiveValue))))"]]);
  const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(env.HEALTH_SHEET_ID!.trim())}?${query}`,
    { cache: "no-store", headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Google Sheets returned ${res.status}`);
  const sheets: Sheet[] = (await readJson(res, "Google Sheets")).sheets ?? [];

  const rows = (title: string) => {
    const cells = (sheets.find(s => s.properties?.title === title)?.data?.[0]?.rowData ?? []).map(r => r.values ?? []);
    return {
      shown: cells.map(row => row.map(c => c.formattedValue ?? "")),
      held: cells.map(row => row.map(c => c.effectiveValue?.numberValue ?? c.formattedValue ?? "")),
    };
  };
  const allocation = rows("Allocation"), comments = rows("Comments");
  return { allocation: allocation.shown, allocationRaw: allocation.held, comments: comments.shown, commentsRaw: comments.held };
}
