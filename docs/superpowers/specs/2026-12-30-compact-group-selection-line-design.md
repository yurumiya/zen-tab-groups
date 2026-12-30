# Compact group selection line — 1.8.2

## Design

With **Line along tabs** enabled in the icon-only sidebar, the group line can partly cover the active-tab stripe. Live inspection in Zen 1.28b identified the reference stripe as Zenppuccin’s active-tab bar: it is 3 CSS pixels wide and starts 1 CSS pixel inside the tab background. Stock Zen uses its selected-tab fill.

- On inactive group rows, draw a 3 px group line flush with the card’s outer start edge, with no horizontal gap.
- On the active row, omit the group line entirely. Zenppuccin’s bar retains its own color and 1 px inset when enabled. The group line resumes on the neighboring rows, and the **Whole group** background stays continuous.
- Keep the line within the rounded ends of the card. A folded group draws lines only for visible rows. A split view is one sidebar row; when it contains the active tab, interrupt the group line for that row.
- Keep the existing **Line along tabs** switch. The expanded sidebar, ungrouped tabs, favicon positions, and keyboard focus indicators keep their existing behavior.

The interrupted design uses the mod’s existing per-row line and leaves the active-tab styling alone. The integrated alternative would require drawing or aligning a replacement selection segment; it is outside this patch.

## Implementation and verification

1. Start from the released `1.8.1` code. Use the measured 3 px width from Zenppuccin’s `background-size` rule; the theme does not expose a sizing token for it.
2. Update the compact group-line styles in `tab-groups.uc.js`. Remove the horizontal inset inside the card, keep the line clear of the rounded ends, and use the existing selected-tab state to interrupt the line for an ordinary row or its split wrapper. The active row’s group line should disappear without a tab move or a fold/unfold action.
3. Compare before and after in Zen. Check active tabs at the top, middle, and bottom of a section; a single-member section; a folded section with a visible active tab; and a split view. Confirm that the theme’s bar remains visible, the line returns on deselection, and a multiselected but inactive row keeps the line. Check with **Line along tabs** off, in the expanded sidebar, and with stock Zen styling.
4. Move keyboard focus to an inactive grouped tab without selecting it. Check that the group line remains visible and does not paint over the native focus outline. Repeat with the focused tab multiselected, with **Whole group** and **None** backgrounds. Check both panes of a native split wrapper with Zenppuccin.
5. Run `node --test`, `node --check tab-groups.uc.js`, and `git diff --check`. Once verified, bump `theme.json` to `1.8.2`, refresh its UTC `updatedAt`, and add the fix to `CHANGELOG.md`.
