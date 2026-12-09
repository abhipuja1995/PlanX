# Changelog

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
