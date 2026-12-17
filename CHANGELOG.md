# Changelog

## 2026-12-17
### Fixed
- A plain label such as `LnT Finance ltd` now names the client. Before, only `Client: <name>` was read,
  so tagged tickets showed as `Others` and were mailed as `No Client`. `Blocker`, `Blocked`,
  `Client Dropped` and labels with a colon are not clients. See `specs/bugs/plain-client-labels`.

## 2026-12-16
### Added
- Client CRM, phase 1 (no AI yet), in `Insights > Clients` for Sales & Client Service: a
  `Needs attention today` list on top (clients that are delayed, blocked or quiet for more than 5 days,
  the same tests as the daily client email, most reasons first), and in each client's card the path
  from Meeting to Servicing with the client's place marked, a rule-based next step and the owners.
  Clicking a client in the list opens its card. Read-only on Plane; nothing is sent anywhere. The
  AI status, next step wording and draft message are phase 2. See `specs/features/client-crm`.
- Reminder for tickets with no `Client:` label: Sales & Client Service tickets without it get a
  `No Client` anomaly. It goes in the existing anomaly email (10:00 and 19:00) to the ticket's
  creator and each assignee, and the dashboard's Anomalies list has a `No Client` filter. The
  email now says "You Created or Own". If Plane's labels cannot be read, nothing is flagged. See
  `specs/features/client-missing-reminder`.
### Changed
- A ticket's client now comes only from its `Client: <name>` label. Title guessing (a listed name
  in the title, the text before `<>` or `MOM`) is gone, along with the `Unconfirmed` mark and the
  two "names are guessed" notices. Untagged tickets form one group, `Others`, shown first in the
  `Clients` view with a red `Risk: no client tag` mark, and as the first row of `Needs attention
  today`. `PLANE_CLIENTS` is now optional (it only joins spellings of one client). Tag tickets in
  Plane before this goes live: untagged tickets leave their client in the funnels, the Friday
  report and the daily client alert. See `specs/features/client-from-labels`.
- The daily client alert's three tests now live in one function (`alertReasons`) that the email and
  the `Clients` list share. The email is unchanged.

## 2026-12-14
### Added
- Daily client alert (`GET /api/client-daily`, with `?dry=1` and `?catchup=1`): one short email to
  the Client report recipients listing only clients with no update for more than 5 days, clients
  with overdue items, and clients not yet Live with a `Blocker` or `Blocked` item or an item waiting on the
  client. No mail on a day when no client matches. It has its own mail kind (`clientdaily`), so a
  catch-up never mixes it up with the Friday report. The cron-job.org jobs (10:00, 10:10, 10:20
  IST) are set up and the Plane `Blocker` label exists. See `specs/features/client-daily-alert`.

## 2026-12-12
### Fixed
- Catch-up mode answered 502 on its first live run: it asked Brevo's `/smtp/emails` list with no
  filter, which Brevo requires. It now reads `/smtp/statistics/events`, every mail is sent with its
  kind as a Brevo tag, it refuses when mails exist but none carries a kind, and the log now says
  why it stopped (status only). See `specs/bugs/catchup-brevo-list`.
### Added
- Weekly report email (`GET /api/weekly`): team summary, a created-and-closed chart for the
  week, everyone's assigned/open/delayed/closed bars, week against last week and month to
  date against last month to date, plus the reader's own overdue items. Extra team-only
  recipients come from the Render setting `WEEKLY_REPORT_TO`. See `specs/features/weekly-report`.
- Client report email for Sales & Client Service (`GET /api/client-report`): one block per
  client, the sales and service funnels, and items with no client name. Extra recipients come
  from `CLIENT_REPORT_TO`. See `specs/features/client-report`.
- Catch-up mode (`?catchup=1`) on `/api/mailer`, `/api/weekly` and `/api/client-report`: sends
  only to people Brevo's list shows have no mail of that kind in the last 4 hours, and refuses
  (502) when that list cannot be read. See `specs/features/mailer-never-missed`.
### Changed
- Each mail Brevo refuses with 429 or a 5xx is tried once more after 2 seconds.
- The mailer's shared code moved to `lib/mail-kit.ts`. A normal `/api/mailer` call behaves as
  before; its reply gains `skipped`.
- The two cron-job.org wake jobs use HEAD (no reply body), after the 11 Dec 10:00 digest
  failed with "output too large".

## 2026-12-09
### Changed
- The dashboard filters (Project, Created by, Assignee, Module, Cycle, Priority, State,
  Created from/to) now apply on every tab, not just Overall and Overdue, and every tab
  count follows them. See `specs/features/filters-all-tabs`.
- The Project filter now lists every project of the chosen Workspace, even one with no
  issues (it was built from loaded issues only, so an empty project never appeared).
  `/api/issues` adds each project's `identifier`. See `specs/features/project-filter-all-projects`.

## 2026-12-08
### Changed
- The daily digest now goes out twice a day, at 10:00 AM and 7:00 PM IST, instead
  of once at 8:00 AM. See `specs/features/mailer-twice-daily`.
- SaaS (`SAASWORKSP`) is a choice in the dashboard's Project filter, not in the
  Workspace selector (a `SaaS Workspace` choice was added and removed the same day).
  Needs `SAASWORKSP` in Render's `PLANE_PROJECT_IDENTIFIERS`; SaaS items also appear
  in All and in the daily email. See `specs/features/saas-workspace`.
- The mailer workflow now wakes the sleeping site before calling it and retries only
  when the site was not ready (503). The logic moved to
  `scripts/call-mailer.sh`. See `specs/features/mailer-reliable-trigger`.
- The GitHub schedule for the daily digest is removed. cron-job.org now sends it at
  10:00 AM and 7:00 PM IST; the GitHub workflow is the manual Run button only.

## 2026-12-05
### Changed
- `Product & Development` now also covers the Legal and Jatayu projects, and their
  late non-bug tickets count as Delayed Features on `Overdue`. See
  `specs/features/product-view-legal-jatayu`.

## 2026-12-03
### Added
- `Overall` and `Overdue` show a `Client` column, second after `Issue`, for
  Sales & Client Service tickets.
- A `Client: <name>` label in Plane sets a ticket's client when its title has no
  name. See `specs/features/client-names`.
- The `Clients` view says when no client list is set.

### Changed
- A client in `PLANE_CLIENTS` is now found anywhere in the title, not only at the
  start. Other spellings go in the same setting, for example `Name=Spelling`.

## 2026-11-30
### Added
- `MOM` tab for meeting notes; they are no longer counted as anomalies, on the
  dashboard or in the daily email.
- `Deprecated` tab: tickets in the deprecated state appear only there.
- `Insights` > `Client health`: allocation and benchmark health per product, with
  lender comments, read from a private Google Sheet. Only the admin sign-in and
  addresses in `HEALTH_VIEWERS` can see it. Needs `HEALTH_SHEET_ID`,
  `HEALTH_SA_EMAIL` and `HEALTH_SA_KEY` on the server.
- Sales & Client Service: `Insights` has a `Clients` view with sales and servicing funnels and a
  summary per client. Set `PLANE_CLIENTS` on the server to name the clients.
- Dark and light themes with a toggle; follows the device until you choose.
  Needs Chrome or Edge 123, Safari 17.5, Firefox 120 or later.
- Phones: a filter button in the tab bar shows and hides the filters.

### Fixed
- Plane's request limit (429) no longer blanks the dashboard: requests are paced
  and retried, identical ones are shared, and if Plane stays busy the last
  complete data is shown with its time. `PLANE_REQUESTS_PER_MINUTE` (default 50).

### Security
- The daily mailer needs a secret of at least 32 characters in the
  `Authorization` header. Replies and send logs carry no names or addresses,
  `test_to` is gone, and email HTML is escaped.
- A badly pasted email service key is refused before any send and is no longer
  written to the log.
