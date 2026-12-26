# Icon-only sidebar group count

## Intent

Make sections identifiable and usable in Zen 1.28’s icon-only sidebar. A section gets a tab-sized button with a tinted initial, a small arrow when open, and its tab total when folded, following the approved HTML mockup. The initial works for site sections and collections without requiring an icon fetch.

## Behavior

- Point at or focus the button to identify the group; its accessible name and tooltip include the section name and current tab count.
- Click it or activate it with the keyboard to toggle the existing fold state. Right-click and header dragging retain their existing behavior.
- The badge shows the full section tab total when folded, including a selected tab or tabs in a split view. It updates with membership. It does not appear when the section is open or empty, or when the existing tab count preference is set to **Never**.
- Saved and automatic sections use the same control. Switching sidebar modes displays the appropriate header without changing group membership or fold state.

## Approaches

Extend the existing custom header with a compact-only button. It can reuse the mod’s workspace, count, and folding logic. A chevron-only header fits but cannot distinguish groups at a glance. Native Zen folders would change the grouping model and how the mod handles tabs.

## Constraints

- Target Zen 1.28’s existing icon-only mode; preserve the expanded sidebar and its settings.
- Reuse existing tab membership, count, and collapse state.
- No new preference, dependency, notification detection, or change to how folded tabs are hidden.
