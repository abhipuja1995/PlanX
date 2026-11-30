# Changelog

## 2026-11-30
### Added
- Sales & Client Service: `Insights` has a `Clients` view with sales and servicing funnels and a
  summary per client. Set `PLANE_CLIENTS` on the server to name the clients.
- Dark and light themes with a toggle; follows the device until you choose.
  Needs Chrome or Edge 123, Safari 17.5, Firefox 120 or later.
- Phones: a filter button in the tab bar shows and hides the filters.

### Security
- The daily mailer needs a secret of at least 32 characters in the
  `Authorization` header. Replies and send logs carry no names or addresses,
  `test_to` is gone, and email HTML is escaped.
- A badly pasted email service key is refused before any send and is no longer
  written to the log.
