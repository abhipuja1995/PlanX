# Design, tests and review: client health (2026-11-30)

## Design
- `lib/client-health.ts`: health rules, access list, sheet parsing, summaries.
- `lib/health-sheet.ts`: one read of the sheet with a read-only service account.
- `app/api/client-health/route.ts`: sign-in and permission check, 5-minute
  memory, replies marked private and not to be cached.
- `components/ClientHealth.tsx`: the Insights sub-tab.

## Tests
`tests/unit/client-health.test.mjs`, made-up data, a test key made on the spot,
fake Google. The first tests were written alongside the code and were not run
before it existed. The tests for the review findings failed before their fixes.
All 123 tests, the type check and the production build passed.

Browser, made-up data: tab only in the Sales view; the "not set up" message from
the real endpoint; both screens with sample data; skipped-row notice; contrast in
both themes with none below target; choosing a client by keyboard; 375px (a
dropdown that widened the page was fixed). After the review fixes the screen was
not opened again.

## Security review
No way found for a signed-out or non-permitted user to get sheet data.

| Finding | Outcome |
|---|---|
| High: health used the rounded text shown by the sheet, so a line could get the wrong colour | Fixed, with tests |
| Medium: any number in a date cell counted as a date, and a huge one broke the tab | Fixed, with a test |
| Low: an unreadable Google reply could put sheet text in the log | Fixed, with a test |
| Low: two separate reads could pair a row with another row's date | Fixed: one read |
| Low: of two same-day comments the older showed as latest | Fixed, with a test |

The fixes were not reviewed again.

## Not verified
A real Google account and sheet, and the live site.
