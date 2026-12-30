# Integrated compact group indicator — 1.8.4

Replace the interrupted line in the icon-only sidebar with one continuous track. The temporary 1.8.1 overlap preview is the comparison point: its two marks were offset and the group line painted over the accent.

## Appearance

- Draw the 2 CSS px group line in the group color, starting 2 px inside the card's inline-start edge. Square joins keep adjacent rows seamless. Clip the line to the card's rounded bottom so it remains visible below the accent even on the last active row. Without group colors, use a solid neutral line that stays the same color on keyboard focus.
- Center the active segment on that same track: 4 px wide, starting 1 px inside the edge, spanning the middle 60% of the active tab background, with rounded ends. The accent covers the thin line where they meet; group color remains visible above and below it.
- Use Zenppuccin's accent color when available. With stock Zen, use the system accent color.

## Behavior

- With **Line along tabs** enabled, Tab Groups owns the active accent on grouped icon-only tabs. It replaces the theme's active bar there. With the switch off, Zen or the theme supplies the indicator.
- A split view shares one line, and the accent follows the active pane. Folded-away rows draw nothing. An inactive multiselected tab keeps the group line; keyboard focus remains legible over the line and accent.
- Keep the Whole group tint, upper-right close button, and centered favicons. The expanded sidebar and ungrouped tabs retain their original indicators.
- Zen 1.28b with Zenppuccin is the reference environment. Other theme-specific indicator rules are outside this change.

## Verification

Compare Zenppuccin at 1× and 2×. Check solid joins and the color change where the active segment covers the thin line. Toggle **Line along tabs**, switch tabs and split panes, and check folded sections, inactive multiselection, keyboard focus, stock Zen, and the expanded sidebar. Run the Node suite, syntax check, and diff check before versioning the result as `1.8.4`.
