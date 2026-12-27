# Custom group icons and saved favicons

## Goal

Make saved groups recognizable in Zen 1.28’s icon-only sidebar. Users can choose an image for any saved group. Single-domain groups get a reusable favicon automatically when they have no custom image.

## Display and settings

- Precedence: **custom icon → saved site favicon → group initial**.
- Every existing and new group starts with no custom icon. In the group settings, **Choose image…** sets or replaces it; **Remove custom icon** restores the automatic fallback. A canceled or invalid selection leaves the previous icon in place.
- A single domain is one distinct normalized hostname. Multiple paths on that host still qualify; `x.com` and `twitter.com` do not. A multi-domain or domainless group without a custom image keeps its initial.
- The custom icon is independent of header color. The icon-only button keeps its existing count, tooltip, and keyboard behavior. Expanded headers keep their existing layout.
- Chosen images are embedded in existing JSON backups. Older settings and backups treat the missing field as blank. Automatic favicon cache entries are local to the Zen profile and aren't included in backups.

## Automatic favicon acquisition

For a saved group with exactly one hostname and no custom icon:

1. Reuse a valid icon stored by the mod for that hostname.
2. Check Zen’s favicon cache, using eligible committed page URLs first and site roots second.
3. If both caches miss, try `https://<hostname>/favicon.ico` directly. Use a bounded request without credentials or redirects. An unavailable or unsupported icon leaves the initial until a later eligible lookup succeeds.

Check existing saved groups on startup and recheck when a saved group becomes eligible or changes hostname. Coalesce rapid edits and recheck eligibility before contacting the site. A Zen favicon event can fill a cache miss from local data. Sidebar redraws and temporary auto-groups don't initiate site requests. The browser’s existing favicon and header-color behavior remains separate.

Store successful automatic icons by hostname, shared across groups, workspaces, and restarts. Deduplicate concurrent requests for the same hostname. A failed direct request is eligible for another attempt after 24 hours at startup or on a relevant settings change. Late results cannot replace a custom icon or appear on a group now using a different hostname.

## Image handling

Accept PNG, JPEG, and WebP uploads up to 1 MiB. Store a PNG no larger than 64 × 64 pixels, preserving aspect ratio. Validate restored icons before display; unusable icon data falls back without discarding the rest of the section. Bound downloaded icons to 1 MiB and five seconds, and normalize them to the same PNG format. Use Gecko’s safe remote decoder for SVG favicons. Never display raw remote or SVG content as a group icon.

## Approaches

Custom icons belong to the section, so they need to travel with backups. Automatic icons belong to a hostname, so one local copy can serve every group. Storing both on sections would duplicate automatic data and could carry the old icon across a domain edit. Relying solely on Zen’s cache would leave unvisited sites with no icon and would not provide a stable mod-owned copy.
