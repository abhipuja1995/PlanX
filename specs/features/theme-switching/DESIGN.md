# Design: dark and light toggle

- Colours: named tokens in `app/globals.css`, each `light-dark(light, dark)`.
  Dark values are today's, except where AC-005 needs more contrast.
- Which side applies: `color-scheme` on `<html>`. Default `light dark` follows
  the device, including live changes, and browser controls match. A saved choice
  sets `data-theme`, which fixes `color-scheme`.
- No flash: a fixed inline script in `<head>` applies the saved choice.
- `lib/theme.ts` (script and save), `components/ThemeToggle.tsx` (two buttons
  with `aria-pressed`, in the dashboard header).
- Colours made by adding transparency digits become `color-mix()`.
- Needs a browser with `light-dark()`: Chrome/Edge 123, Safari 17.5, Firefox 120
  or later.
