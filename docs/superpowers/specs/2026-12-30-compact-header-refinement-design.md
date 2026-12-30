# Refined icon-only group headers

## Design

Match the refined mockup: group icons sit along one left edge to distinguish group headers from ordinary tabs, whose favicons stay centered. The indicator has its own slot on the right.

| Group state | Left slot | Right slot |
| --- | --- | --- |
| Open | Custom icon, saved favicon, or initial | Thin, muted downward chevron |
| Folded | Same icon at the same position | Muted full tab count, without a pill |
| Empty or indicator hidden by its setting | Same icon at the same position | Empty |

The chevron and count share a theme-aware neutral color that adjusts for header tints, hover, and dragging. The group’s tinted background and icon treatment stay in place. The existing controls decide when an indicator appears; expanded-sidebar styling, normal tabs, folding, and keyboard behavior are unchanged.

## Implementation and verification

- In `tab-groups.uc.js`, replace the compact button’s centered flex row with a two-column grid. A fixed icon track prevents the icon from shifting when the indicator changes or disappears. Reuse the existing pseudo-elements and visibility rules; the initial shares the image’s track.
- Draw the open chevron as a thin CSS stroke instead of a text glyph. Give the folded count the same neutral color and remove its pill.
- In Zen 1.28, check that the icon’s horizontal position matches for open, folded with single- and multi-digit counts, empty, and hidden indicators. Check the fallback initial’s track, indicator contrast in light and dark modes (including switching appearance without tab activity), and that ordinary tabs and expanded headers keep their layout.
- Run `node --test`, `node --check tab-groups.uc.js`, and `git diff --check`.
