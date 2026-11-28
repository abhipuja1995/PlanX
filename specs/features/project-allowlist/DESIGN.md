# Design: Project allowlist

- New `lib/project-allowlist.ts` with one pure function,
  `allowedProjects(projects, rawList)`. It returns the listed projects, throws
  on an empty list or when nothing listed is visible, and warns about listed
  identifiers the key cannot see.
- Both routes wrap their `listProjects` result with it and pass
  `process.env.PLANE_PROJECT_IDENTIFIERS`, read on each request. Everything
  per-project, and the project filter options, already derive from that list.
- Errors reach each route's existing `catch`, which returns HTTP 500
  `{ "error": "..." }`.
- No deploy workflow change: the EC2 deploy reads `~/planx/.env` on the server,
  and Render uses its environment settings.
