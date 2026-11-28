// Plane API client — mirrors plane-mcp-server/src/plane-client.js
import { createHash } from "node:crypto";
type ReqOpts = { noCache?: boolean };

export class PlaneClient {
  private apiKey: string;
  private baseUrl: string;

  constructor(apiKey: string, baseUrl: string) {
    this.apiKey = apiKey || "";
    this.baseUrl = (baseUrl || "").replace(/\/$/, "");
  }

  async request(method: string, path: string, body?: object, opts: ReqOpts = {}) {
    // fetch's "invalid header value" error repeats the whole value, so never hand it one like that.
    if (/[\0\r\n]/.test(this.apiKey.trim())) {
      throw new Error("PLANE_API_KEY contains a line break or NUL. Paste the key again as a single line.");
    }
    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: { "X-API-Key": this.apiKey, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      ...(opts.noCache ? { cache: "no-store" } : { next: { revalidate: 300 } }),
    } as RequestInit);
    if (!res.ok) {
      await this.logRefusal(res);
      throw new Error(`Plane API ${method} ${path} → ${res.status}`);
    }
    if (res.status === 204) return null;
    return res.json();
  }

  // Temporary diagnostic (specs/bugs/plane-403-on-render): who refused the request, and whether the
  // configured key is the expected one. The key itself must never reach the log.
  private async logRefusal(res: Response) {
    let reply = "(unreadable)";
    try { reply = await res.text(); } catch { /* keep the placeholder */ }
    // Redact before cutting to 200 characters, so a key cannot be left half-visible at the cut.
    for (const secret of [this.apiKey, this.apiKey.trim()]) if (secret) reply = reply.split(secret).join("<key>");
    reply = reply.replace(/plane_api_[0-9a-f]+/gi, "<key>").replace(/\s+/g, " ").slice(0, 200);

    const header = (name: string) => res.headers.get(name);
    console.error("Plane refused a request: " + JSON.stringify({
      status: res.status,
      contentType: header("content-type"), server: header("server"), via: header("via"), cfRay: header("cf-ray"),
      reply,
      key: {
        length: this.apiKey.length,
        normalShape: /^plane_api_[0-9a-f]{32}$/.test(this.apiKey),
        sha256_8: createHash("sha256").update(this.apiKey).digest("hex").slice(0, 8), // to compare, not to recover
      },
    }));
  }

  get(path: string, opts?: ReqOpts)               { return this.request("GET", path, undefined, opts); }
  post(path: string, body: object)                { return this.request("POST", path, body); }
  patch(path: string, body: object)               { return this.request("PATCH", path, body); }
  delete(path: string)                            { return this.request("DELETE", path); }

  // Plane returns lists one page at a time: read them all, or fail. Never return part of a list.
  async getAll(path: string, opts?: ReqOpts): Promise<any> {
    const first = await this.get(path, opts);
    if (!Array.isArray(first?.results)) return first; // not paginated
    // Next caches each page URL separately, and pages of different ages can drop items. Re-read them all live.
    if (first.next_page_results && !opts?.noCache) return this.getAll(path, { ...opts, noCache: true });

    const items = new Map<unknown, unknown>(); // by id: pages can overlap while data changes
    const cursors = new Set<string>();
    for (let page = first; ; ) {
      for (const item of page.results) items.set(item?.id ?? item, item);
      if (!page.next_page_results) return Array.from(items.values());

      const cursor: string = page.next_cursor;
      // 200 pages is 50,000 issues: past that, assume the server is looping.
      if (!cursor || cursors.has(cursor) || cursors.size >= 200) throw new Error(`Plane API pagination stalled: GET ${path}`);
      cursors.add(cursor);
      page = await this.get(`${path}${path.includes("?") ? "&" : "?"}cursor=${encodeURIComponent(cursor)}`, opts);
      if (!Array.isArray(page?.results)) throw new Error(`Plane API pagination returned no results: GET ${path}`);
    }
  }

  // Projects
  listProjects(ws: string, opts?: ReqOpts)                        { return this.getAll(`/api/v1/workspaces/${ws}/projects/`, opts); }

  // Members
  listProjectMembers(ws: string, pid: string, opts?: ReqOpts)     { return this.getAll(`/api/v1/workspaces/${ws}/projects/${pid}/members/`, opts); }
  listWorkspaceMembers(ws: string, opts?: ReqOpts)                { return this.getAll(`/api/v1/workspaces/${ws}/members/`, opts); }

  // Issues
  listIssues(ws: string, pid: string, params = "", opts?: ReqOpts) { return this.getAll(`/api/v1/workspaces/${ws}/projects/${pid}/issues/?per_page=250${params}`, opts); }

  // States / Labels
  listStates(ws: string, pid: string, opts?: ReqOpts)             { return this.getAll(`/api/v1/workspaces/${ws}/projects/${pid}/states/`, opts); }
  listLabels(ws: string, pid: string, opts?: ReqOpts)             { return this.getAll(`/api/v1/workspaces/${ws}/projects/${pid}/labels/`, opts); }

  // Cycles
  listCycles(ws: string, pid: string, opts?: ReqOpts)             { return this.getAll(`/api/v1/workspaces/${ws}/projects/${pid}/cycles/`, opts); }
  listCycleIssues(ws: string, pid: string, cid: string, opts?: ReqOpts) { return this.getAll(`/api/v1/workspaces/${ws}/projects/${pid}/cycles/${cid}/cycle-issues/`, opts); }

  // Modules
  listModules(ws: string, pid: string, opts?: ReqOpts)            { return this.getAll(`/api/v1/workspaces/${ws}/projects/${pid}/modules/`, opts); }
  listModuleIssues(ws: string, pid: string, mid: string, opts?: ReqOpts) { return this.getAll(`/api/v1/workspaces/${ws}/projects/${pid}/modules/${mid}/module-issues/`, opts); }
}
