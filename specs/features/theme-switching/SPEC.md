# FEATURE SPECIFICATION

Status: Approved
<!-- Approved by the owner on 2026-11-30, choosing "Follow device, push": the
first visit follows the device setting; push to main once the checks pass. -->

## 1. Feature Name
Dark and light themes with a toggle

## 2. Problem
PlanX has only a dark theme, including during the day.

## 3. User Story
As a PlanX user, I want to switch between dark and light myself, so that the
dashboard is comfortable to read.

## 4. Scope
### In Scope
- A light theme next to the current dark theme
- A `Dark` / `Light` toggle in the dashboard header
- The login page, and the dashboard with all four tabs, including filters,
  tables, badges, cards, charts, loading, empty and error states

### Out of Scope
- The daily email
- A toggle on the login page
- Switching by time of day
- A way to return to the device setting after using the toggle
- Saving the choice per user or across devices
- Updating other open tabs before they are reloaded
- Layout, content or data changes; new dependencies

## 5. Functional Requirements
FR-001: The toggle switches between dark and light.
FR-002: With no saved choice, the theme follows the device's light or dark
setting, also when that setting changes while the page is open.
FR-003: A change applies at once, without a reload or new data requests, and
keeps the current tab, workspace and filters.
FR-004: The choice is remembered in the same browser, also after sign-out.
FR-005: The login page uses the remembered choice.

## 6. Business Rules
BR-001: The saved choice decides the theme. Without one, the device setting
does.

## 7. User Journey
A user on a dark device opens PlanX and sees the dark theme. They switch the
toggle to light. It stays light, including after a reload and on the login page.

## 8. Edge Cases
- Browser storage blocked or unreadable: the device setting is used, and the
  toggle still works until the page is reloaded
- The device states no preference: light, as the browser reports it
- An unknown stored value: treated as no saved choice
- Loading a page: it must not first show the wrong theme

## 9. Data Requirements
Only the choice is stored, in the viewer's browser. Nothing is sent to a server.

## 10. API Requirements
No change.

## 11. Acceptance Criteria
AC-001: With no saved choice, pages match the device setting and change with it.
AC-002: The toggle changes the theme at once (FR-003), and the choice survives a
reload and sign-out.
AC-003: Pages load in the correct theme with no visible flash of the other.
AC-004: The login page and all four tabs are complete in both themes, with no
unreadable or invisible text, borders, charts or controls. Browser controls such
as date pickers and select lists match the theme.
AC-005: In both themes, normal text has at least 4.5:1 contrast. Large text,
the control outlines needed to identify a control, and focus indicators have at
least 3:1. States and priorities stay as easy to tell apart as they are today.
AC-006: The dark theme keeps today's look, apart from changes needed for AC-005.
AC-007: The toggle works with a keyboard, has an accessible name, shows its
current state and focus, and fits a phone-width screen.
AC-008: The handling of the stored value has an automated check with no new
dependency. Type check and production build pass.

## 12. Non-Functional Requirements
- Performance: switching makes no new requests
- Security: the stored value is accepted only if it is `dark` or `light`. Any
  script added to prevent a flash contains no user or server data
- Accessibility: AC-005 and AC-007
- Design: both themes use one shared set of named colours, so a colour is changed
  in one place
- Reliability: the page stays usable if the theme cannot be saved
- Scalability: no change

## 13. Dependencies
None. A push to `main` deploys to every Render service that follows it.

## 14. Open Questions
None. Answered 2026-11-30: follow the device setting until the toggle is used.

## 15. Definition of Done
Every acceptance criterion is verified, with the login page and all four tabs
checked in both themes at desktop and phone width.
