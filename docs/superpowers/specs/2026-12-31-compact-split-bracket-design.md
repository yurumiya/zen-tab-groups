# Stage 2: Compact split-view bracket

Draft for review. Starts after Stage 1 passes review.

## Goal

Replace the rounded split enclosure that overlaps the group track with the bracket from the supplied mockup. Make split membership visible whether the split is active or inactive.

## Behavior

- In the vertical icon-only normal-tabs section, draw a slim, neutral bracket along the inline-end side of the split, spanning both panes. Keep a faint divider between the panes. Mirror the bracket in RTL. The bracket and divider are decorative: they do not reserve layout space, receive pointer events, or enter the focus order.
- An inactive split shows the bracket and divider over the normal sidebar or group tint. An active split adds one rounded fill behind both panes. Within a grouped split with **Line along tabs** on, only the active pane carries the bright accent, and switching panes keeps that accent horizontally centered on the continuous track. With the line off, keep Zen's or the theme's active indication.
- Remove only the decorative split enclosure in this compact scope. Preserve native keyboard focus and multiselection cues, visible group track and rounded card ends, Stage 1 favicon alignment, and close-button placement and hit targets. Apply the treatment to both legacy and native normal-tab split layouts; pinned tabs, Glance tabs, and the expanded sidebar retain their current visuals.

## Approach

Prefer the bracket to an inset version of the existing outline. An inset outline clears the track but still draws a full box around the selected fill. The bracket puts split membership on one side and leaves the opposite side free for group and pane selection. Reuse available wrapper styling for the bracket and selected surface; pick the exact stroke, inset, and divider contrast in Zen at real sidebar size.

## Acceptance

Compare inactive split, active top pane, and active bottom pane against the mockup in Zenppuccin. Check both split layouts at actual sidebar size, including grouped/ungrouped, RTL, line on/off, keyboard focus, and an exposed close button. Confirm the bracket has clearance from the close button and the group track remains visible. Get an independent green verdict on the exact Stage 2 code commit.
