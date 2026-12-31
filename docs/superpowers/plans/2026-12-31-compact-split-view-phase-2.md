# Phase 2: Compact Split View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the compact split outline with a bracket, mark the active pane in grouped and ungrouped splits, and make the divider and per-pane close button usable.

**Architecture:** Use the existing split-wrapper detection and scheduled sidebar update in `tab-groups.uc.js` to identify eligible pairs. Keep appearance in compact-sidebar CSS and use Zen's native split-out and close operations for actions. Reuse the Phase 1 Marionette harness pattern to verify rendered geometry and browser lifecycle.

**Tech Stack:** Zen chrome CSS, JavaScript user script, inline SVG, Node.js tests, Python 3/Marionette.

**Spec:** [Phase 2: Compact split-view bracket and controls](../specs/2026-12-31-compact-split-bracket-design.md)

## Global Constraints

- Start from a tip containing PR #15 (`ffaaa9b` was the observed `origin/main` tip). Local `main` may predate that merge. Carry both Phase 2 documents forward before starting code changes.
- Apply this treatment to grouped and ungrouped pairs of ordinary tabs in legacy and native split layouts. Keep Zen's existing behavior for larger splits, temporary pane pickers, pinned and Glance tabs, and the expanded sidebar.
- Preserve Phase 1 favicon centers and regular-tab close placement, native keyboard focus and multiselection cues, folded groups, continuous tint, and rounded group card ends.
- The divider is a button labeled **Separate split view**. Only pointer hover of the split changes connected (`——`) to disconnect (`—//—`). Both glyphs share a baseline and footprint; hovering changes the glyph only.
- No new settings, external assets, or dependencies. Bump the patch version to `1.8.6`, including the Sine `updatedAt` timestamp and changelog.

## Review Focus

- Distinguish grouping, pane selection, and pointer hover. A hover tint must not select a pane, and the ungrouped accent must not depend on the group-line setting (Task 1).
- Preserve track alignment on the first selected frame, especially at Compact toolbar density and in RTL (Task 1).
- Clicking the divider on an inactive split or while tabs are multiselected must never act on another split (Task 2).
- Repeated rendering, split removal, and a two-to-three-pane transition must not leave duplicate or stale controls (Task 2).
- At the lower pane's top corner, a pointer press must hit exactly one action. Keyboard focus alone keeps the connected artwork and neither action activates or drags a tab as a side effect (Tasks 2 and 3).

## Live test setup

Adapt the existing local `check-stage1.py` Marionette harness into a separate Phase 2 script. Run against temporary Zen profiles; keep the executable and theme paths configurable. For action tests, create a real legacy split through `gZenViewSplitter.splitTabs(...)` with two disposable ordinary tabs; setting the `split-view-group` attribute alone does not populate the splitter's live state. Create a native wrapper with `gBrowser.addTabSplitView(...)` and use in-place grouping if this Zen build's group movement unwraps it. If Zen uses only the legacy command for selecting actual split panes, simulate native selected state for rendering only and run the native close/unsplit commands against real tabs. Record that distinction in the verification results.

## Task 1: Bracket, shared fill, and pane indicator

**Files:** Modify `tab-groups.uc.js` (compact style rules, `isSplit`/`splitTabs`, and the split handling in `run()`). Test in the Phase 2 live harness.

**Interfaces:** Use existing `isSplit(el)` and `splitTabs(el)`. Introduce `[zsg-split-pair]` on an eligible wrapper, independent of `[zsg-split]` section membership; Task 2 uses the same marker. Continue using `--zsg-row-edge` and `--zsg-compact-width` for grouped geometry.

- [ ] **Capture the rendering regression.** In each wrapper, check grouped and ungrouped splits with line on/off. Expected on the Phase 1 base: no bracket, and no custom active-pane accent on the ungrouped pair. Record the Phase 1 favicon centers, group track edge, and existing keyboard/multiselection cues as controls.
- [ ] **Mark eligible pairs.** Check the live pair in the existing scheduled layout. Mark only split wrappers in a normal-tabs section with exactly two eligible live tabs; exclude pinned/essential, Glance, closing tabs, and native temporary pane pickers (including `about:opentabs`). Clear obsolete markers if tabs move or the mod is disabled. Schedule from split lifecycle events only where the existing scheduler misses an update.
- [ ] **Draw the bracket and one shared fill.** Use an existing wrapper surface or paint layer without consuming the grouped track's pseudo-element. Suppress only the old decorative enclosure and conflicting per-pane fills in this scope. Keep the bracket at inline-end with clearance for the close button. Use one rounded fill for hovered or active, with native focus and multiselection cues still visible on top.
- [ ] **Extend the pane accent to ungrouped pairs.** Use the installed theme's accent token with `AccentColor` fallback. Keep the legacy accent's horizontal reference on the non-scaling wrapper and follow the selected pane vertically; use the native pane's stable edge for the native layout. Keep grouped line-off styling under Zen or the theme. Suppress a competing theme mark only where Phase 2 draws its own.
- [ ] **Verify and commit.** Compare active top/bottom, inactive, hover, and outside scope in the live harness. Check matched favicon centers and capture pane-switch frames in Normal and Compact density, LTR and RTL. Assert the grouped track is 2 px at a 2 px inset, with a 4 px accent at a 1 px inset covering 60% of the active surface. Assert the ungrouped accent's center is stable and that it appears with either value of **Line along tabs**, without a track. Run `node --test` and commit the rendering change.

## Task 2: Make the SVG divider separate the pair

**Files:** Modify `tab-groups.uc.js` (eligible-pair update and compact styles). Test in the Phase 2 live harness.

**Interfaces:** Consume `[zsg-split-pair]`. Create one HTML `button[type="button"].zsg-split-separate` per eligible pair, labeled **Separate split view**, with an inline SVG marked decorative. Use `gZenViewSplitter.removeTabFromGroup(tab)` for the verified legacy tab-specific action, and `wrapper.unsplitTabs("icon_separate")` for the native wrapper. Revalidate eligibility and the command at activation.

- [ ] **Capture failing state and action checks.** Assert exactly one divider per eligible pair, zero on ineligible pairs, and a stable button bounding box across connected and disconnect. The glyph is connected when inactive, selected, or focused without hover; disconnect appears when hovering either pane or the button. Test mouse click, Enter, and Space; assert the two original tab identities and page browsers survive and only the target split dissolves. On Phase 1 the control is missing.
- [ ] **Create and position the control.** Put the button on the wrapper rather than inside a tab's close hit area. Center it at the pane boundary using the already laid-out panes as the vertical reference. Keep it out of layout flow, with usable hit area and visible keyboard focus. Check any native first/last-child selectors the insertion would disturb; preserve pane geometry and keep the button out of Zen's tab child list.
- [ ] **Draw both states in one SVG.** On a shared `viewBox="0 0 24 12"`, use the connected path `M2 6H22` and the disconnect path `M2 6H7 M9 9L12 3 M13 9L16 3 M18 6H22`. Use `currentColor`, round caps, and matching stroke weights. Switch artwork with wrapper `:hover` only. Hide Zen's old separator in the enhanced layout to avoid a second line.
- [ ] **Wire the native action and focus.** Act on a live pane from the button's own wrapper, never the global current split or the context menu's saved tab. Prevent the control's pointer/key events from also becoming tab selection or drag actions while retaining native button activation. If keyboard focus was on the removed button, return it to a surviving pane. Reconcile after split/remove signals and ensure repeated updates reuse the existing button.
- [ ] **Verify and commit.** Test inactive target with another active split, multiselection, immediate re-splitting, third pane added/removed, and pressing a stale control after its pair changed. Verify both ordinary tabs remain open, and that expanded sidebar, temporary pickers and larger splits do not gain the control. Run `node --test` and commit the divider.

## Task 3: Reveal each pane's existing close control

**Files:** Modify `tab-groups.uc.js` (compact split close-button rules and user sheet only if required by cascade). Test in the Phase 2 live harness.

**Interfaces:** Consume `[zsg-split-pair]` and the divider's fixed hit area. Reuse each pane's existing `.tab-close-button` and the browser's close handler.

- [ ] **Capture the failing close behavior.** Hover each legacy pane in turn and check computed visibility and actual `elementFromPoint` hits at its top inline-end corner. The Phase 1 legacy control is hidden. Check that hovering the lower pane or moving onto its button does not expose the other pane's close control.
- [ ] **Expose and position the existing button.** In the compact pair scope, reveal it for the pane being hovered or accessed by keyboard, without moving the favicon. Use the existing inline-end placement and keep a gap between its hit area and the centered divider. Adjust legacy clipping only where it blocks the button. Preserve the native button's close behavior and keyboard availability.
- [ ] **Verify separation from unlink.** In Zenppuccin and stock Zen, click the upper and lower close controls on fresh splits and assert only the clicked tab closes and the other page survives. Click the divider separately and assert neither tab closes. Check the same visibility and hit areas in RTL and Compact density, including moving from pane into divider or close. Check normal ungrouped close, expanded sidebar, and pinned tabs against their baseline.
- [ ] **Verify and commit.** Run `node --test`, `node --check tab-groups.uc.js`, `node --check tab-groups/settings.js`, and `git diff --check`. Commit the close-control change.

## Patch version and review

- [ ] Bump `theme.json` to `1.8.6`, update `updatedAt` to the current UTC time, and add the matching entry to `CHANGELOG.md`.
- [ ] Request independent review of the exact tip covering all three tasks and the version bump. Require GREEN on that SHA before release; rerun the review if the code changes.
