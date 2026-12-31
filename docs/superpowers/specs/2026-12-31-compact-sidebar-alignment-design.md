# Stage 1: Compact sidebar alignment

Draft for review.

## Goal

In Zen's vertical icon-only sidebar, give regular grouped and ungrouped tabs the same close-button placement. Align split-pane favicons with standalone favicons and eliminate the horizontal jump of the grouped active accent when switching panes.

## Behavior

- Move the existing close button to the upper inline-end corner (top right in LTR) of regular unpinned tabs. Match the grouped tab's existing placement, including the `-2px` inline-end inset. Keep Zen's existing close-button visibility, hit area, and action. Pinned tabs, Glance tabs, and the expanded sidebar keep their current behavior.
- In both legacy `tab-group[split-view-group]` and native `tab-split-view-wrapper` layouts, each split favicon uses the same horizontal center as a standalone favicon in the same normal-tabs section, within 0.5 CSS px. Selection, hover, and the appearance of a close button must not shift the icon. Centering works independently of grouping, tint, and the **Line along tabs** setting.
- For grouped splits with **Line along tabs** on, the continuous 2 CSS px track remains 2 px inside the card's inline-start edge. The 4 CSS px active accent remains 1 px inside that same edge and occupies the middle 60% of the active pane. Its horizontal center stays within 0.5 CSS px of the track center from the first frame that shows the newly selected pane's accent, in both directions. Keep the existing muted track and contrast-adjusted group accent colors. With the setting off, Zen or the theme supplies the active indicator.
- Preserve the current split enclosure and selected fill for this stage, as well as keyboard focus, folded groups, multiselection, continuous group tint, and rounded card ends. No settings or sidebar redesign.

## Approach

Reuse the existing compact close-button rule with a broader, explicit regular-tab scope. Compare split and standalone geometry in live Zen and correct the demonstrated source of the offset at the closest shared layout boundary. Use the same stable horizontal reference as the group track for split accent placement if the trace shows the accent uses a moving reference. A fixed per-pane translation could match one screenshot but would depend on the theme's spacing and could leave the click-time jump intact.

## Acceptance

Use Zenppuccin as the reference and stock Zen as a cross-check. Test both split layouts, pane switching in both directions with normal animations enabled, line on/off, RTL, collapsed groups, and expanded and pinned controls. Run the Node suite, syntax and diff checks, and get an independent green verdict on the exact Stage 1 code commit before starting Stage 2.
