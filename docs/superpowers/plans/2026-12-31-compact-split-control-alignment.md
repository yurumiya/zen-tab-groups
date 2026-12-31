# Compact Split Control Alignment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan inline. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Center the split divider and make both close buttons line up with ordinary compact tabs without clipping.

**Architecture:** Adjust only compact two-pane CSS in `tab-groups.uc.js`. Reuse the existing live Zen fixture for layout and hit testing.

**Tech Stack:** Zen browser chrome CSS, Marionette, Python, Node.js.

**Spec:** `docs/superpowers/specs/2026-12-31-compact-split-control-alignment.md`

## Global Constraints

- The divider retains its 20 × 14 CSS px hit area; close and unlink remain separate actions.
- Keep both glyphs, keyboard behavior, rounded cards, and expanded-sidebar behavior.
- No release bump. An independent GREEN verdict is required on the exact commit before release.

## Review Focus

- The legacy container's rounded corner clips the top button even when its center is clickable.
- The divider and bottom close button share vertical space in both split implementations.
- Logical inline positioning must mirror in RTL and hold at both densities and scales.
- Browser theme overrides must preserve the same close alignment in Zenppuccin and stock Zen.
- Moving the controls must preserve hover glyphs, keyboard unlink, and close with multiselection.

### Task 1: Compact split geometry

**Files:** Modify `tab-groups.uc.js`; extend the existing local `check-phase2.py` fixture for this verification.

**Interfaces:** `.zsg-split-separate`, `[zsg-split-pair]`, and the native `.tab-close-button`.

- [ ] Measure divider center against both favicon centers and both close centers against the ordinary close button. Assert the divider is 20 × 14 CSS px, rectangles do not overlap, and hit testing succeeds near the top and outermost arc of the top close button.
- [ ] Run against current Zenppuccin legacy layout. Expected: alignment and rounded-corner hit checks fail.
- [ ] Remove the divider's asymmetric inline inset, move only the legacy close buttons inline-end, and adjust the legacy clip allowance just enough for their overhang.
- [ ] Repeat the geometry checks across both layouts, themes, directions, densities, and scales. Expected: all checks pass. Exercise pointer and keyboard unlink, SVG states, and single-pane close under multiselection using the existing fixture.
- [ ] Run `node --test`, `node --check tab-groups.uc.js`, `node --check tab-groups/settings.js`, and `git diff --check`. Expected: no failures.
- [ ] Commit the fix with the docs and get an independent review of that exact commit. Leave the branch local.

For the headless geometry check, disable motion and hide the workspace overlay scrollbar in the fixture only. At 2×, the smaller headless viewport can make that scrollbar intercept the close button on ordinary tabs as well as split panes.
