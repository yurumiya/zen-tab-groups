# Compact Clear Button Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan inline. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Match the centered list × Clear control in the compact sidebar mockup.

**Architecture:** Keep the existing divider and HTML button. Give only the compact Clear row equal flexible line segments and replace its icon mask with an inline SVG.

**Tech Stack:** Zen chrome CSS, SVG, Marionette, Node.js.

**Spec:** `docs/superpowers/specs/2026-12-31-compact-clear-list.md`

## Global Constraints

- Keep the existing 24 × 24 CSS px button, tooltip, accessible name, and click and keyboard behavior.
- Keep ordinary separators, the top Clear control, and the expanded layout as they are.
- Bump to 1.8.7. Obtain an independent GREEN verdict on the exact commit before release.

## Review Focus

- The button should line up with the tab icons in both directions and at narrow widths.
- Both halves disappear together with the divider line disabled.
- Line-only separators and expanded Clear retain their layout.
- Click, Enter, and Space clear eligible tabs only; top Clear remains available when no replacement exists.
- The patch version, UTC update timestamp, and changelog agree.

### Task 1: Center and restyle the compact divider control

**Files:** `tab-groups.uc.js`, `README.md`, `theme.json`, `CHANGELOG.md`. Reuse `tests/icon-only-header.test.cjs` and the local Zen compact fixture.

- [ ] In the live fixture, check button center against the tab favicon, equal line tracks, a list × mask, and a centered button with both lines hidden. Run against the base; expect alignment and icon assertions to fail.
- [ ] Style `.zsg-rest[zsg-clear]` inside the compact rules with symmetric padding and equal flexible line segments around the existing button. Add a foreground-colored list × mask to `.zsg-rest-compact-clear::before`. Keep the existing accessible name and action.
- [ ] Repeat the fixture on Zenppuccin and stock Zen in LTR and RTL; check normal and compact density, line-off, expanded, keyboard action, and top fallback. Run `node --test` and syntax and diff checks.
- [ ] Update the README icon description, version and UTC timestamp in `theme.json`, and patch entry in `CHANGELOG.md`. Commit the docs and change, then obtain independent review. Keep publication out of this task.
