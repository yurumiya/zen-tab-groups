# Icon-only Sidebar Group Count Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a compact section button and a folded tab count in Zen’s icon-only sidebar.

**Architecture:** Extend the shared header in `tab-groups.uc.js` with one HTML button whose activation follows the existing header click path. Feed the button from `updateHeader()` and let the already-used `zen-sidebar-expanded` attribute switch between the two layouts.

**Tech Stack:** Zen browser chrome JavaScript and CSS; Node’s built-in test runner.

**Spec:** [Icon-only sidebar group count](../specs/2026-12-26-icon-only-group-count-design.md)

## Global Constraints

- Target Zen 1.28’s existing icon-only mode; preserve the expanded sidebar and its settings.
- Reuse existing tab membership, count, and collapse state.
- No new preference, dependency, notification detection, or change to how folded tabs are hidden.

## Review Focus

- A selected tab or split-view member still contributes to the total.
- A folded section may change membership while its header is reused.
- An empty section and the **Never** preference must suppress the badge.
- Switching modes must not show the compact control beside the expanded header.
- Keyboard activation must use the same fold action as a click.

### Task 1: Add the compact header and folded count

**Files:** Modify `tab-groups.uc.js`; create `tests/icon-only-header.test.cjs`.

**Interfaces:** `makeHeader(label)` still returns the header, now with a `.zsg-compact` button. `updateHeader(header, section, tabs, opts, look)` updates that button’s name, expanded state, and count from the existing section inputs.

- [x] Add a Node VM test that exercises the real header functions with stub DOM elements. Cover open, folded, and empty header states, count updates, and the existing fold action.
- [x] Run `node --test tests/icon-only-header.test.cjs`. The original header failed on the missing compact control.
- [x] Add the button in `makeHeader()`, populate it in `updateHeader()`, and style it inside the existing icon-only CSS branch. Keep the expanded header and layout logic intact.
- [x] Run `node --test`, `node --check tab-groups.uc.js`, and `git diff --check`. Verify computed badge visibility for expanded, icon-only, folded, empty, and **Never** states in an isolated Zen 1.28 profile.
- [x] Request the independent review and address confirmed issues. Cover selected, non-matching, and closing split members through `layoutSection()` in the Node suite. In Zen, verify the focus tooltip and Enter/Space after focusing a native tab group. The original button incorrectly activated that native group; the fixed button activates only its own section.
