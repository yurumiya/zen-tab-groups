# Stage 1: Compact Sidebar Alignment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put regular compact tab close buttons at the upper inline end, center split favicons, and keep the active split accent on the group track during pane changes.

**Architecture:** Extend the existing compact close-button rule and use live Zen measurements to isolate the split layout error before changing CSS. Keep changes in `tab-groups.uc.js`; use the existing Python/Marionette fixture pattern for rendered checks and the Node suite for section state and color regressions.

**Tech Stack:** Zen browser chrome CSS, JavaScript user script, Python 3/Marionette, Node test runner.

**Spec:** [Stage 1: Compact sidebar alignment](../specs/2026-12-31-compact-sidebar-alignment-design.md)

## Global Constraints

- Base the implementation on `origin/main` containing #14 (observed at `4e022ee` while drafting). Local `main` is at `a2edb32`; branch from the updated upstream tip at execution time and preserve the draft documentation.
- The close button matches the existing `-2px` inline-end inset. Pinned tabs, Glance tabs, and the expanded sidebar keep their current behavior.
- Each split favicon uses the same horizontal center as a standalone favicon in the same normal-tabs section, within 0.5 CSS px.
- The continuous 2 CSS px track remains 2 px inside the card's inline-start edge. The 4 CSS px active accent remains 1 px inside that same edge and occupies the middle 60% of the active pane. Its horizontal center stays within 0.5 CSS px of the track center from the first frame that shows the newly selected pane's accent, in both directions.
- With **Line along tabs** off, Zen or the theme supplies the indicator. Preserve the muted colors, split enclosure, selected fill, native focus, tint, folded groups, multiselection, and rounded card ends. The bracket belongs to Stage 2.

## Review Focus

- Native and legacy wrappers may use different boxes for tabs and accent painting: record and check both in Task 2.
- Reduced motion in the existing fixture may hide the transient jump: reproduce with normal motion and sample from before the click in Task 2.
- With line and whole-group tint off, an alignment rule nested under either setting will never apply: check that combination in Task 2.
- RTL can expose a hard-coded physical inset: verify mirrored controls in Task 1 and the shared track center in Task 2.
- Zen's ancestor layout and visibility rules can affect pinned, Glance, expanded, hover, and focus controls even when the selector looks right: compare against the baseline in Tasks 1 and 2.

## Task 1: Match close-button placement

**Files:** Modify `tab-groups.uc.js`, in the compact close-button rule below `.zen-workspace-normal-tabs-section`. For rendered assertions, adapt the fixture at `/private/var/folders/dh/h043_4g962lfmr3p54z7ll0w0000gn/T/opencode/test-compact-selection-line.py` in a separate local script; use the existing `first`, `outside`, and split fixtures.

**Interface:** Existing `.tab-close-button` under `tab > .tab-stack > .tab-content`. The task changes CSS scope and uses the existing Zen close control.

- [ ] **Record the failing placement.** Hover a grouped and an ungrouped ordinary tab. In compact vertical mode assert that each button's computed `insetInlineEnd` is `"-2px"` and its rendered end position relative to the tab content matches the grouped control. Under the unmodified CSS, the ungrouped tab should fail. Capture baseline visibility and placement for pinned, Glance, and expanded controls.
- [ ] **Extend the existing rule.** Keep the compact root, vertical orientation, and `:not([expanded])` guards. Match regular tabs in the normal-tabs section, excluding `[pinned]` and `[zen-glance-tab]`, and preserve the direct child path to the close control. Keep `inset-inline-start: auto` and `inset-inline-end: -2px`.
- [ ] **Verify the rule.** Re-run the measurements in Zenppuccin and stock Zen. Check LTR and RTL, with line off as well as on. Verify hover visibility and click the close button on a disposable ungrouped tab; only that tab should close. Compare pinned, Glance, and expanded controls with the baseline.
- [ ] **Commit the close-button CSS** as its own change.

## Task 2: Center split favicons and stabilize the active accent

**Files:** Modify compact CSS in `tab-groups.uc.js` near `--zsg-row-edge`, the grouped accent selectors, and `--zsg-active-pane` as required by the trace. Extend the local Marionette regression from Task 1. Use `tests/icon-only-header.test.cjs` for the existing split state, card and accent-color checks; Node fixtures do not measure rendering.

**Interfaces:** Legacy `tab-group[split-view-group]` with `.tab-group-container`; native `tab-split-view-wrapper`; ordinary tab and pane `.tab-stack` and `.tab-background`; existing `[zsg-split]`, `[selected]`, and `--zsg-row-edge`. Keep the existing color and line ownership paths.

- [ ] **Capture the failing baseline.** Reuse `gBrowser.addTabGroup(..., { forSplitView: true })` and `gBrowser.addTabSplitView(...)` from the fixture. Give the standalone tab and both panes the same visible favicon. Compare their rendered center X coordinates; `Math.abs(paneIconCenterX - standaloneIconCenterX) <= 0.5` must hold in every selection state. Measure the wrapper, pane, stack and content boxes and inspect the winning padding, margin, sizing, and transform rules to identify where the offset enters.
- [ ] **Trace both pane switches.** Remove the fixture's forced reduced motion for this check. Start a `requestAnimationFrame` sampler before each real pane click. Record the selected pane, wrapper and pane bounds, track and accent containing blocks and computed insets, and any active CSS transitions through settlement. Where bounds are uncertain, confirm the painted centers in frame captures. Assert `Math.abs(accentCenterX - trackCenterX) <= 0.5` on each sampled frame that shows the new pane's accent, and check width and height at rest. Record which reference moves before editing. If the jump does not reproduce, document the exact configuration and trace instead of guessing at a correction.
- [ ] **Correct the demonstrated causes.** Adjust the closest split layout rule responsible for shifting the icon, under the compact vertical normal-tabs scope and independent of the line/tint toggles. If the trace shows the accent is using a moving horizontal reference, derive its inline position from the same stable card edge as the track; preserve the pane-relative vertical geometry, including the legacy zero-width-background case. Validate each change with its own failing measurement before moving on.
- [ ] **Run the full live matrix.** Check both wrappers and both switch directions in Zenppuccin, then cross-check stock Zen. Check 1× and 2× rendering, grouped and ungrouped icon centers, RTL, hover, and the line-off/tint-off case. With the line on, verify track width/inset, accent width/inset/height, and that the track stays continuous through a split at the rounded card end. With the line off, verify the custom accent is absent and the native/theme indicator still works. Compare expanded sidebar, folded groups, keyboard focus, and inactive multiselection with the baseline.
- [ ] **Run repository checks.** `node --test`, `node --check tab-groups.uc.js`, `node --check tab-groups/settings.js`, and `git diff --check` must all exit zero.
- [ ] **Commit and review.** Commit the split alignment fix. Give the independent reviewer the full tip SHA, base, reproduction, and live matrix results. Require an explicit GREEN for that exact SHA, covering both Stage 1 tasks; re-review any follow-up SHA before Stage 2.
