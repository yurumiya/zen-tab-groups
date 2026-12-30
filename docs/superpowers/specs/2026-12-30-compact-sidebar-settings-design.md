# Settings in the icon-only sidebar

Extend the existing appearance and Clear preferences to Zen 1.28’s icon-only sidebar. Keep the existing header icon alignment, center ordinary tab favicons, and preserve expanded-sidebar styling and section actions. No new preferences.

## Header indicator

One fixed slot beside the icon displays the first eligible item:

1. The full tab count for **Always**, or for **When folded** on a folded section.
2. A neutral chevron when **Collapse arrow** is not **Hidden**. It points down when open and sideways toward the inline end when folded. The left/right-of-name preference still applies to the expanded header.
3. A short solid rule with the section tint (or a neutral color when uncolored) if **Line in headers** is enabled. Otherwise the slot is empty.

Empty headers show no indicator. Existing label, tooltip and keyboard behavior remain, including the full count in the label regardless of the visual indicator.

## Group styling

**Whole group** extends the selected background tint behind the compact header and visible member rows, including a split view as one sidebar row. **Background strength** controls this tint. The compact chevron and count retain contrast adjustment on this background. **Line along tabs** draws a thin line along the start edge of visible member rows without shifting the favicons. Folded-away rows do not leave lines or gaps. Other background choices keep their existing behavior.

## Divider Clear

When **Zen’s Clear button** is set to **On the divider** or **Both**, the compact divider uses an icon with a tooltip, accessible name and native button keyboard activation. It runs the existing ungrouped-tab Clear action; it is separate from folding or clearing a group. **On the divider** hides Zen’s top control only if the divider control exists. **Both** keeps the top control. **Top** never creates a divider button. A hidden divider line does not hide its button. In compact mode, reveal Zen’s top icon when it is available, respecting Zen’s own Clear toggle and separator visibility.

## Implementation and checks

- Reuse existing section membership, fold state, color calculation and divider action in `tab-groups.uc.js`; use compact-only styling where the layouts differ.
- Check the priority matrix and unchanged icon position in Zen, including no count, no chevron, no rule and empty states. Check tint and edge line on ordinary and split rows, and folded-row visibility.
- Check divider placement with and without available space for a divider, pointer and keyboard activation, and what Clear closes. Run `node --test`, `node --check tab-groups.uc.js`, and `git diff --check`.
- Document the compact behavior in `README.md` and release as `1.8.0` in `theme.json` and `CHANGELOG.md`.
