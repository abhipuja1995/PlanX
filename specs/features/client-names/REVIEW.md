# Design, tests and review: client names (2026-12-03)

## Design
- `lib/client-funnel.ts`: `clientOf` takes the ticket's labels. A `Client: <name>`
  label wins; otherwise a listed spelling is found anywhere in the title as
  whole words (longest, then nearest the start); otherwise the old fallback.
- `/api/issues`: passes label names to `clientOf`; adds `clientListSet` (a yes or
  no, never the list).
- `app/page.tsx`: `Client` column, second, in the shared issue table, so it covers
  `Overall` and every `Overdue` section.
- `components/ClientsTab.tsx`: a notice when no list is set.

## Tests
`tests/unit/client-funnel.test.mjs` and `tests/regression/clients-api.test.mjs`,
made-up names only; the new ones failed before the code. All 150 tests, the type
check, lint on the changed files and the production build passed. `app/page.tsx`
has the same 4 lint errors as before the change.

Browser, made-up data: the column is second on `Overall` and in the `Overdue`
tables; a name at the end of a title is found; a label gives the client; other
projects show `—`; the notice shows with no list. Not viewed: dimmed guessed
names, dark theme, phone width.

## Review (typescript reviewer)
| Finding | Outcome |
|---|---|
| Medium: a title with `İ` shifted the whole-word check | Fixed, with a test |
| Low: spaces inside a name or title stopped a match | Fixed, with a test |
| Low: letters with accents count as word breaks (`Kité`) | Not changed; the old code behaved the same |
| Low: no automated test of the notice | Not changed; the page has no component tests; checked in the browser |

Security review not run: no sign-in, secret or outside input is touched; labels
come from Plane and are shown as text.
