# Plan: Workspace selector

1. Failing unit test for `lib/dashboard-views.ts`, then the module.
2. Wire it into `app/page.tsx`.
3. Tests, type check, production build.
4. Browser checks against a fake Plane server in a scratch copy: all choices
   and tabs, filters, bug figures, late AI response, refresh, keyboard, phone
   width. AI requests are stubbed in the browser; nothing goes to xAI.
5. Design check (impeccable detector), React review, record results.
