# Compact split snaps

Show the slim bracket, shared fill, and active-pane accent for compact splits of two to four ordinary tabs. Put a centered divider at each adjacent gap. Only pointer hover on that divider shows `—//—`; hovering a pane or focusing a divider by keyboard leaves `——` visible. Keep a distinct focus outline and the existing per-pane close controls.

Cut in sidebar order. For four tabs the outcomes are `1 | 234`, `12 | 34`, and `123 | 4`. For three tabs the two end cuts detach only the outer tab. A two-pane cut still produces two standalone tabs. A cut neither closes nor reloads a page. Keep selection on the same tab for larger splits and return keyboard focus to a surviving pane or, if Zen can't focus that pane, its split's divider.

For a middle cut keep the pair containing the active pane, or the first pair if neither is active, in the original split. Detach the other two individually and rejoin them without activating the new pair. Snapshot the outgoing pair's orientation, order, and pane proportions from Zen's layout tree before modifying it. Preserve meaningful proportions within a shared branch; use equal sizing if the old panes don't share a meaningful ratio.

This preserves more of Zen's original layout than dissolving and rebuilding all four panes, and gives each gap a predictable action. Three- and four-pane cuts use Zen's legacy splitter, the installed Zen version's implementation for larger splits. Native two-pane wrappers retain their existing separation command. Expanded mode, temporary pickers, pinned tabs, and Glance stay native. No version bump or publication for this evaluation.
