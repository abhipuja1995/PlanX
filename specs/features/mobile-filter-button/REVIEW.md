# Review: filter button on phones (2026-11-30)

TypeScript review: no critical, high or medium findings; two low ones from
reading the styles.

| Finding | Outcome |
|---|---|
| Low: the scrolling tab row cut off the keyboard focus outline | Fixed; outline drawn inside the tab, checked with the keyboard |
| Low: underline above the divider, and rows of different height between tabs | Fixed; at 375px every tab measured the same height, with no gap |

The two fixes were checked in the browser; they were not reviewed again.
