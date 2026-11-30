# Review: dark and light toggle (2026-11-30)

TypeScript review: no findings. Release risk noted: no fallback for browsers
without `light-dark()` (see TESTS.md).

The two screen files differ from the previous commit only by the scripted colour
conversion and 7 hand edits (toggle, two opacities, one button outline),
checked by re-running the conversion on that commit.

Not run: the impeccable design audit.
