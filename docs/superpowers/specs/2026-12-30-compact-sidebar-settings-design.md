# Settings in the icon-only sidebar

Extend the existing appearance and Clear preferences to Zen 1.28’s icon-only sidebar. Keep the existing header icon alignment, center ordinary tab favicons, and preserve expanded-sidebar styling and section actions. No new preferences.

## Header indicator

One fixed slot beside the icon displays the first eligible item:

1. The full tab count for **Always**, or for **When folded** on a folded section.
2. A neutral chevron when **Collapse arrow** is not **Hidden**. It points down when open and sideways toward the inline end when folded. The left/right-of-name preference still applies to the expanded header.
3. A short solid rule with the section tint (or a neutral color when uncolored) if **Line in headers** is enabled. Otherwise the slot is empty.

Empty headers show no indicator. Existing label, tooltip and keyboard behavior remain, including the full count in the label regardless of the visual indicator.

## Group styling

**Whole group** uses the expanded sidebar’s joined card treatment in compact mode. The header and visible member rows share the same width and base tint, controlled by **Background strength**. The compact button adds no separate tint in this mode. Round the top of the header and the bottom of the last visible member row, with square edges where they meet. A header without visible members keeps all four corners. Space separates cards, not the rows inside them.

A split view is one sidebar row. Selected or multiselected rows that remain visible in a folded section are part of its card; hidden rows do not leave gaps or take the bottom corners with them. The chevron and count retain contrast adjustment. **Line along tabs** keeps its existing start-edge line without shifting the favicons. Other background choices and the expanded sidebar keep their current styling.

## Divider Clear

When **Zen’s Clear button** is set to **On the divider** or **Both**, the compact divider uses an icon with a tooltip, accessible name and native button keyboard activation. It runs the existing ungrouped-tab Clear action; it is separate from folding or clearing a group. **On the divider** hides Zen’s top control only if the divider control exists. **Both** keeps the top control. **Top** never creates a divider button. A hidden divider line does not hide its button. In compact mode, reveal Zen’s top icon when it is available, respecting Zen’s own Clear toggle and separator visibility.

## Implementation and checks

- Reuse existing section membership, fold state, color calculation and divider action in `tab-groups.uc.js`; use compact-only styling where the layouts differ.
- Check the priority matrix and unchanged icon position in Zen, including no count, no chevron, no rule and empty states. Check tint and edge line on ordinary and split rows, and folded-row visibility.
- Compare compact and expanded **Whole group** cards visually in Zen. Check the tint and width at the header seam, bottom corners for single and multiple rows, section spacing, and folded cards with and without a visible member (including a split view).
- Check divider placement with and without available space for a divider, pointer and keyboard activation, and what Clear closes. Run `node --test`, `node --check tab-groups.uc.js`, and `git diff --check`.
- The compact settings shipped in `1.8.0`; the joined **Whole group** card is the `1.8.1` fix recorded in `theme.json` and `CHANGELOG.md`.
