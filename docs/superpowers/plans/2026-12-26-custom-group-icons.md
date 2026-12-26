# Custom Group Icons and Saved Favicons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add custom icons to saved sections and persist automatically acquired favicons for eligible single-domain sections.

**Architecture:** `tab-groups.uc.js` owns icon selection, browser cache lookup, and profile-level automatic icon storage. `tab-groups/settings.js` owns the file picker, section editing, and backup/restore. Keep the existing compact header button and update its image source.

**Tech Stack:** Zen 1.28 browser chrome, Gecko Places and safe image decoding, existing section preferences, Node’s test runner.

**Spec:** [Custom group icons and saved favicons](../specs/2026-12-26-custom-group-icons-design.md)

## Global Constraints

- Precedence: **custom icon → saved site favicon → group initial**.
- Store a PNG no larger than 64 × 64 pixels, preserving aspect ratio.
- Accept PNG, JPEG, and WebP uploads up to 1 MiB.
- Bound downloaded icons to 1 MiB and five seconds. Use the browser’s safe remote decoder for SVG favicons.
- Site requests use `https://<hostname>/favicon.ico` without credentials or redirects. Failed direct attempts may be retried after 24 hours on an eligible lifecycle event.
- Sidebar redraws and temporary auto-groups don't initiate site requests. Expanded headers keep their existing layout.

## Review Focus

- Old section prefs and version-1 backups load with no custom icon; new backups round-trip chosen icons.
- A canceled pick or malformed backup icon cannot corrupt a section or remove a valid image on a failed replacement.
- A cache hit, temporary auto-group, or multi-domain group never causes a direct request for this feature.
- Concurrent windows don't duplicate a same-host request; an expired failure can be retried at startup or on a relevant edit.
- Changing hostname, adding a custom icon, or removing a section while a lookup is pending cannot attach the result to the wrong header.

## Task 1: Store and display custom icons

**Files:** `tab-groups.uc.js`, `tab-groups/settings.js`, `tab-groups/settings.css` if needed for the row controls, `tests/icon-only-header.test.cjs`, `tests/settings-icons.test.cjs`.

**Interfaces:** Optional `section.customIcon` is a canonical PNG data URI or `null`. Use the existing `ZenSiteGroups` settings bridge to share the PNG validation rules in Zen. `updateHeader()` reads the custom icon before using the existing automatic fallback.

- [ ] Add tests: a valid custom PNG overrides a saved favicon even for multi-domain groups; clearing it restores the appropriate fallback; an older settings record loads with no icon. Verify a backup round-trip and that invalid backup image data does not drop the rest of its section.
- [ ] Run `node --test tests/icon-only-header.test.cjs tests/settings-icons.test.cjs`. Confirm the new tests fail because custom icons are unrecognized.
- [ ] Add the optional field to the browser and settings section parsers. Bound and validate encoded data at both pref and backup boundaries, accepting only canonical PNG output. Keep the existing backup format number because the field is additive.
- [ ] Add **Choose image…** and **Remove custom icon** to `renderSection()`. Use a local file input, verify and decode the file, and draw it to a PNG bounded to 64 × 64. Apply the result only if the section and picker request are still current. Save via the existing prefs flow; preserve the old icon on cancel or failure.
- [ ] Update `updateHeader()` to use the custom image first. Keep the accessible name, badge, existing color settings, and keyboard event path intact.
- [ ] Run `node --test`. In Zen, verify choosing, replacing, and removing an icon on both group types, then save and restore a backup. Confirm expanded headers behave as before.

## Task 2: Persist automatic favicons and acquire on saved-group changes

**Files:** `tab-groups.uc.js`, `tests/icon-only-header.test.cjs`; update `README.md` for the new icon behavior once implemented.

**Interfaces:** Use `zen.sitegroups.auto-favicon.` plus `encodeURIComponent(hostname)` as the preference key. Each per-host preference holds `{ icon, retryAfter }`, where `icon` is a canonical PNG or `null` and `retryAfter` is an epoch timestamp in milliseconds. Reuse `committedSitePages()` and the ordered Places search in `savedSiteFavicon()`. Keep network acquisition separate from `updateCompactIcon()`.

- [ ] Add tests: local PNG and Places hits make zero network requests; a double miss makes one bounded request and persists the PNG for restart; two same-host groups or simulated windows share one attempt; a failed or expired attempt obeys the retry rule; a changed hostname resolves its own icon; temporary, domainless, multi-domain, and custom-icon groups don't initiate acquisition; a late result cannot override a custom icon.
- [ ] Run `node --test tests/icon-only-header.test.cjs`. Confirm the new tests fail because there is no persistent acquisition path.
- [ ] Add hostname-keyed persistence. Try the mod store, then Places. Normalize a successful result to bounded PNG before storing it. Write a per-host attempt claim synchronously before awaiting direct network I/O so another window sees it; recheck the stored icon before committing a late result. Use a five-second timeout, response size cap, safe decode, and no cookies, referrer, or redirects for direct requests.
- [ ] Wire acquisition to startup and changes to `zen.sitegroups.sections`, re-reading saved sections before requesting. Debounce relevant changes; a favicon event may retry Places only. The renderer reads the stored result and uses existing request identity checks to avoid applying stale results; it never schedules a direct site request.
- [ ] Run `node --test`, `node --check tab-groups.uc.js`, `node --check tab-groups/settings.js`, and `git diff --check`. In an isolated Zen profile, verify a Places hit, restart persistence, a failed fetch, and continued count and keyboard behavior. Use controlled fixtures for network checks.

## Handoff

- [ ] Request independent review of the implementation after it is complete. Address findings and request a new review after every follow-up change until the current commit has an explicit green verdict.
