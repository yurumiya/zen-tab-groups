# Compact Split Snaps Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan inline. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every visible gap in a compact split cut the tabs into the two sides shown in the sidebar.

**Architecture:** Reuse the compact split treatment and existing divider button. Anchor one button to each adjacent pair. Use Zen's native detach and split operations and preserve the new pair's layout from a pre-cut snapshot.

**Tech Stack:** Zen chrome JS/CSS, Marionette, Node.js.

**Spec:** `docs/superpowers/specs/2026-12-31-compact-split-snaps.md`

## Global Constraints

- Cut in sidebar order, preserve the tabs and active view, and keep the close targets clear of the divider.
- Only the hovered divider shows the disconnect glyph. Keyboard focus remains visible.
- Preserve expanded mode, native two-pane wrappers, and temporary/pinned/Glance exclusions.
- No release changes.

## Review Focus

- Fresh inactive splits can have no rendered pane geometry yet; cutting one must not activate it or disturb another split.
- A 2+2 cut keeps the original wrapper and restores both siblings' orientation, order, and ratio for the rebuilt pair.
- A stale button must not cut a different boundary after panes move.
- Grouped and ungrouped spans keep the same bracket and active-pane treatment in both directions.
- Per-pane close and keyboard cut must stay independent of divider hover.

### Task 1: Implement and exercise gap cuts

**Files:** `tab-groups.uc.js`; reuse the local live Zen fixtures and run `node --test`.

- [ ] Reproduce missing three/four-pane gap controls in Zen. Check one gap per adjacent pair, pointer hover targeting, and keyboard focus.
- [ ] Generalize compact split decoration and anchor each button to its two panes. Validate current membership/order in its click handler.
- [ ] Cut outer tabs with Zen's single-tab detach. For 2+2, read the layout tree, detach twice and join the outgoing pair with its original relative geometry when possible.
- [ ] Test all five larger split cuts and a two-pane cut. Cover inactive splits, grouped layout, RTL and Compact density, selected tab identity, a resized 2×2, and no close or reload. Check expanded mode, keyboard focus, and close target geometry.
- [ ] Run the Node suite, syntax checks, and `git diff --check`; commit locally for review.
