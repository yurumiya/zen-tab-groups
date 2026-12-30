# Exact Group Color Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enter an exact RGB color in the per-group picker in 1.8.4.

**Architecture:** Add a text input and swatch to the existing picker. Normalize input before calling the existing `setColor(color)` path.

**Tech Stack:** Zen settings HTML, CSS, JavaScript, and Node's test runner.

**Spec:** [Exact group colors for 1.8.4](../specs/2026-12-31-group-color-hex-design.md)

## Global Constraints

- Use the existing section color field and backup format.
- Apply on Enter or focus loss and store the exact RGB value as lowercase `#rrggbb`.

## Review Focus

- Enter followed by blur must not save twice.
- Leaving the prefilled automatic value untouched must not create a custom color.
- A pending slider update must not overwrite a newer choice or apply to another group.

### Task 1: Add the hex field to the picker

**Files:** `tab-groups/settings.html`, `tab-groups/settings.css`, `tab-groups/settings.js`, `tests/settings-color.test.cjs`, `README.md`, `CHANGELOG.md`.

**Interfaces:** Consume `setColor(color)` with a canonical string, or `null` for automatic color.

- [ ] Add a picker regression that checks ` E85B76 ` and `#0A0b0C` save as `#e85b76` and `#0a0b0c`, invalid input leaves the color intact, and the review cases above preserve the intended color.
- [ ] Run `node --test tests/settings-color.test.cjs` and confirm the picker regression fails before implementation.
- [ ] Add the field and swatch next to **Any color** and commit valid edits on Enter or blur. Synchronize them through the existing picker update path. Document the field in the README and 1.8.4 notes.
- [ ] Run the picker regression, `node --test`, `node --check tab-groups/settings.js`, and `git diff --check`. Commit and independently review the exact 1.8.4 tip.
