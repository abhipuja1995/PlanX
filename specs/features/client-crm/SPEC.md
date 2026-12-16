# FEATURE SPECIFICATION

Status: Approved
<!-- Drafted 2026-12-15 from the owner's answers: users = everyone; decision = the whole path from
sales funnel to client servicing; client names and project details may go to an AI model.
Approved by the owner on 2026-12-16 ("approve client crm spec and start with without LLM").
Build order: phase 1 = everything except the AI (FR-001 to FR-003, FR-006, FR-011, FR-013,
AC-001, AC-002, AC-009); phase 2 = the AI (FR-004, FR-005, FR-007 to FR-010, FR-012, FR-014,
the rest of the ACs). Pushing needs a separate OK. -->

<!-- Clarified 2026-12-16 while building: `move to the next stage` (FR-006) applies to a sales
client that is not Live, has no open work and has at least one finished item. A client with
only meeting notes, and a servicing client with nothing open, get `no action`. -->

## 0. Scope of this build
Phase 1 puts the path, the next step and the `Needs attention today` list into the `Clients`
view, inside each client's card. The `Write status` button arrives in phase 2.

## 1. Feature Name
Client CRM: one page per client, from first meeting to servicing, with an AI summary,
next step and draft message

## 2. Problem
`CLIENTPROJ` (Sales & Client Service in Plane) holds every client's work, but the `Clients` view
shows two separate funnels and a list of counts. Nobody can open one client and see the whole
story: where it is, what is stuck, who owns it, and what to do or say next. People read tickets
one by one to answer that.

## 3. User Story
As a sales, client-service or leadership user, I want to open a client and see its whole path
with a short written status, the next step and a draft message, so that I know what to do
today without reading every ticket.

## 4. Scope
### In Scope
- A client page, opened from the `Clients` list in `Insights`, in the `Sales & Client Service` view
- One path per client: Meeting, Demo, Documentation and compliance, Integration, Live, then
  servicing (Requested, In progress, Waiting on client, Done), with the client's position marked
- Facts on the page: owner(s), open and overdue work, blockers, items waiting on the client,
  latest update, meeting notes
- AI text, on request, from those facts only: a status of at most 80 words, one suggested next
  step, and one draft message to the client
- A ranked `Needs attention today` list across all clients, at the top of the `Clients` view,
  for leadership and everyone else (rule-based, no AI call)
- Any AI service that speaks the common chat-completions format, chosen by three server settings
  (address, key, model). No provider is built in
- Read-only on Plane. Plane stays the only database

### Out of Scope
- Writing to Plane (stage changes, comments, tickets), sending any message, email ingestion
- Deal value, revenue, forecasts, contacts, contracts, history over time
- A chat box
- Other workspace views
- Changes to the daily or weekly emails

## 5. Functional Requirements
FR-001: The client page reuses the client, stage and servicing rules of
`specs/features/client-funnel` and `client-names`. No second definition of a client or a stage.
FR-002: The page shows the path in order, one position marked for the client. A client in
servicing is shown past `Live`, with its servicing step counts.
FR-003: The page lists the facts named in Scope, each item linking to Plane.
FR-004: A `Write status` button asks the AI for the three texts in Scope. Nothing is generated
on page load.
FR-005: The AI receives only the fields in BR-002. Its answer is shown with the items it used
(key and title), so a reader can check it.
FR-006: The suggested next step is chosen from a fixed list by rule, and the AI only words it:
chase the client, fix an overdue item, assign an owner, set a date, clear a blocker, move to
the next stage, no action. The rule picks the first that applies, in that order.
FR-007: The draft message has `Copy` and nothing else. PlanX never sends it.
FR-008: The result is kept for the client for 12 hours in server memory and shown with its time.
`Write status` again replaces it. A restart of the server clears it.
FR-009: At most 200 AI calls a day in total; at most 10 a person a day. Over the limit, the
page says so and still shows the facts.
FR-010: When the AI is down, slow (over 20 s) or not configured, the facts and the rule-based
next step still show, with one plain line saying the written text is unavailable.
FR-011: Every user who can open the `Sales & Client Service` view can use the client page. No
extra permission.
FR-012: The AI is reached through three Render settings: `LLM_BASE_URL`, `LLM_API_KEY`,
`LLM_MODEL`, using the common chat-completions format. Changing the provider is changing
these settings, not the code. With any of the three missing, the AI is "not configured"
(FR-010). The existing Insights feature and `XAI_API_KEY` are not changed.
FR-013: The `Clients` view opens with a `Needs attention today` list of every client that is
delayed, quiet or blocked, using the same three tests as the daily client alert
(`specs/features/client-daily-alert`). Order: most reasons first, then most days overdue, then
longest since the last update. Each row shows the client, its stage, the reasons, the owner
and the rule-based next step of FR-006, and opens the client page. The first 10 show; `Show
all` lists the rest. A client with no reason is not listed.
FR-014: Ticket text for meeting notes (the description of items in the `Minutes of Meeting`
module) is sent to the AI with the facts, at most 2,000 characters per note and the 5 most
recent notes per client, with markup removed.

## 6. Business Rules
BR-001: No client name is written in code, tests, specs or logs. The repository is public;
tests use made-up names.
BR-002: To the AI go: client name, stage, servicing step counts, item titles and keys, item
states, labels, due dates, assignee names, dates of last update, and meeting-note text
(FR-014). Email addresses and phone numbers are removed from that text before sending. Not
sent: comment text, Plane ids, API keys, any other client's data. The owner agreed on
2026-12-15 that client names and meeting-note text may go to the AI.
BR-003: A prompt and an answer are not written to logs. A log line holds the client count,
status and duration only.
BR-004: The AI may not state a fact that is not in what it was given. The prompt says so, and
the page says `Written by AI from the tickets shown` next to the text.
BR-005: A client dropped (`Client Dropped`) has a page with a `Dropped` mark and no AI button.

## 7. User Journey
A lead opens `Insights`, `Clients`, picks a client from the list, sees where it sits on the
path and what is overdue or waiting, presses `Write status`, reads three lines, copies the
draft message and sends it from their own mail.

## 8. Edge Cases
- Client with only meeting notes: path at `Meeting`, no open work, next step `no action`
- Client whose items are all done: a sales client not yet `Live` gets `move to the next stage`;
  any other gets `no action`
- Client with no stage label and no title match: `No stage`; the `move to the next stage`
  action is not offered, `assign an owner` or `no action` applies
- AI returns empty or malformed text: treated as unavailable (FR-010)
- Two users press `Write status` at once for the same client: one call, both see the result
- Plane unreachable: the page does not open; the existing error shows

## 9. Data Requirements
Same Plane data as `/api/client-report`, plus the description of meeting-note items, which the
current loader (`lib/plane-load.ts`) does not read. It is fetched only when `Write status` is
pressed, for that client's notes only, never for the list or the emails, so the Plane request
count and the rate limit are not affected by page views. No new storage. New server settings
in Render: `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`. No client data in the repository.

## 10. Acceptance Criteria
AC-001: The client page shows the same stage and servicing counts as the `Clients` list for
the same client (unit test).
AC-002: The next-step rule picks the first applicable action in the order of FR-006 (unit test,
one case per action).
AC-003: The AI request contains only the fields of BR-002 (unit test on the request builder).
AC-004: With the AI down, slow or unconfigured, the page returns facts and next step, status
200 (unit test with a failing fake).
AC-005: A second `Write status` within 12 hours is served from memory when not forced; the
button forces a new call (unit test).
AC-006: The 11th call from one person in a day, and the 201st in total, are refused with a plain
message (unit test).
AC-007: No prompt, answer or client name appears in logs (unit test on the log call).
AC-008: With `LLM_BASE_URL`, `LLM_API_KEY` or `LLM_MODEL` unset, the page says the written
text is unavailable and the facts show (unit test). The request goes to the address in
`LLM_BASE_URL` with the model in `LLM_MODEL` (unit test with a fake server).
AC-009: The `Needs attention today` list holds exactly the clients the daily client alert would
list for the same data, in the order of FR-013 (unit test, same fixtures as the alert).
AC-010: Meeting-note text is cut to 2,000 characters, limited to the 5 most recent notes, has
markup, email addresses and phone numbers removed, and is not requested when the page or list
loads (unit tests).
AC-011 (live): for one real client, the status matches the tickets and notes shown and the
draft can be copied; the owner confirms the text is usable. The list matches a `?dry=1` call
of `/api/client-daily` for the same day.

## 11. Decisions
2026-12-15, owner: (1) the AI is any service reachable with an API key, set in Render, not a
fixed provider (FR-012); (2) meeting-note text may go to the AI (FR-014, BR-002); (3) leadership
gets the ranked `Needs attention today` list in the first release (FR-013).

## 12. Open Questions
1. Which provider and model to use first? Any service with the common format works. The owner
   supplies the key in Render; nothing else is needed from the code.
