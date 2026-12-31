# Phase 2: Compact split-view bracket and controls

Builds on Phase 1 (`1.8.5`, PR #15). Phase 2 ships in `1.8.6`.

## Goal

Replace the rounded outline that overlaps the group track with the bracket from the mockup. Make it clear which tabs form a split and which pane is active, and let users close one pane or separate the pair directly from the sidebar.

## Behavior

### Bracket, fill, and active pane

- In the vertical icon-only normal-tabs section, replace the decorative outline around a two-pane split with a slim, neutral bracket on the inline-end side, spanning both panes. Mirror the bracket in RTL. It takes no layout space and receives no input.
- A split that is active or hovered has one rounded fill spanning both panes. An inactive, unhovered split shows the underlying sidebar or group tint. Hovering a pane does not make it active.
- For grouped splits with **Line along tabs** on, keep the continuous 2 CSS px track at a 2 px inset and the active pane's 4 CSS px group-colored accent at a 1 px inset, covering the middle 60% of that pane's active surface. With the line off, grouped splits retain Zen's or the theme's active indication.
- Ungrouped splits have no group track. Their active pane has a single theme-colored accent (system accent fallback), regardless of **Line along tabs**. It follows the selected pane without shifting sideways. Inactive splits have no active-pane accent.

### Divider and close control

| Split state | Divider glyph |
| --- | --- |
| Not hovered, whether active, inactive, or keyboard-focused | **Connected** (`——`) |
| Pointer anywhere over the split, including either pane and the divider button | **Disconnect** (`—//—`) |

- The divider is always visible in both active and inactive splits. Use a small inline SVG with one horizontal stroke for connected and two horizontal segments plus two diagonal slashes for disconnect. Both glyphs share a baseline and footprint; hovering changes the glyph only. No external icon asset or dependency.
- The divider is a button labeled **Separate split view**. Its hit area stays in the same place across both states and does not overlap either close button. Keyboard focus adds a visible focus ring; it does not trigger disconnect artwork by itself. Enter, Space, and click invoke the same action.
- Separating a two-pane split returns both pages to standalone tabs without closing or reloading either. The action targets the split containing the button, including when a different split or tab is active. Preserve the selected tab where Zen's native action permits it, and return keyboard focus to a surviving pane if the focused divider is removed.
- Show Zen's existing **×** at the top inline-end corner of the hovered pane only. Keyboard navigation to a pane exposes its close control too. Closing it closes only that tab and leaves the other page open; it does not also activate the divider.

## Scope

Apply this treatment to grouped and ungrouped pairs of ordinary tabs in legacy and native split layouts. Keep Zen's existing behavior for larger splits, temporary pane pickers, pinned and Glance tabs, and the expanded sidebar. Preserve Phase 1 favicon centers and regular-tab close placement, native keyboard focus and multiselection cues, folded groups, continuous tint, and rounded group card ends. No new settings.

## Approach

The bracket leaves the group track clear; an inset outline would still frame the same area as the selected fill. Putting the unlink action on the divider gives it a discoverable place without a second control at the pane's corner. Reuse Zen's close buttons and split-out actions so Zen still manages the tab and split lifecycle.

## Acceptance

At actual sidebar size in Zenppuccin and stock Zen, check inactive, active top, active bottom, hover over either pane, and keyboard-only focus. Verify both split layouts, Normal and Compact toolbar density, RTL, line on/off, and grouped/ungrouped tabs. Check that the accent stays aligned from the first selected frame, the connected/disconnect glyph never changes on selection alone, and close and unlink have independent hit targets. Close and separate disposable splits and verify the resulting tab identities and count. Require an independent GREEN on the exact Phase 2 commit.
