// Which Plane projects PlanX includes. Fails closed: a bad list never means "show everything".
const clean = (id: string | undefined) => (id ?? "").trim().toUpperCase();

export function allowedProjects<T extends { identifier?: string }>(projects: T[], rawList: string | undefined): T[] {
  const wanted = new Set((rawList ?? "").split(",").map(clean).filter(Boolean));
  if (wanted.size === 0) throw new Error("PLANE_PROJECT_IDENTIFIERS is not set");

  const allowed = projects.filter(p => wanted.has(clean(p.identifier)));
  if (allowed.length === 0) throw new Error("No project in PLANE_PROJECT_IDENTIFIERS is visible to the Plane API key");

  const found = new Set(allowed.map(p => clean(p.identifier)));
  const missing = Array.from(wanted).filter(id => !found.has(id));
  if (missing.length) console.warn(`PLANE_PROJECT_IDENTIFIERS: not visible to the Plane API key: ${missing.join(", ")}`);

  return allowed;
}
