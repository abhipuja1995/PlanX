# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-11-30 ("approve health spec"). Pushing needs a separate OK. -->

## 1. Feature Name
Client health: allocation, benchmarks and lender comments

## 2. Problem
PlanX shows tasks per client, not how each lender's portfolio is performing.
How many loan accounts were allocated, whether each product is meeting its
benchmark and what the lender has said are not in Plane.

## 3. User Story
As a lead, I want to pick a client and see each product's allocation and health
with the lender's comments, so that I know where to act.

## 4. Scope
### In Scope
- A `Client health` sub-tab in `Insights`, in the `Sales & Client Service` view
- Data read from one private Google Sheet
- Access limited to named people

### Out of Scope
- Editing data in PlanX; writing to the sheet or to Plane
- Trends and history charts, rupee values, forecasts
- Email and AI-written text

## 5. The sheet
Tab `Allocation`, one row per client, product, stage, segment and date:

| Column | Meaning |
|---|---|
| Client | A name or spelling from the client list |
| Product | Free text, such as `Two-wheeler` |
| Stage | `Pre-due`, `Bucket` or `Settlement/NPA` |
| Segment | Optional, such as `B1` or `B2` |
| Allocated LANs | Whole number of loan accounts |
| Benchmark % | 0 to 100 |
| Actual % | 0 to 100; may be blank |
| As of | `YYYY-MM-DD` |

Tab `Comments`, one row per comment:

| Column | Meaning |
|---|---|
| Client | As above |
| Product | Optional |
| Date | `YYYY-MM-DD` |
| Lender person | Who at the lender said it |
| Comment | Text |
| Our owner | Who on our team follows up |

The first row of each tab holds these column names.

## 6. Functional Requirements
FR-001: The measure follows the stage: `Pre-due` is Bounce %, `Bucket` is
Collection %, `Settlement/NPA` is Resolution %.
FR-002: For Collection and Resolution, higher is better: Green at or above the
benchmark; Amber below it by no more than 10% of the benchmark (36 to under 40
against 40); Red below that. For Bounce, lower is better: Green at or below the
benchmark; Amber above it by no more than 10% of the benchmark; Red above that.
FR-003: With no actual value, health is `No data`.
FR-004: For each client, product, stage and segment, only the row with the
latest `As of` date is shown.
FR-005: The user picks `All clients` or one client from the client list
(`PLANE_CLIENTS`).
FR-006: `All clients` lists each client that has data: allocated LANs, the
number of Red, Amber, Green and No data lines, and the latest comment. Clients
with more Red lines come first, then more Amber, then by name.
FR-007: One client shows, per product: stage, segment, allocated LANs, measure,
benchmark, actual, difference in percentage points, health and the as-of date,
then its comments, newest first, with lender person, our owner and date.
FR-008: A row that cannot be used (unknown stage, bad number or date, no client)
is left out, and the tab says how many and which row numbers.
FR-009: A client in the sheet but not in the client list is shown and marked
`Not in client list`.

## 7. Business Rules
BR-001: Percentages are not averaged across lines; each line keeps its own
health.
BR-002: Only the admin sign-in and the email addresses in the server setting
`HEALTH_VIEWERS` may see the tab or receive its data. With the setting empty,
only the admin sign-in may. The server enforces this on every request.
BR-003: No client data is written in code, tests, specs or logs. The repository
is public.

## 8. User Journey
A permitted lead opens `Sales & Client Service`, then `Insights`, then
`Client health`, sees which clients have Red lines, picks one, and reads its
product lines and comments.

## 9. Edge Cases
- Sheet not set up: the tab says what is missing
- Sheet cannot be read, or a column is missing: a plain message, no partial data
- A client with comments and no allocation, or the reverse: shown
- Two rows for the same line and date: the lower row wins
- Not permitted: no tab, and the data request is refused

## 10. Data Requirements
PlanX stores nothing. The server reads the sheet with a read-only Google service
account and may keep the result for up to 5 minutes; `Refresh` reads it again.
The sheet is shared only with that account and the people who maintain it. It is
never published to the web.

## 11. API Requirements
A new signed-in, permission-checked endpoint, `/api/client-health`. It is not in
the middleware's open list.

## 12. Acceptance Criteria
AC-001: The sub-tab appears only in the Sales view, only for permitted users.
AC-002: A signed-in user who is not permitted gets 403 and no data; a signed-out
request is refused.
AC-003: Health follows FR-001 to FR-004, including the exact boundaries.
AC-004: Both screens follow FR-005 to FR-007 and FR-009.
AC-005: Bad rows and sheet problems follow FR-008 and section 9.
AC-006: Health is shown in words as well as colour; works by keyboard, in both
themes and at 375px.
AC-007: Rules and access have automated tests with made-up data; type check and
production build pass; no new dependency.

## 13. Non-Functional Requirements
- Security: read-only access to one sheet; the service account key stays in the
  server settings and is never logged or sent to the browser
- Performance: the sheet is read only when the tab is opened or refreshed

## 14. Dependencies
The owner creates the Google service account and the sheet, shares the sheet
with the account, and adds `HEALTH_SHEET_ID`, the account's email and key, and
`HEALTH_VIEWERS` in Render. `PLANE_CLIENTS` must be active, with every lender
in it.

## 15. Open Questions
None blocking. Recommended and open to change: Sales view only, and an optional
`Segment` column.

## 16. Definition of Done
Every acceptance criterion is verified, and the owner has checked real sheet
data on the live site.
