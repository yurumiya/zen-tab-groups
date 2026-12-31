// ==UserScript==
// @name           Zen Tab Groups
// @description    Pulls tabs from chosen sites to the top of the sidebar, in your order, under colored, collapsible "YouTube ───" headers.
// @include        main
// ==/UserScript==

(() => {
  // Matches the entry this mod has in Settings > Zen Mods (its on/off switch).
  const MOD_ID = "37f70d31-5119-4f39-9b5b-0393dbe9fa4f";
  // This mod's id in Sine (from theme.json).
  const SINE_MOD_ID = "zen-tab-groups";
  // The settings page sits in a "tab-groups" folder next to this script,
  // wherever the mod manager (Sine, fx-autoconfig, ...) installed it.
  const SCRIPT_URL = Components.stack.filename.split(" -> ").pop().replace(/[?#].*$/, "");
  const SETTINGS_URL = new URL("tab-groups/settings.html", SCRIPT_URL).href;

  const PREF_BRANCH = "zen.sitegroups.";
  const PREF_SECTIONS = "zen.sitegroups.sections";
  const PREF_COLLAPSED = "zen.sitegroups.collapsed";
  // "-v3": earlier caches could hold "no color" from Zen's placeholder icon
  // on a fresh profile; old caches are dropped.
  const PREF_ICON_COLORS = "zen.sitegroups.icon-colors-v3";
  const OLD_ICON_COLOR_PREFS = ["zen.sitegroups.icon-colors", "zen.sitegroups.icon-colors-v2"];
  const PREF_REST_DIVIDER = "zen.sitegroups.rest-divider";
  const PREF_KEEP_EMPTY = "zen.sitegroups.keep-empty-headers";
  const PREF_COLORED = "zen.sitegroups.colored-headers";
  const PREF_CHEVRON = "zen.sitegroups.chevron-position"; // "right" | "left" | "hidden"
  const PREF_TAB_MENU = "zen.sitegroups.tab-menu-items";
  const PREF_TAB_COUNT = "zen.sitegroups.tab-count"; // "folded" | "always" | "never"
  const PREF_HEADER_LINE = "zen.sitegroups.header-line";
  const PREF_HEADER_BUTTON = "zen.sitegroups.header-button"; // "clear" | "unload" | "none"
  const PREF_INDENT = "zen.sitegroups.indent-tabs";
  const PREF_GROUP_LINE = "zen.sitegroups.group-line";
  const PREF_BACKGROUND = "zen.sitegroups.background"; // "none" | "header" | "tabs" | "both" | "group"
  const PREF_BG_STRENGTH = "zen.sitegroups.background-strength"; // "4" to "60": % of color in tab backgrounds
  const PREF_COLOR_MODE = "zen.sitegroups.color-mode"; // "section" | "single"
  const PREF_SINGLE_COLOR = "zen.sitegroups.single-color"; // "#rrggbb", with color-mode "single"
  const PREF_READABLE = "zen.sitegroups.readable-text";
  // Zen's "Clear" (close unpinned tabs): above the tabs as usual, on the
  // divider below the sections (closing only the tabs below it), or both.
  const PREF_CLEAR_BUTTON = "zen.sitegroups.clear-button"; // "top" | "divider" | "both"
  const PREF_ZEN_CLEAR = "zen.view.show-clear-tabs-button";
  // An outline on tabs opened in the background, until they're clicked or
  // for this many seconds. "0" is off, "click" is until clicked.
  const PREF_NEW_TAB = "zen.sitegroups.new-tab-outline";
  const NEW_TAB_CHOICES = ["0", "click", "5", "10", "15", "30", "60"];
  // How much color backgrounds use, as [header %, tabs %]. Headers get a
  // bit more so they stand out from their tabs. Same as the settings page's.
  const strengthPcts = value => {
    const s = Math.min(Math.max(Math.round(Number(value)) || 10, 4), 60);
    return [Math.round(s * 1.25), s];
  };
  // A section only forms once this many of its tabs are open in a space,
  // unless it sets its own number ("1" to "10"; a string, so Sine's options
  // box can offer it as a list).
  const PREF_MIN_TABS = "zen.sitegroups.min-tabs";
  const MAX_MIN_TABS = 10;
  // A site that isn't in any section gets a temporary one of its own once
  // this many of its tabs are open in a space ("0" is off).
  const PREF_AUTO_GROUP = "zen.sitegroups.auto-group";
  const AUTO_GROUP_CHOICES = ["0", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
  // Where sections go: all at the top, or where their first tab already is.
  // "mixed": saved sections at the top, automatic ones where their tabs are.
  const PREF_POSITION = "zen.sitegroups.position"; // "top" | "mixed" | "in-place"

  // A section is either one website ("site") or several under a name you
  // pick ("collection"). A website can only belong to one section. `spaces`
  // lists the spaces it's used in (Zen workspace ids); empty means all.
  // `minTabs` is how many of its tabs it takes to form; null means the
  // "Group from" option.
  // Sites that tend to pile up dozens of tabs.
  const DEFAULT_SECTIONS = [
    { kind: "site", name: "YouTube", sites: ["youtube.com"], color: null, spaces: [], minTabs: null },
    { kind: "site", name: "Reddit", sites: ["reddit.com"], color: null, spaces: [], minTabs: null },
    { kind: "site", name: "Wikipedia", sites: ["wikipedia.org"], color: null, spaces: [], minTabs: null },
    { kind: "site", name: "X", sites: ["x.com", "twitter.com"], color: null, spaces: [], minTabs: null },
  ];
  const defaultSections = () => DEFAULT_SECTIONS.map(s => ({ ...s, sites: [...s.sites], spaces: [] }));
  const SPACE_ID = /^\{[0-9a-f-]{36}\}$/i;
  const CONTAINER_TAGS = new Set(["tab-group", "zen-folder", "tab-split-view-wrapper"]);
  const BLANK_PAGES = new Set(["about:blank", "about:newtab", "about:home", "about:privatebrowsing"]);

  const CSS = `
    .zsg-header, .zsg-rest {
      --zsg-line: light-dark(rgba(0, 0, 0, 0.1), rgba(255, 255, 255, 0.1));
      align-items: center;
      min-height: 26px;
      margin-inline: var(--tab-inline-padding, 4px);
      padding-inline: 8px 6px;
      border-radius: var(--border-radius-medium, 6px);
      -moz-window-dragging: no-drag;
    }
    .zsg-header {
      gap: 6px;
      font-size: small;
      font-weight: 600;
      cursor: default;
    }
    .zsg-header:hover { background: var(--zsg-hover-bg, rgba(128, 128, 128, 0.12)); }
    .zsg-compact { display: none; }
    /* Drawn as a mask in the text's color (as an image it came out black). */
    .zsg-chevron {
      display: none;
      width: 16px;
      height: 16px;
      background-color: currentColor;
      mask: url("chrome://browser/skin/zen-icons/arrow-right.svg") center / 14px 14px no-repeat;
      opacity: 0.75;
      transform: rotate(90deg);
      transition: transform 0.1s;
    }
    .zsg-header:not([zsg-empty]):hover .zsg-chevron,
    .zsg-header[zsg-closed]:not([zsg-empty]) .zsg-chevron { display: flex; }
    .zsg-header[zsg-closed] .zsg-chevron { transform: rotate(0deg); }
    /* Arrow right after the name; the line shrinks to make room. */
    .zsg-header[zsg-chevron-right] {
      .zsg-label { order: 1; }
      .zsg-count { order: 2; }
      .zsg-chevron { order: 3; margin-inline-start: -2px; }
      .zsg-line { order: 4; }
      .zsg-clear { order: 5; }
    }
    .zsg-label { margin: 0; opacity: 0.75; white-space: nowrap; }
    .zsg-count { margin: 0; opacity: 0.45; font-weight: 500; }
    .zsg-header:not([zsg-closed]) .zsg-count { display: none; }
    .zsg-line { flex: 1; height: 1px; background: var(--zsg-line); }
    .zsg-header[zsg-colored] {
      .zsg-label, .zsg-chevron { color: var(--zsg-color); opacity: 1; }
      .zsg-line { background: color-mix(in srgb, var(--zsg-color) 55%, transparent); }
    }
    /* Readable text: colors worked out against the header's background. */
    .zsg-header[zsg-fg] { color: var(--zsg-fg); }
    .zsg-header[zsg-label] :is(.zsg-label, .zsg-chevron) { color: var(--zsg-label); opacity: 1; }
    .zsg-header[zsg-empty] { opacity: 0.55; }
    .zsg-clear {
      display: none;
      margin: 0;
      font-weight: 500;
      opacity: 0.6;
    }
    .zsg-clear:hover { opacity: 1; }
    .zsg-header:not([zsg-empty]):hover .zsg-clear { display: flex; }
    .zsg-rest { min-height: 12px; gap: 6px; }
    .zsg-rest[zsg-no-line] .zsg-line { visibility: hidden; }
    /* Zen's Clear, on the divider (closes the tabs below it). */
    .zsg-rest-clear { display: none; margin: 0; font-size: small; font-weight: 500; opacity: 0.5; cursor: default; }
    .zsg-rest-clear:hover { opacity: 1; }
    .zsg-rest[zsg-clear] { min-height: 22px; }
    .zsg-rest[zsg-clear] .zsg-rest-clear { display: flex; }
    zen-workspace[zsg-clear-moved] .zen-workspace-close-unpinned-tabs-button { display: none !important; }

    /* Header options: tab count, arrow, line and button. */
    :root[zsg-tab-count="always"] .zsg-header:not([zsg-empty]) .zsg-count { display: flex; }
    :root[zsg-tab-count="never"] .zsg-count,
    .zsg-header[zsg-chevron-hidden] .zsg-chevron,
    .zsg-header[zsg-button="none"] .zsg-clear,
    .zsg-header[zsg-button="unload"][zsg-none-loaded] .zsg-clear { display: none !important; }
    :root[zsg-no-header-line] .zsg-header .zsg-line { visibility: hidden; }

    /* Grouped tabs: indented like a folder's (Zen's own indent), a line along
       each group, a tinted background. --zsg-color is the section's color. */
    :root[zsg-group-line] tab[zsg-group] { --zen-folder-indent: 10px; }
    :root[zsg-indent] tab[zsg-group] { --zen-folder-indent: 16px; }
    :root[zsg-group-line][zen-sidebar-expanded="true"] tab[zsg-group]:not([zen-glance-tab]) {
      position: relative;
      overflow: visible;
    }
    :root[zsg-group-line][zen-sidebar-expanded="true"] tab[zsg-group]:not([zen-glance-tab])::after {
      content: "";
      position: absolute;
      inset-block: calc(-1 * var(--tab-margin-block, 2px));
      inset-inline-start: calc(-1 * var(--zen-folder-indent) + 3px);
      width: 2px;
      border-radius: 1px;
      background: var(--zsg-color, var(--zsg-neutral));
      opacity: 0.75;
      pointer-events: none;
    }
    :root[zsg-group-line] tab[zsg-group][zsg-first]::after { inset-block-start: 4px; }
    :root[zsg-group-line] tab[zsg-group][zsg-last]::after { inset-block-end: 4px; }
    /* Backgrounds. --zsg-bg is the section's color (or the text color for
       an uncolored section), --zsg-hpct / --zsg-tpct the strength. */
    .zsg-header, tab[zsg-group], [zsg-split] { --zsg-bg: var(--zsg-color, currentColor); }
    :root[zsg-background="header"],
    :root[zsg-background="both"] {
      .zsg-header:not([zsg-empty]) { background: color-mix(in srgb, var(--zsg-bg) var(--zsg-hpct), transparent); }
      .zsg-header:not([zsg-empty]):hover { background: color-mix(in srgb, var(--zsg-bg) calc(var(--zsg-hpct) + 8%), transparent); }
    }
    :root[zsg-background="tabs"],
    :root[zsg-background="both"] {
      tab[zsg-group]:not([visuallyselected], [multiselected]) > .tab-stack > .tab-background {
        background-color: color-mix(in srgb, var(--zsg-bg) var(--zsg-tpct), transparent) !important;
      }
      tab[zsg-group]:not([visuallyselected], [multiselected]):hover > .tab-stack > .tab-background {
        background-color: color-mix(in srgb, var(--zsg-bg) calc(var(--zsg-tpct) + 8%), transparent) !important;
      }
    }
    /* Whole group: one block behind the header and all of its tabs. */
    :root[zsg-background="group"] {
      .zsg-header:not([zsg-empty]) {
        background: color-mix(in srgb, var(--zsg-bg) var(--zsg-tpct), transparent);
      }
      .zsg-header:not([zsg-empty]):hover { background: color-mix(in srgb, var(--zsg-bg) calc(var(--zsg-tpct) + 8%), transparent); }
    }
    :root[zsg-background="group"][zen-sidebar-expanded="true"] {
      .zsg-header:not([zsg-empty]) {
        margin: 6px 2px 0;
        padding-inline: 10px 8px;
        border-radius: 12px;
      }
      .zsg-header:not([zsg-empty], [zsg-closed]) { border-end-start-radius: 0; border-end-end-radius: 0; }
      tab[zsg-group]:not([zen-glance-tab]) { position: relative; }
      tab[zsg-group]:not([zen-glance-tab])::before {
        content: "";
        position: absolute;
        inset-block: 0;
        inset-inline: 2px;
        background: color-mix(in srgb, var(--zsg-bg) var(--zsg-tpct), transparent);
        pointer-events: none;
        z-index: -1;
      }
      tab[zsg-group][zsg-last]::before { border-end-start-radius: 12px; border-end-end-radius: 12px; }
    }
    /* Readable text on tinted tabs (not the selected one: Zen's own look). */
    tab[zsg-fg]:not([visuallyselected], [multiselected]) :is(.tab-label, .tab-close-button) { color: var(--zsg-fg) !important; }
    /* Resolve Zen's theme colors to sRGB for the indicator contrast calculation. */
    @property --zsg-hover-bg {
      syntax: "<color>";
      inherits: true;
      initial-value: transparent;
    }
    @property --zsg-drag-surface {
      syntax: "<color>";
      inherits: true;
      initial-value: transparent;
    }
    .zen-workspace-normal-tabs-section {
      --zsg-hover-bg: color-mix(in srgb, var(--tab-hover-background-color, rgba(128, 128, 128, 0.12)), transparent 0%);
      --zsg-drag-surface: color-mix(in srgb, var(--zsg-drag-bg), transparent 0%);
    }
    :root { --zsg-neutral: light-dark(rgba(0, 0, 0, 0.25), rgba(255, 255, 255, 0.25)); }

    .zsg-rest-compact-clear { display: none; }
    :root:not([zen-sidebar-expanded="true"]) {
      --zsg-line-neutral: light-dark(#b8b8bf, #656570);
      .zsg-header > :not(.zsg-compact), .zsg-rest-clear { display: none !important; }
      .zsg-rest[zsg-clear],
      &[zsg-top-clear]:not([zen-unsynced-window="true"])
        zen-workspace:not([zsg-clear-moved]) .pinned-tabs-container-separator {
        --zsg-line: var(--zsg-neutral);
        display: grid;
        grid-template-columns: minmax(0, 1fr) 24px minmax(0, 1fr);
        width: var(--zsg-compact-width, var(--tab-min-width, 48px));
        margin-inline: auto;
        padding-inline: 0;
        gap: 4px;
        align-items: center;
        &:is(
          .zsg-rest,
          .zen-workspace-pinned-tabs-section:not([hide-separator]) > .pinned-tabs-container-separator
        ) {
          margin-block-start: 4px;
        }
        & > toolbarseparator {
          margin: 0;
          background: var(--zsg-line);
        }
        &::after {
          content: "";
          height: 1px;
          background: var(--zsg-line);
        }
        &[zsg-no-line]::after { visibility: hidden; }
        & > :is(.zsg-rest-compact-clear, .zen-workspace-close-unpinned-tabs-button) {
          appearance: none;
          display: grid;
          place-items: center;
          width: 24px;
          height: 24px;
          padding: 0;
          border: 0;
          border-radius: 5px;
          background: transparent;
          color: inherit;
          cursor: pointer;
          pointer-events: auto;
          &:hover { background: var(--zsg-hover-bg, var(--tab-hover-background-color)); }
          &::before {
            content: "";
            width: 16px;
            height: 16px;
            background: currentColor;
            opacity: 0.62;
            mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M2 3h8M2 7h6M2 11h4M10 10l4 4m0-4-4 4' fill='none' stroke='black' stroke-width='1.5' stroke-linecap='round'/%3E%3C/svg%3E") center / contain no-repeat;
            pointer-events: none;
          }
          &:is(:hover, :focus-visible)::before { opacity: 1; }
        }
        & > .zen-workspace-close-unpinned-tabs-button {
          height: var(--zen-size-22, 22px);
          & :is(.toolbarbutton-text, .toolbarbutton-icon) { display: none; }
        }
      }
      .zsg-header {
        width: var(--zsg-compact-width);
        margin-inline: 0;
        padding-inline: 0;
      }
      .zsg-compact {
        appearance: none;
        display: grid;
        grid-template-columns: 16px minmax(0, 1fr);
        flex: 1;
        align-items: center;
        justify-items: center;
        column-gap: 3px;
        min-width: 0;
        min-height: var(--tab-min-height, 36px);
        padding: 0 5px;
        border: 0;
        border-radius: inherit;
        background: color-mix(in srgb, var(--zsg-bg) 16%, transparent);
        color: var(--zsg-label, var(--zsg-color, currentColor));
        font: inherit;
        cursor: pointer;
      }
      .zsg-compact:focus-visible { outline: 2px solid currentColor; outline-offset: -2px; }
      .zsg-compact[aria-disabled="true"] { cursor: default; }
      .zsg-compact::before, .zsg-compact-icon { grid-column: 1; }
      .zsg-compact:has(.zsg-compact-icon[hidden])::before { content: attr(data-initial); }
      .zsg-compact::before { width: 100%; text-align: center; }
      .zsg-compact-icon {
        width: 16px;
        height: 16px;
        object-fit: contain;
        pointer-events: none;
      }
      .zsg-compact::after {
        --zsg-indicator-default: light-dark(#625d6b, #c1bbc9);
        grid-column: 2;
        grid-row: 1;
        color: var(--zsg-indicator, var(--zsg-indicator-default));
      }
      .zsg-header:hover .zsg-compact::after {
        color: var(--zsg-indicator-hover, var(--zsg-indicator-default));
      }
      .zsg-header[zsg-dragged] .zsg-compact::after {
        color: var(--zsg-indicator-drag, var(--zsg-indicator-default));
      }
      .zsg-compact[data-indicator="chevron"]::after {
        content: "";
        width: 6px;
        height: 6px;
        border-right: 1.5px solid;
        border-bottom: 1.5px solid;
        transform: translateY(-1px) rotate(45deg);
      }
      .zsg-header[zsg-closed] .zsg-compact[data-indicator="chevron"]::after {
        transform: rotate(-45deg);
      }
      .zsg-header[zsg-closed] .zsg-compact[data-indicator="chevron"]:dir(rtl)::after {
        transform: rotate(135deg);
      }
      .zsg-compact[data-indicator="count"]::after {
        content: attr(data-count);
        font-size: 10px;
        line-height: 14px;
      }
      .zsg-compact[data-indicator="line"]::after {
        content: "";
        width: min(14px, 100%);
        height: 2px;
        border-radius: 1px;
        background: var(--zsg-compact-line, var(--zsg-line-neutral));
      }
    }
    .zen-workspace-normal-tabs-section {
      --zsg-compact-width: var(--tab-min-width, 48px);
      --zsg-card-radius: var(--border-radius-medium, 6px);
    }
    :root:not([zen-sidebar-expanded="true"]) #tabbrowser-tabs[orient="vertical"]:not([expanded])
      .zen-workspace-normal-tabs-section tab:not([pinned], [zen-glance-tab]) > .tab-stack > .tab-content > .tab-close-button {
      inset-inline-start: auto;
      inset-inline-end: -2px;
    }
    :root:not([zen-sidebar-expanded="true"]) #tabbrowser-tabs[orient="vertical"]:not([expanded])
      .zen-workspace-normal-tabs-section tab-split-view-wrapper {
      margin-inline: 0;
      padding-inline: 0;
      > tab { --tab-collapsed-background-width: var(--zsg-compact-width); }
    }
    .zsg-split-decoration, .zsg-split-separate { display: none; }
    :root:not([zen-sidebar-expanded="true"]) #tabbrowser-tabs[orient="vertical"]:not([expanded])
      .zen-workspace-normal-tabs-section [zsg-compact-split] {
      position: relative;
      isolation: isolate;
      anchor-scope: --zsg-active-pane, --zsg-pane-1, --zsg-pane-2, --zsg-pane-3, --zsg-pane-4;
      border-radius: var(--zsg-card-radius);
      &:is(tab-split-view-wrapper),
      & > .tab-group-container {
        outline: none;
        box-shadow: none;
        background-color: transparent !important;
      }
      & > .zsg-split-decoration {
        display: block;
        position: absolute;
        inset-block: 2px;
        inset-inline: calc(var(--zsg-row-edge, 0px) + 4px) var(--zsg-row-edge, 0px);
        border-radius: inherit;
        pointer-events: none;
        z-index: -1;
        &::after {
          content: "";
          position: absolute;
          inset-block: 6px;
          inset-inline-end: 4px;
          inline-size: 4px;
          border: 1px solid color-mix(in srgb, currentColor 48%, transparent);
          border-inline-start: 0;
          border-start-end-radius: 3px;
          border-end-end-radius: 3px;
        }
      }
      &:is(:hover, :has(tab[selected])) > .zsg-split-decoration {
        background-color: var(--tab-hover-background-color, light-dark(#00000014, #ffffff17));
      }
      &:has(tab[selected]) > .zsg-split-decoration {
        background-color: var(--tab-selected-bgcolor, var(--tab-background-color-selected));
      }
      &:is(tab-split-view-wrapper), & > .tab-group-container {
        > :nth-child(1 of tab:not([closing])) { anchor-name: --zsg-pane-1; }
        > :nth-child(2 of tab:not([closing])) { anchor-name: --zsg-pane-2; }
        > :nth-child(3 of tab:not([closing])) { anchor-name: --zsg-pane-3; }
        > :nth-child(4 of tab:not([closing])) { anchor-name: --zsg-pane-4; }
      }
      & > .tab-group-container > tab::after { display: none; }
      & > .tab-group-container,
      & > .tab-group-container > tab {
        /* Leave room for the close button to overhang the rounded corner. */
        overflow-clip-margin: 6px;
      }
      & > .tab-group-container > tab > .tab-stack > .tab-content > .tab-close-button {
        inset-inline-end: -4px;
      }
      &:is(tab-split-view-wrapper) > tab:first-of-type > .tab-stack {
        border-block-end-color: transparent;
      }
      & tab > .tab-stack > .tab-content > .tab-close-button {
        display: none !important;
        inset-block-start: -2px;
      }
      & tab:is(:hover, :focus-within, #tabbrowser-tabs[tablist-has-focus] .tablist-keyboard-focus)
        > .tab-stack > .tab-content > .tab-close-button {
        display: block !important;
        visibility: visible !important;
      }
      & > .zsg-split-separate {
        appearance: none;
        display: grid;
        place-items: center;
        position: absolute;
        inset-inline: 0;
        inset-block-start: calc((anchor(var(--zsg-pane-before) bottom, 50%) + anchor(var(--zsg-pane-after) top, 50%)) / 2);
        margin-inline: auto;
        inline-size: 20px;
        block-size: 14px;
        translate: 0 -50%;
        padding: 0;
        border: 0;
        border-radius: 3px;
        background: transparent;
        color: color-mix(in srgb, currentColor 65%, transparent);
        cursor: pointer;
        z-index: 2;
        &:focus {
          color: inherit;
          outline: 2px solid var(--focus-outline-color, AccentColor);
        }
        & svg { pointer-events: none; }
        & path:last-of-type { display: none; }
        &:hover {
          color: inherit;
          & path:first-of-type { display: none; }
          & path:last-of-type { display: block; }
        }
      }
    }
    :root:not([zen-sidebar-expanded="true"]):is([zsg-background="group"], [zsg-group-line]) {
      .zen-workspace-normal-tabs-section > :is(tab[zsg-group]:not([zen-glance-tab]), [zsg-split]) {
        --zsg-row-edge: max(0px, (100% - var(--zsg-compact-width)) / 2);
        position: relative;
      }
    }
    :root[zsg-background="group"]:not([zen-sidebar-expanded="true"]) {
      .zsg-header:not([zsg-empty]) {
        --zsg-bg: var(--zsg-color, var(--zsg-card-base));
        margin-block-start: 6px;
        border-radius: var(--zsg-card-radius);
        &[zsg-card-members] {
          border-end-start-radius: 0;
          border-end-end-radius: 0;
        }
        .zsg-compact { background: transparent; }
      }
      .zen-workspace-normal-tabs-section > :is(tab[zsg-group]:not([zen-glance-tab]), [zsg-split]) {
        isolation: isolate;
        &::before {
          content: "";
          position: absolute;
          inset-block: 0;
          inset-inline: var(--zsg-row-edge);
          background: color-mix(in srgb, var(--zsg-color, var(--zsg-card-base)) var(--zsg-tpct), transparent);
          pointer-events: none;
          z-index: -1;
        }
        &[zsg-card-last]::before {
          border-end-start-radius: var(--zsg-card-radius);
          border-end-end-radius: var(--zsg-card-radius);
        }
      }
    }
    :root[zsg-group-line]:not([zen-sidebar-expanded="true"]) {
      --zsg-line-width: 2px;
      .zen-workspace-normal-tabs-section > :is(tab[zsg-group]:not([zen-glance-tab]), [zsg-split])::after {
        content: "";
        position: absolute;
        inset-block: 0;
        inset-inline-start: calc(var(--zsg-row-edge) + 2px);
        inline-size: var(--zsg-line-width);
        background: var(--zsg-compact-line, var(--zsg-line-neutral));
        clip-path: var(--zsg-line-clip, none);
        pointer-events: none;
      }
      .zen-workspace-normal-tabs-section > :is(
        tab[zsg-group]:not([zen-glance-tab]):is([selected], #tabbrowser-tabs[tablist-has-focus] .tablist-keyboard-focus),
        tab-split-view-wrapper[zsg-split]:has(tab:is([selected], #tabbrowser-tabs[tablist-has-focus] .tablist-keyboard-focus))
      ) {
        isolation: isolate;
        &::after { z-index: -1; }
      }
      :is(
        .zen-workspace-normal-tabs-section > tab[zsg-group]:not([zen-glance-tab]):is(
          [selected], #tabbrowser-tabs[tablist-has-focus] .tablist-keyboard-focus
        ),
        .zen-workspace-normal-tabs-section >
          tab-split-view-wrapper[zsg-split]:has(tab:is([selected], #tabbrowser-tabs[tablist-has-focus] .tablist-keyboard-focus)) > tab
      ) > .tab-stack > .tab-background {
        position: relative;
        isolation: isolate;
        /* Fill the part of the track above the tab fill and below its outline. */
        &::before {
          content: "";
          position: absolute;
          inset-block: 0;
          inset-inline-start: 2px;
          inline-size: var(--zsg-line-width);
          background: var(--zsg-compact-line, var(--zsg-line-neutral));
          clip-path: var(--zsg-line-clip, none);
          z-index: -1;
          pointer-events: none;
        }
      }
    }
    :root:not([zen-sidebar-expanded="true"]) {
      :is(
        &[zsg-group-line] .zen-workspace-normal-tabs-section > tab[zsg-group]:not([zen-glance-tab])[selected] > .tab-stack > .tab-background,
        &[zsg-group-line] .zen-workspace-normal-tabs-section > tab-split-view-wrapper[zsg-split] > tab[selected] > .tab-stack > .tab-background,
        &[zsg-group-line] .zen-workspace-normal-tabs-section > tab-group[zsg-split]:has(tab[selected]) > .tab-group-container,
        & #tabbrowser-tabs[orient="vertical"]:not([expanded]) tab-split-view-wrapper[zsg-compact-split]:not([zsg-split]) > tab[selected] > .tab-stack > .tab-background,
        & #tabbrowser-tabs[orient="vertical"]:not([expanded]) tab-group[zsg-compact-split]:not([zsg-split]):has(tab[selected]) > .tab-group-container
      )::after {
        content: "";
        position: absolute;
        inset-block: var(--zsg-accent-top, 20%) var(--zsg-accent-bottom, 20%);
        inset-inline-start: var(--zsg-accent-start, 1px);
        inline-size: 4px;
        border-radius: 2px;
        background: var(--zsg-active-accent, var(--ctp-accent-ink, AccentColor));
        z-index: var(--zsg-accent-layer, -1);
        pointer-events: none;
      }
      #tabbrowser-tabs[orient="vertical"]:not([expanded])
        tab-split-view-wrapper[zsg-compact-split]:not([zsg-split]) > tab[selected] > .tab-stack > .tab-background {
        position: relative;
        isolation: isolate;
      }
      /* Zen's split group can have a zero-width pane background in compact mode. */
      :is(
        &[zsg-group-line] .zen-workspace-normal-tabs-section > tab-group[zsg-split],
        & #tabbrowser-tabs[orient="vertical"]:not([expanded]) tab-group[zsg-compact-split]:not([zsg-split])
      ) {
        anchor-scope: --zsg-active-pane, --zsg-pane-1, --zsg-pane-2, --zsg-pane-3, --zsg-pane-4;
        --zsg-accent-start: calc(var(--zsg-row-edge, 0px) + 1px);
        --zsg-accent-top: calc(anchor(--zsg-active-pane top) + anchor-size(--zsg-active-pane height) * 0.2);
        --zsg-accent-bottom: calc(anchor(--zsg-active-pane bottom) + anchor-size(--zsg-active-pane height) * 0.2);
        --zsg-accent-layer: 1;
        /* The press scale would make the container the accent's containing block. */
        > .tab-group-container { scale: none; }
        tab[selected] > .tab-stack { anchor-name: --zsg-active-pane; }
      }
      :is(
        &[zsg-group-line] .zen-workspace-normal-tabs-section > tab-split-view-wrapper[zsg-split],
        & #tabbrowser-tabs[orient="vertical"]:not([expanded]) tab-split-view-wrapper[zsg-compact-split]:not([zsg-split])
      ) > tab:active {
        /* Keep the pane's accent on the fixed wrapper track while pressing it. */
        scale: none !important;
        rotate: none !important;
      }
    }
    :root[zsg-background="group"][zsg-group-line]:not([zen-sidebar-expanded="true"]) {
      .zen-workspace-normal-tabs-section > [zsg-card-last] {
        /* Clip the narrow stripe against the card's full rounded end. */
        --zsg-line-clip-far: calc(2px + var(--zsg-line-width) - var(--zsg-compact-width));
        --zsg-line-clip: inset(0 var(--zsg-line-clip-far) 0 -2px round 0 0 var(--zsg-card-radius) var(--zsg-card-radius));
        &:dir(rtl) {
          --zsg-line-clip: inset(0 -2px 0 var(--zsg-line-clip-far) round 0 0 var(--zsg-card-radius) var(--zsg-card-radius));
        }
        & > tab:not(:last-of-type) { --zsg-line-clip: none; }
      }
    }

    /* Dragging a section: it rides above the others, which slide aside. */
    :root[zsg-dragging], :root[zsg-dragging] * { cursor: grabbing !important; }
    :root[zsg-dragging] .zen-workspace-normal-tabs-section > * { pointer-events: none; }
    [zsg-dragged] { position: relative; z-index: 3; }
    :root { --zsg-drag-bg: var(--zen-colors-tertiary, light-dark(#fff, #2b2a33)); }
    .zsg-header[zsg-dragged],
    tab[zsg-dragged] > .tab-stack > .tab-background,
    [zsg-split][zsg-dragged] tab > .tab-stack > .tab-background {
      background: var(--zsg-drag-bg) !important;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
    }
    tab[zsg-dragged]::before { display: none; }
    :root[zsg-dragging] .zsg-header[zsg-dragged] .zsg-clear { display: none; }

    #tabbrowser-tabs .tabbrowser-tab[zsg-collapsed]:not([selected], [multiselected]) { display: none !important; }
    [zsg-split][zsg-collapsed]:not(:has(tab[selected], tab[multiselected])) { display: none !important; }

    /* A new tab not looked at yet, and the folded header that hides one. */
    :root { --zsg-new: light-dark(#0060df, #5ce1ff); }
    tab[zsg-new] > .tab-stack > .tab-background,
    .zsg-header[zsg-closed][zsg-new] {
      outline: 2px solid var(--zsg-new) !important;
      outline-offset: -2px;
    }
  `;

  /* ---------- prefs ---------- */

  function readJSON(pref, fallback) {
    try {
      return JSON.parse(Services.prefs.getStringPref(pref));
    } catch {
      return fallback;
    }
  }
  const writeJSON = (pref, value) => Services.prefs.setStringPref(pref, JSON.stringify(value));

  // A website as the sections store it: "youtube.com", or a part of one
  // like "github.com/zen-browser" (its pages and everything below them).
  function normalizeSite(text) {
    const [host, ...path] = String(text ?? "")
      .trim()
      .toLowerCase()
      .replace(/^[a-z]+:\/\//, "")
      .replace(/[?#].*$/, "")
      .replace(/^www\./, "")
      .split("/");
    const rest = path.filter(Boolean).join("/");
    return rest ? `${host}/${rest}` : host;
  }

  // The website part of a site ("github.com/zen-browser" -> "github.com").
  const siteHost = site => String(site ?? "").split("/")[0];

  function defaultName(site) {
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    // A part of a site is named after its last bit (github.com/you/app -> App).
    const path = site.split("/").slice(1);
    if (path.length) {
      return cap(path.at(-1));
    }
    let base = site;
    try {
      base = Services.eTLD.getBaseDomainFromHost(site);
    } catch {}
    const name = cap(base.split(".")[0]);
    return site === base ? name : `${name} ${cap(site.slice(0, -base.length - 1))}`;
  }

  const displayName = section => section.name?.trim() || defaultName(section.sites[0] ?? "");

  function getSections() {
    const raw = readJSON(PREF_SECTIONS, null);
    if (!Array.isArray(raw)) {
      return defaultSections();
    }
    return raw
      .map(s => ({
        kind: s.kind === "collection" ? "collection" : "site",
        name: String(s.name ?? ""),
        sites: (Array.isArray(s.sites) ? s.sites : []).map(normalizeSite).filter(Boolean),
        color: /^#[0-9a-f]{6}$/i.test(s.color ?? "") ? s.color : null,
        customIcon: validateGroupIcon(s.customIcon),
        spaces: [...new Set((Array.isArray(s.spaces) ? s.spaces : []).filter(id => SPACE_ID.test(id)))],
        minTabs: Number.isInteger(s.minTabs) && s.minTabs >= 1 && s.minTabs <= MAX_MIN_TABS ? s.minTabs : null,
      }))
      .filter(s => s.sites.length || s.kind === "collection");
  }

  // Ids of the browser's spaces, as of the last layout.
  let knownSpaces = new Set();

  // Whether a section is used in the space with this id (null: no spaces).
  // Spaces it lists that don't exist (deleted, or from a backup made on
  // another computer) don't count, and with none left it's used everywhere.
  const inSpace = (section, spaceId) =>
    !spaceId ||
    section.spaces.includes(spaceId) ||
    !section.spaces.some(id => knownSpaces.has(id));

  // The browser's spaces, for the settings page.
  function getSpaces() {
    try {
      return gZenWorkspaces.getWorkspaces().map(w => ({ id: w.uuid, name: w.name, icon: w.icon ?? "" }));
    } catch {
      return [];
    }
  }
  const setSections = sections => writeJSON(PREF_SECTIONS, sections);

  const getCollapsed = () => new Set(readJSON(PREF_COLLAPSED, []));
  const setCollapsed = set => writeJSON(PREF_COLLAPSED, [...set]);

  // Earlier versions kept groups in numbered slots (zen.sitegroups.<n>.name/sites).
  function migrateOldPrefs() {
    if (Services.prefs.prefHasUserValue(PREF_SECTIONS)) {
      return;
    }
    const sections = [];
    let hadOld = false;
    for (let n = 1; n <= 8; n++) {
      const nameKey = `${PREF_BRANCH}${n}.name`;
      const sitesKey = `${PREF_BRANCH}${n}.sites`;
      if (!Services.prefs.prefHasUserValue(nameKey) && !Services.prefs.prefHasUserValue(sitesKey)) {
        continue;
      }
      hadOld = true;
      const name = Services.prefs.getStringPref(nameKey, "").trim();
      let sites = Services.prefs.getStringPref(sitesKey, "").split(/[\s,;]+/).map(normalizeSite).filter(Boolean);
      // youtu.be links redirect to youtube.com, so YouTube stays a single site.
      if (sites.includes("youtube.com")) {
        sites = sites.filter(s => s !== "youtu.be");
      }
      if (name && sites.length) {
        sections.push({ kind: sites.length > 1 ? "collection" : "site", name, sites, color: null });
      }
      Services.prefs.clearUserPref(nameKey);
      Services.prefs.clearUserPref(sitesKey);
    }
    setSections(hadOld ? sections : defaultSections());
  }

  /* ---------- on/off switch in Settings > Zen Mods ---------- */

  let modEnabled = true;
  async function refreshModEnabled() {
    try {
      const mods = await IOUtils.readJSON(PathUtils.join(PathUtils.profileDir, "zen-themes.json"));
      const mod = mods?.[MOD_ID];
      modEnabled =
        !Services.prefs.getBoolPref("zen.themes.disable-all", false) &&
        (!mod || mod.enabled === undefined || mod.enabled);
    } catch {
      modEnabled = true;
    }
  }

  /* ---------- header colors from site icons ---------- */

  function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) {
      return [0, 0, l];
    }
    const d = max - min;
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  }

  function hslToHex(h, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    const [r, g, b] =
      h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    const hex = v => Math.round((v + m) * 255).toString(16).padStart(2, "0");
    return `#${hex(r)}${hex(g)}${hex(b)}`;
  }

  /* ---------- readable text ---------- */

  // "#rrggbb", "rgb(a)(…)" or "color(srgb r g b / a)" -> [r, g, b], 0-255.
  function parseColor(value, backdrop) {
    if (/^#[0-9a-f]{6}$/i.test(value)) {
      return [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16));
    }
    const nums = (value.match(/-?[\d.]+/g) ?? []).map(Number);
    const rgb = nums.slice(0, 3);
    const channels = value.startsWith("color(") ? rgb.map(v => v * 255) : rgb;
    if (!backdrop) return channels;
    return channels.length === 3 ? mixRgb(channels, backdrop, nums[3] ?? 1) : backdrop;
  }
  const mixRgb = (a, b, share) => a.map((v, i) => v * share + b[i] * (1 - share));
  function luminance(rgb) {
    const [r, g, b] = rgb.map(v => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const contrast = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  // `fg`, or `fg` taken toward black or white until it reads on `bg`
  // (null: it already does). Same as the settings page's.
  function readableOn(fg, bg, min) {
    if (contrast(fg, bg) >= min) {
      return null;
    }
    const toward = luminance(bg) > 0.18 ? [0, 0, 0] : [255, 255, 255];
    let out = fg;
    for (let share = 0.1; share < 1.05 && contrast(out, bg) < min; share += 0.1) {
      out = mixRgb(toward, fg, Math.min(share, 1));
    }
    return "#" + out.map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
  }

  function compactLineColor(tint, dark, headerShare, tabShare) {
    const base = dark ? [24, 24, 37] : [245, 245, 247];
    const surfaces = [headerShare, tabShare].map(share => mixRgb(tint, base, share));
    const visible = candidate => surfaces.every(surface => contrast(candidate, surface) >= 1.5);
    const preferred = mixRgb(tint, base, 0.44);
    // Try softer shades first if the mockup's shade blends into the card.
    const shades = [0.34, 0.24, 0.14, 0.04, 0.54, 0.64, 0.74, 0.84, 0.94, 1];
    const neutral = dark ? [255, 255, 255] : [0, 0, 0];
    const line = visible(preferred) ? preferred
      : shades.map(share => mixRgb(tint, base, share)).find(visible)
        ?? [0.16, 0.24, 0.32, 0.48, 0.72].map(share => mixRgb(neutral, preferred, share)).find(visible)
        ?? neutral;
    return `rgb(${line.map(Math.round).join(", ")})`;
  }

  // Text colors for a section that keep it readable on its backgrounds.
  // The sidebar's own color isn't readable from CSS (themes use gradients),
  // so it's taken as near-black or near-white, the opposite of its text.
  function sectionInk(color, text, opts, sidebarStyle, selectedFill) {
    const dark = luminance(text) > 0.3;
    const base = dark ? [32, 32, 36] : [245, 245, 247];
    const [hPct, tPct] = strengthPcts(opts.strength);
    const bg = opts.background;
    const headerPct = bg === "header" || bg === "both" ? hPct : bg === "group" ? tPct : 0;
    const tabPct = bg === "tabs" || bg === "both" || bg === "group" ? tPct : 0;
    const tint = color ? parseColor(color) : text;
    const headerBg = mixRgb(tint, base, headerPct / 100);
    const header = opts.readable && headerPct ? readableOn(text, headerBg, 4.5) : null;
    // Names are bold, so plain headers get the lighter bar for large text.
    const label = opts.readable ? readableOn(tint, headerBg, headerPct ? 4.5 : 3) : null;

    // Whole-group cards share one tint; other compact buttons add a 16% overlay.
    const wholeGroup = bg === "group";
    const compactLine = color && (opts.groupLine || opts.headerLine)
      ? compactLineColor(tint, dark, wholeGroup ? headerPct / 100 : 0.16 + 0.84 * headerPct / 100, tabPct / 100)
      : null;
    let activeAccent = null;
    if (opts.groupLine && color) {
      const card = wholeGroup ? mixRgb(tint, base, tabPct / 100) : base;
      activeAccent = readableOn(tint, parseColor(selectedFill, card), 3) ?? color;
    }
    const headerTint = wholeGroup && !color ? parseColor(sidebarStyle.color, base)
      : !color && header ? parseColor(header) : tint;
    const buttonTint = !color && label ? parseColor(label) : headerTint;
    const neutral = dark ? [193, 187, 201] : [98, 93, 107];
    const compactInk = backdrop => readableOn(neutral, wholeGroup ? backdrop : mixRgb(buttonTint, backdrop, 0.16), 4.55);
    const compactHeader = pct => mixRgb(headerTint, base, pct / 100);
    const surface = name => parseColor(sidebarStyle.getPropertyValue(name), base);
    return {
      header,
      label,
      tabs: opts.readable && tabPct ? readableOn(text, mixRgb(tint, base, tabPct / 100), 4.5) : null,
      activeAccent,
      compactLine,
      indicator: compactInk(compactHeader(headerPct)),
      indicatorHover: compactInk(headerPct ? compactHeader(headerPct + 8) : surface("--zsg-hover-bg")),
      indicatorDrag: compactInk(surface("--zsg-drag-surface")),
    };
  }

  function setInk(el, attr, prop, value) {
    el.toggleAttribute(attr, !!value);
    if (value) {
      el.style.setProperty(prop, value);
    } else {
      el.style.removeProperty(prop);
    }
  }

  // Header color from a site icon:
  // - the most common color wins (YouTube: the red, not red mixed with white)
  // - white, grey and near-black pixels never count, so a half white, half
  //   green logo is green
  // - a mostly black/dark logo, or one with almost no color, gets no tint
  //   (null: the sidebar's normal text color)
  // - only when no single shade clearly leads is the color averaged
  function dominantColor(img) {
    const size = 32;
    const canvas = document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    // No smoothing: blending pixels while scaling invents in-between shades.
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    // Count every exact colorful shade (logos use flat colors; gradients
    // spread over many slightly different ones), and its hue family
    // (12 families of 30°, shifted so pure red sits in the middle of one).
    const shades = new Map();
    const families = Array.from({ length: 12 }, () => ({ n: 0, r: 0, g: 0, b: 0 }));
    const add = (into, r, g, b) => {
      into.n++;
      into.r += r;
      into.g += g;
      into.b += b;
    };
    let opaque = 0;
    let dark = 0;
    let colorful = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
      if (a < 128) {
        continue;
      }
      opaque++;
      const [h, s, l] = rgbToHsl(r, g, b);
      if (l < 0.2) {
        dark++;
        continue;
      }
      if (l > 0.85 || s < 0.25) {
        continue; // white / grey
      }
      colorful++;
      const key = (r << 16) | (g << 8) | b;
      if (!shades.has(key)) {
        shades.set(key, { n: 0, r: 0, g: 0, b: 0 });
      }
      add(shades.get(key), r, g, b);
      add(families[Math.floor(((h + 15) % 360) / 30)], r, g, b);
    }
    if (!opaque || dark / opaque >= 0.75 || colorful / opaque < 0.08) {
      return null;
    }
    // The most common shade, if it clearly leads; otherwise the average of
    // the biggest hue family (counting its neighbours, so a gradient that
    // crosses a family border isn't split in two).
    const [top, second] = [...shades.values()].sort((a, b) => b.n - a.n);
    let pick = top;
    if (second && top.n < second.n * 1.5 && top.n < colorful * 0.25) {
      const score = i => families[i].n + 0.5 * (families[(i + 11) % 12].n + families[(i + 1) % 12].n);
      let best = 0;
      for (let i = 1; i < 12; i++) {
        if (score(i) > score(best)) {
          best = i;
        }
      }
      pick = families[best];
    }
    let [h, s, l] = rgbToHsl(pick.r / pick.n, pick.g / pick.n, pick.b / pick.n);
    // Keep it readable on the sidebar without changing its character.
    l = Math.min(Math.max(l, 0.45), 0.72);
    s = Math.max(s, 0.45);
    return hslToHex(h, s, l);
  }

  function loadImage(src) {
    return new Promise(resolve => {
      const img = new window.Image();
      img.onload = () => resolve(img.naturalWidth ? img : null);
      img.onerror = () => resolve(null);
      setTimeout(() => resolve(null), 5000);
      img.src = src;
    });
  }

  const MAX_ICON_BYTES = 1024 * 1024;
  const MAX_ICON_EDGE = 64;
  const PNG_PREFIX = "data:image/png;base64,";

  function validateGroupIcon(value) {
    if (typeof value !== "string" || value.length > 44000 || !value.startsWith(PNG_PREFIX)) return null;
    try {
      const bytes = window.atob(value.slice(PNG_PREFIX.length));
      const withinBound = offset => bytes.slice(offset, offset + 3) === "\0\0\0" &&
        bytes.charCodeAt(offset + 3) > 0 && bytes.charCodeAt(offset + 3) <= MAX_ICON_EDGE;
      return bytes.startsWith("\x89PNG\r\n\x1a\n\0\0\0\rIHDR") && withinBound(16) && withinBound(20) &&
        bytes.endsWith("\0\0\0\0IEND\xaeB\`\x82") ? value : null;
    } catch {
      return null;
    }
  }

  function renderGroupIcon(image) {
    const width = image.naturalWidth ?? image.width;
    const height = image.naturalHeight ?? image.height;
    if (!(width > 0 && height > 0)) return null;
    const scale = Math.min(1, MAX_ICON_EDGE / width, MAX_ICON_EDGE / height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    return validateGroupIcon(canvas.toDataURL("image/png"));
  }

  function rasterType(bytes) {
    const head = String.fromCharCode(...bytes.subarray(0, 16));
    if (head.startsWith("\x89PNG\r\n\x1a\n")) return "image/png";
    if (head.startsWith("\xff\xd8\xff")) return "image/jpeg";
    if (head.startsWith("RIFF") && head.slice(8, 12) === "WEBP") return "image/webp";
    if (head.startsWith("\0\0\x01\0")) return "image/x-icon";
    if (head.startsWith("GIF87a") || head.startsWith("GIF89a")) return "image/gif";
    return null;
  }

  async function normalizeGroupIcon(file) {
    if (!file.size || file.size > MAX_ICON_BYTES) return null;
    const type = rasterType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
    if (!["image/png", "image/jpeg", "image/webp"].includes(type)) return null;
    const bitmap = await window.createImageBitmap(file);
    try {
      return renderGroupIcon(bitmap);
    } finally {
      bitmap.close();
    }
  }

  const decodedGroupIcons = new Map();

  function decodeStoredGroupIcon(value) {
    const png = validateGroupIcon(value);
    if (!png) return Promise.resolve(null);
    if (!decodedGroupIcons.has(png)) {
      if (decodedGroupIcons.size >= 128) decodedGroupIcons.delete(decodedGroupIcons.keys().next().value);
      decodedGroupIcons.set(png, verifyGroupIcon(png));
    }
    return decodedGroupIcons.get(png);
  }

  async function verifyGroupIcon(png) {
    try {
      const bytes = Uint8Array.from(window.atob(png.slice(PNG_PREFIX.length)), c => c.charCodeAt(0));
      const bitmap = await window.createImageBitmap(new window.Blob([bytes], { type: "image/png" }));
      bitmap.close();
      return png;
    } catch {
      return null;
    }
  }

  function iconCandidates(site) {
    const list = [];
    // An open tab on exactly this site (not a sub-site: a YouTube Music tab
    // must not lend its icon to YouTube).
    for (const tab of gBrowser.tabs) {
      const host = tabHost(tab);
      const image = tab.getAttribute("image");
      if (image && (host === site || host === "www." + site)) {
        list.push(image);
        break;
      }
    }
    list.push(`page-icon:https://www.${site}/`, `page-icon:https://${site}/`, `https://${site}/favicon.ico`);
    return list;
  }

  function committedSitePages(site, tabs) {
    const pages = new Set();
    for (const tab of tabs) {
      const spec = tab.linkedBrowser?.currentURI?.spec;
      if (spec && /^https?:\/\//i.test(spec)) {
        const host = new URL(spec).hostname;
        if (host === site || host === `www.${site}`) {
          pages.add(spec);
        }
      }
    }
    return pages;
  }

  function safeFaviconSource(image) {
    if (/^data:image\/svg\+xml[;,]/i.test(image)) {
      const { getMozRemoteImageURL } = ChromeUtils.importESModule("moz-src:///toolkit/modules/FaviconUtils.sys.mjs");
      return getMozRemoteImageURL(image, { size: Math.floor(16 * window.devicePixelRatio), stretch: false });
    }
    return /^data:image\/(?:png|jpeg|gif|webp|x-icon|vnd\.microsoft\.icon|bmp)[;,]/i.test(image) ? image : null;
  }

  async function savedSiteFavicon(site, pages) {
    const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
    const roots = [`https://${site}/`, `https://www.${site}/`, `http://${site}/`, `http://www.${site}/`];
    for (const spec of new Set([...pages, ...roots])) {
      const favicon = await PlacesUtils.favicons.getFaviconForPage(Services.io.newURI(spec));
      const image = safeFaviconSource(favicon?.dataURI?.spec);
      if (image) {
        return { image, fromOpenPage: pages.has(spec) };
      }
    }
    return null;
  }

  const compactIconRequests = new WeakMap();
  const ICON_RETRY_MS = 1000;
  const AUTO_ICON_RETRY_MS = 24 * 60 * 60 * 1000;
  const autoIconPref = site => `${PREF_BRANCH}auto-favicon.${encodeURIComponent(site)}`;

  function singleSite(section) {
    const site = siteHost(section.sites[0]);
    return site && section.sites.every(entry => siteHost(entry) === site) ? site : "";
  }

  async function savedFaviconConfigurations() {
    const snapshot = Services.prefs.getStringPref(PREF_SECTIONS, "");
    const collections = new Map();
    for (const section of getSections()) {
      const site = singleSite(section);
      if (!site || (section.customIcon && await decodeStoredGroupIcon(section.customIcon))) continue;
      if (!collections.has(site)) collections.set(site, new Set());
      collections.get(site).add(JSON.stringify([...section.sites].sort()));
    }
    return snapshot === Services.prefs.getStringPref(PREF_SECTIONS, "") ? collections : null;
  }

  function newlyEligibleSites(before, after) {
    return [...after].filter(([site, configs]) => [...configs].some(config => !before.get(site)?.has(config)))
      .map(([site]) => site);
  }

  async function savedFaviconSites() {
    return new Set((await savedFaviconConfigurations())?.keys());
  }

  function faviconTabs() {
    const { PrivateBrowsingUtils } = ChromeUtils.importESModule("resource://gre/modules/PrivateBrowsingUtils.sys.mjs");
    return [...Services.wm.getEnumerator("navigator:browser")]
      .filter(win => win.gBrowser && !PrivateBrowsingUtils.isWindowPrivate(win))
      .flatMap(win => [...win.gBrowser.tabs]);
  }

  function autoIconState(site) {
    const data = readJSON(autoIconPref(site), null);
    return { icon: validateGroupIcon(data?.icon), retryAfter: Number(data?.retryAfter) || 0 };
  }

  async function fetchSiteIcon(site) {
    const url = URL.parse(`https://${site}/favicon.ico`);
    if (!url || url.hostname !== site || url.origin !== `https://${site}` || url.pathname !== "/favicon.ico") {
      return null;
    }
    const response = await fetch(url.href, {
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.body) {
      return null;
    }
    const reader = response.body.getReader();
    const chunks = [];
    let length = 0;
    try {
      if (!response.ok) return null;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > MAX_ICON_BYTES) return null;
        chunks.push(value);
      }
    } finally {
      reader.cancel().catch(() => {});
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const mediaType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    const type = rasterType(bytes) || (mediaType === "image/svg+xml" ? mediaType : null);
    return type ? safeFaviconSource(`data:${type};base64,${bytes.toBase64()}`) : null;
  }

  async function storeSiteIcon(site, source) {
    if (!source) return false;
    const image = await loadImage(source);
    if (!image) return false;
    let icon;
    try {
      icon = renderGroupIcon(image);
    } catch {
      return false;
    }
    const before = autoIconState(site).icon;
    if (icon && !(before && await decodeStoredGroupIcon(before)) && autoIconState(site).icon === before) {
      writeJSON(autoIconPref(site), { icon, retryAfter: 0 });
    }
    return !!icon;
  }

  async function acquireSavedFavicon(site, allowNetwork) {
    if (!modEnabled || !(await savedFaviconSites()).has(site)) return;
    const initialIcon = autoIconState(site).icon;
    if (initialIcon && await decodeStoredGroupIcon(initialIcon)) return;
    const pages = committedSitePages(site, faviconTabs());
    const cached = await savedSiteFavicon(site, pages).catch(() => null);
    if (await storeSiteIcon(site, cached?.image)) return;

    // These synchronous pref operations share one claim across all browser windows.
    if (!allowNetwork || !(await savedFaviconSites()).has(site) || !modEnabled) return;
    const { icon, retryAfter } = autoIconState(site);
    if ((icon && icon !== initialIcon) || retryAfter > Date.now()) return;
    writeJSON(autoIconPref(site), { icon: null, retryAfter: Date.now() + AUTO_ICON_RETRY_MS });
    await storeSiteIcon(site, await fetchSiteIcon(site).catch(() => null));
  }

  async function updateCompactIcon(icon, site, tabs, customIcon) {
    // The raw tab image can belong to the previous page during navigation.
    const savedIcon = site ? autoIconState(site).icon : null;
    const pages = site ? committedSitePages(site, tabs) : new Set();
    const pageKey = [...pages].join("\n");
    const previous = compactIconRequests.get(icon);
    if (previous?.site === site && previous.customIcon === customIcon && previous.savedIcon === savedIcon &&
        previous.pageKey === pageKey && Date.now() < previous.retryAfter) {
      return;
    }
    const request = { site, customIcon, savedIcon, pageKey, retryAfter: Infinity };
    compactIconRequests.set(icon, request);
    if (previous?.site !== site || (previous.customIcon && !customIcon)) {
      icon.hidden = true;
      icon.removeAttribute("src");
    }
    const localIcon = (customIcon && await decodeStoredGroupIcon(customIcon)) ||
      (savedIcon && await decodeStoredGroupIcon(savedIcon));
    if (compactIconRequests.get(icon) !== request) return;
    if (localIcon) {
      if (icon.getAttribute("src") !== localIcon) {
        icon.hidden = true;
        icon.setAttribute("src", localIcon);
      }
      return;
    }
    if (!site) {
      icon.hidden = true;
      icon.removeAttribute("src");
      return;
    }
    const favicon = await savedSiteFavicon(site, pages).catch(() => null);
    if (compactIconRequests.get(icon) !== request) {
      return;
    }
    if (!favicon) {
      icon.hidden = true;
      icon.removeAttribute("src");
    } else if (favicon.image !== icon.getAttribute("src")) {
      icon.hidden = true;
      icon.setAttribute("src", favicon.image);
    }
    if (!favicon || (pages.size && !favicon.fromOpenPage)) {
      request.retryAfter = Date.now() + ICON_RETRY_MS;
    }
  }

  // Cached color for a website: "#rrggbb", "" (icon has no clear color),
  // or undefined (not worked out yet).
  // (A part of a site, like github.com/you, uses the website's icon.)
  const cachedIconColor = site => readJSON(PREF_ICON_COLORS, {})[siteHost(site)];

  const colorJobs = new Map();
  // Sites with no trustworthy icon yet; retried once a tab's icon arrives.
  const unsureSites = new Set();
  function retryUnsureColors() {
    for (const site of unsureSites) {
      colorJobs.delete(site);
    }
    unsureSites.clear();
    schedule();
  }
  function iconColor(site) {
    site = siteHost(site);
    const cached = cachedIconColor(site);
    if (cached !== undefined) {
      return Promise.resolve(cached || null);
    }
    if (!colorJobs.has(site)) {
      const job = (async () => {
        let color = null;
        let sure = false; // only a real icon's answer is cached
        for (const src of iconCandidates(site)) {
          const img = await loadImage(src);
          if (!img) {
            continue;
          }
          try {
            color = dominantColor(img);
          } catch {}
          // No color from "page-icon:" may just be Zen's grey placeholder (a
          // site this profile hasn't visited yet), so try the next icon.
          if (color || !src.startsWith("page-icon:")) {
            sure = true;
            break;
          }
        }
        if (sure) {
          writeJSON(PREF_ICON_COLORS, { ...readJSON(PREF_ICON_COLORS, {}), [site]: color ?? "" });
          colorJobs.delete(site);
        } else {
          unsureSites.add(site); // the job stays, so it isn't rerun each layout
        }
        return color;
      })();
      colorJobs.set(site, job);
    }
    return colorJobs.get(site);
  }

  // Color for a section's header, or null. Starts the icon lookup if needed;
  // the header updates when the color cache pref changes.
  function sectionColor(section) {
    if (section.color) {
      return section.color;
    }
    for (const site of section.sites) {
      const cached = cachedIconColor(site);
      if (cached === undefined) {
        iconColor(site);
        return null;
      }
      if (cached) {
        return cached;
      }
    }
    return null;
  }

  /* ---------- matching ---------- */

  // URL a tab is on or about to load. New tabs report about:blank until the
  // page starts loading, so look at what was requested before that.
  const pendingURL = new WeakMap();

  function parseURI(spec) {
    try {
      return Services.io.newURI(spec);
    } catch {
      return null;
    }
  }

  function tabURI(tab) {
    const browser = tab.linkedBrowser;
    const pending = browser && pendingURL.get(browser);
    if (pending) {
      return parseURI(pending);
    }
    let uri = browser?.currentURI;
    if (!uri || BLANK_PAGES.has(uri.spec)) {
      const typed = browser?.userTypedValue;
      const typedURI = typed && /^https?:\/\//i.test(typed) ? parseURI(typed) : null;
      if (typedURI) {
        return typedURI;
      }
      try {
        const lazy = SessionStore.getLazyTabValue(tab, "url");
        if (lazy) {
          uri = parseURI(lazy) ?? uri;
        }
      } catch {}
    }
    return uri;
  }

  // The site each tab was last on. A tab woken from unloaded is on
  // about:blank until its page starts loading (Zen forgets the address it
  // kept for it), so it keeps its site meanwhile: otherwise it leaves its
  // section for a moment, the tabs below it move up, and it comes back at
  // the section's end.
  const lastAddress = new WeakMap();

  // Where a tab is, as website + path in lower case with no query, like
  // "github.com/zen-browser/desktop/issues", or null (about:, file:, etc.).
  function tabAddress(tab) {
    let address = null;
    try {
      const uri = tabURI(tab);
      if (uri?.spec === "about:blank" && lastAddress.has(tab)) {
        return lastAddress.get(tab);
      }
      const host = uri?.host?.toLowerCase();
      if (host) {
        address = host + uri.pathQueryRef.replace(/[?#].*$/, "").replace(/\/+$/, "").toLowerCase();
      }
    } catch {} // about:, file:, etc.
    if (address) {
      lastAddress.set(tab, address);
    } else {
      lastAddress.delete(tab);
    }
    return address;
  }

  const tabHost = tab => tabAddress(tab)?.split("/")[0] ?? null;

  // Whether an address is on a section's site: the site itself or a
  // sub-site, and for a site with a path, that page or one below it.
  function siteMatches(address, site) {
    const [host, ...path] = address.split("/");
    const [siteDomain, ...sitePath] = site.split("/");
    if (host !== siteDomain && !host.endsWith("." + siteDomain)) {
      return false;
    }
    return sitePath.every((part, i) => path[i] === part);
  }

  // Index of the section whose website matches most specifically, or -1.
  // With `spaceId`, only sections used in that space count.
  function sectionIndexFor(address, sections, spaceId = null) {
    if (!address) {
      return -1;
    }
    let best = -1;
    let bestLen = 0;
    sections.forEach((section, i) => {
      if (spaceId && !inSpace(section, spaceId)) {
        return;
      }
      for (const d of section.sites) {
        if (d.length > bestLen && siteMatches(address, d)) {
          best = i;
          bestLen = d.length;
        }
      }
    });
    return best;
  }

  /* ---------- sidebar layout ---------- */

  const isOurs = el => el.classList.contains("zsg-header") || el.classList.contains("zsg-rest");

  function isContent(el) {
    if (el.localName === "tab") {
      return !el.hasAttribute("zen-empty-tab") && !el.closing && !el.pinned;
    }
    return CONTAINER_TAGS.has(el.localName);
  }

  function nextContent(el) {
    let n = el.nextElementSibling;
    while (n && !isContent(n)) {
      n = n.nextElementSibling;
    }
    return n;
  }

  let compactTooltip;

  function showCompactTooltip(button) {
    if (!button.matches(":focus-visible")) {
      return;
    }
    if (!compactTooltip) {
      compactTooltip = document.createXULElement("tooltip");
      const description = document.createXULElement("description");
      description.className = "tooltip-label";
      compactTooltip.append(description);
      document.getElementById("mainPopupSet").append(compactTooltip);
    }
    compactTooltip.firstElementChild.textContent = button.title;
    const onRight = document.documentElement.getAttribute("zen-right-side") === "true";
    compactTooltip.openPopup(button, onRight ? "start_before" : "end_before");
  }

  function wireCompactButton(button) {
    // Zen handles these keys in the system group using its last focused tab or folder.
    button.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.stopPropagation();
      }
    }, { mozSystemGroup: true });
    button.addEventListener("focus", () => showCompactTooltip(button));
    button.addEventListener("blur", () => {
      if (compactTooltip?.anchorNode === button) {
        compactTooltip.hidePopup();
      }
    });
  }

  function makeHeader(label) {
    const header = document.createXULElement("hbox");
    header.className = "zsg-header";
    header.setAttribute("data-label", label);
    header.setAttribute("context", "zsg-header-menu");
    const chevron = document.createXULElement("image");
    chevron.className = "zsg-chevron";
    const text = document.createXULElement("label");
    text.className = "zsg-label";
    const count = document.createXULElement("label");
    count.className = "zsg-count";
    const line = document.createXULElement("hbox");
    line.className = "zsg-line";
    // "Clear" or "Unload", whichever the options pick (updateHeader).
    const clear = document.createXULElement("label");
    clear.className = "zsg-clear";
    const compact = document.createElement("button");
    compact.className = "zsg-compact";
    compact.type = "button";
    const icon = document.createElement("img");
    icon.className = "zsg-compact-icon";
    icon.alt = "";
    icon.hidden = true;
    icon.addEventListener("load", () => { icon.hidden = !icon.naturalWidth; });
    compact.append(icon);
    wireCompactButton(compact);
    header.append(chevron, text, count, line, clear, compact);

    // Keep clicks away from the tab strip (double-click there opens a new tab).
    for (const type of ["mousedown", "dblclick", "auxclick"]) {
      header.addEventListener(type, e => e.stopPropagation());
    }
    header.addEventListener("mousedown", e => pressHeader(header, e));
    header.addEventListener("click", e => {
      e.stopPropagation();
      if (swallowClick) {
        swallowClick = false;
        return;
      }
      if (e.button !== 0 || header.hasAttribute("zsg-empty")) {
        return;
      }
      if (e.target.classList.contains("zsg-clear")) {
        header.getAttribute("zsg-button") === "unload" ? unloadGroup(header) : closeGroup(header);
      } else {
        animated(header.parentElement, () => toggleCollapsed(header.getAttribute("data-label")));
      }
    });
    return header;
  }

  function makeRestDivider() {
    const rest = document.createXULElement("hbox");
    rest.className = "zsg-rest";
    const line = document.createXULElement("hbox");
    line.className = "zsg-line";
    const clear = document.createXULElement("label");
    clear.className = "zsg-rest-clear";
    clear.setAttribute("value", "Clear");
    clear.setAttribute("tooltiptext", "Close the tabs below (the ones not in a section)");
    const compactClear = document.createElement("button");
    compactClear.type = "button";
    compactClear.className = "zsg-rest-compact-clear";
    compactClear.title = "Clear ungrouped tabs";
    compactClear.setAttribute("aria-label", compactClear.title);
    wireCompactButton(compactClear);
    rest.append(line, clear, compactClear);
    for (const type of ["mousedown", "dblclick", "auxclick"]) {
      rest.addEventListener(type, e => e.stopPropagation());
    }
    rest.addEventListener("click", e => {
      e.stopPropagation();
      if (e.button === 0 && (e.target === clear || e.target === compactClear)) {
        closeRest(rest);
      }
    });
    return rest;
  }

  const BUTTONS = {
    clear: ["Clear", "Close the tabs in this section (keeps the one you're on; click again to close it too)"],
    unload: ["Unload", "Unload all tabs in this section"],
  };

  // A tab whose page is loaded (not unloaded, and not waiting to load).
  const isLoaded = tab => !tab.hasAttribute("pending");

  function setColor(el, color, ink) {
    el.style.setProperty("--zsg-color", color ?? "");
    el.style.setProperty("--zsg-active-accent", ink?.activeAccent ?? "");
    el.style.setProperty("--zsg-compact-line", ink?.compactLine ?? "");
  }

  // A section's color: its own (picked or from its icon), the one color
  // for all, or null with colors off.
  function colorFor(section, opts) {
    if (!opts.colored) {
      return null;
    }
    return opts.colorMode === "single" ? opts.singleColor : sectionColor(section);
  }

  function updateHeader(header, section, tabs, opts, look) {
    const label = displayName(section);
    const count = tabs.length;
    const folded = count > 0 && opts.collapsed.has(label);
    header.querySelector(".zsg-label").setAttribute("value", label);
    header.querySelector(".zsg-count").setAttribute("value", String(count));
    header.toggleAttribute("zsg-closed", folded);
    header.toggleAttribute("zsg-empty", !count);
    const compact = header.querySelector(".zsg-compact");
    compact.setAttribute("data-initial", Array.from(label)[0]?.toUpperCase() ?? "?");
    updateCompactIcon(compact.querySelector(".zsg-compact-icon"), singleSite(section), tabs, section.customIcon ?? null);
    const title = `${label} · ${count} ${count === 1 ? "tab" : "tabs"}`;
    compact.setAttribute("title", title);
    if (compactTooltip?.anchorNode === compact) {
      compactTooltip.firstElementChild.textContent = title;
    }
    compact.setAttribute("aria-label", title);
    compact.setAttribute("aria-expanded", String(!folded && count > 0));
    compact.setAttribute("aria-disabled", String(!count));
    if (count) {
      compact.setAttribute("data-count", String(count));
    } else {
      compact.removeAttribute("data-count");
    }
    const showCount = opts.tabCount === "always" || (folded && opts.tabCount !== "never");
    const indicator = showCount ? "count" : opts.chevron !== "hidden" ? "chevron" : opts.headerLine ? "line" : null;
    if (count && indicator) {
      compact.setAttribute("data-indicator", indicator);
    } else {
      compact.removeAttribute("data-indicator");
    }
    header.toggleAttribute("zsg-chevron-right", opts.chevron === "right");
    header.toggleAttribute("zsg-chevron-hidden", opts.chevron === "hidden");
    header.setAttribute("zsg-button", opts.button);
    header.toggleAttribute("zsg-none-loaded", !tabs.some(isLoaded));
    header.toggleAttribute("zsg-new", tabs.some(t => t.hasAttribute("zsg-new")));
    const [text, tooltip] = BUTTONS[opts.button] ?? BUTTONS.clear;
    const button = header.querySelector(".zsg-clear");
    button.setAttribute("value", text);
    button.setAttribute("tooltiptext", tooltip);
    header.toggleAttribute("zsg-auto", !!section.auto);
    if (section.auto) {
      header.setAttribute("data-site", section.sites[0]);
    } else {
      header.removeAttribute("data-site");
    }
    header.toggleAttribute("zsg-colored", !!look.color);
    setColor(header, look.color, look.ink);
    setInk(header, "zsg-fg", "--zsg-fg", look.ink?.header);
    setInk(header, "zsg-label", "--zsg-label", look.ink?.label);
    header.style.setProperty("--zsg-indicator", look.ink?.indicator ?? "");
    header.style.setProperty("--zsg-indicator-hover", look.ink?.indicatorHover ?? "");
    header.style.setProperty("--zsg-indicator-drag", look.ink?.indicatorDrag ?? "");
  }

  function ungroup(tab) {
    for (const name of ["zsg-group", "zsg-collapsed", "zsg-first", "zsg-last", "zsg-card-last"]) {
      tab.removeAttribute(name);
    }
    setColor(tab, null);
    setInk(tab, "zsg-fg", "--zsg-fg", null);
  }

  // A split view: Zen keeps its tabs together in one box in the tab list.
  const isSplit = el =>
    (el.localName === "tab-group" && el.hasAttribute("split-view-group")) || el.localName === "tab-split-view-wrapper";

  function ungroupSplit(el) {
    el.removeAttribute("zsg-split");
    el.removeAttribute("zsg-collapsed");
    el.removeAttribute("zsg-card-last");
    setColor(el, null);
    for (const tab of el.querySelectorAll("tab")) {
      ungroup(tab);
    }
  }

  const splitTabs = el => [...el.querySelectorAll("tab")].filter(t => !t.closing);

  function compactSplitPanes(split) {
    if (!modEnabled || !isSplit(split) || !split.closest(".zen-workspace-normal-tabs-section")) {
      return [];
    }
    const tabs = splitTabs(split);
    const max = split.localName === "tab-split-view-wrapper" ? 2 : 4;
    return tabs.length >= 2 && tabs.length <= max && tabs.every(tab =>
      !tab.hidden &&
      !tab.matches('[pinned], [zen-essential], [zen-glance-tab], [zen-empty-tab]') &&
      tab.linkedBrowser?.currentURI?.spec !== "about:opentabs"
    ) ? tabs : [];
  }

  const compactSplitOrder = new WeakMap();

  function updateCompactSplits() {
    for (const split of document.querySelectorAll(
      ".zen-workspace-normal-tabs-section :is(tab-group[split-view-group], tab-split-view-wrapper), [zsg-compact-split]"
    )) {
      const panes = compactSplitPanes(split);
      const previous = compactSplitOrder.get(split);
      if (previous?.length === panes.length && panes.every((tab, index) => previous[index] === tab)) {
        continue;
      }
      compactSplitOrder.set(split, panes);
      split.toggleAttribute("zsg-compact-split", !!panes.length);
      for (const control of split.querySelectorAll(":scope > :is(.zsg-split-decoration, .zsg-split-separate)")) {
        control.remove();
      }
      if (!panes.length) {
        continue;
      }
      // Keep the first and last children of a native wrapper as tabs.
      const before = panes[1].parentElement === split ? panes[1] : null;
      const surface = document.createElement("div");
      surface.className = "zsg-split-decoration";
      surface.setAttribute("aria-hidden", "true");
      split.insertBefore(surface, before);
      for (let gap = 1; gap < panes.length; gap++) {
        split.insertBefore(makeSplitSeparator(split, panes, gap), before);
      }
    }
  }

  const splitLeaves = node => node.children ? node.children.flatMap(splitLeaves) : [node];

  function cleanLegacySplitters(splitter, data, previousRoot) {
    if (previousRoot !== data.layoutTree) {
      splitter._removeNodeSplitters(previousRoot, false);
    }
    if (splitter._data[splitter.currentView] !== data) {
      // Native detach also lays out inactive splits; discard their offscreen resize handles.
      splitter._removeNodeSplitters(data.layoutTree, true);
    }
  }

  function snapLegacySplit(panes, gap) {
    const splitter = gZenViewSplitter;
    const data = splitter._data?.find(group =>
      group.tabs.length === panes.length && panes.every(tab => group.tabs.includes(tab))
    );
    if (!data?.layoutTree || !splitter._tabToSplitNode || !splitter._removeNodeSplitters) {
      return false;
    }
    const leaves = splitLeaves(data.layoutTree);
    if (!panes.every(tab => leaves.some(leaf => leaf.tab === tab))) {
      return false;
    }

    const selected = gBrowser.selectedTab;
    const left = panes.slice(0, gap);
    const right = panes.slice(gap);
    const detachLeft = gap === 1 || (left.length === right.length && right.includes(selected));
    const moving = detachLeft ? left : right;
    const remaining = detachLeft ? right : left;
    if (moving.length === 2 && !splitter.canSplit) {
      return false;
    }
    const detached = leaves.filter(leaf => moving.includes(leaf.tab));
    let branch = detached[0].parent;
    let firstSize = 50;
    if (detached.length === 2) {
      const [first, second] = detached;
      while (branch && !splitLeaves(branch).includes(second)) {
        branch = branch.parent;
      }
      if (first.parent === second.parent && first.sizeInParent > 0 && second.sizeInParent > 0) {
        firstSize = 100 * first.sizeInParent / (first.sizeInParent + second.sizeInParent);
      }
    }

    for (const leaf of detached) {
      const previousRoot = data.layoutTree;
      try {
        // A split that hasn't been opened yet has a tree but no rendered leaf lookup.
        splitter._tabToSplitNode.set(leaf.tab, leaf);
        splitter.removeTabFromGroup(leaf.tab, undefined, { forUnsplit: true });
      } finally {
        cleanLegacySplitters(splitter, data, previousRoot);
      }
    }

    if (detachLeft) {
      for (const tab of moving) {
        gBrowser.moveTabBefore(tab, remaining[0]);
      }
    } else {
      let after = remaining.at(-1);
      for (const tab of moving) {
        gBrowser.moveTabAfter(tab, after);
        after = tab;
      }
    }
    if (moving.length === 2) {
      const rebuilt = splitter.splitTabs(moving, branch?.direction === "column" ? "hsep" : "vsep", -1, { activate: false });
      const nodes = detached.map(leaf => rebuilt?.layoutTree.children.find(node => node.tab === leaf.tab));
      if (nodes.every(Boolean)) {
        [nodes[0].sizeInParent, nodes[1].sizeInParent] = [firstSize, 100 - firstSize];
        rebuilt.layoutTree.children = nodes;
      }
    }
    if (gBrowser.selectedTab !== selected && selected.isConnected) {
      gBrowser.selectedTab = selected;
    }
    return true;
  }

  function makeSplitSeparator(split, panes, gap) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "zsg-split-separate";
    button.title = panes.length === 2 ? "Separate split view" : `Separate split view after pane ${gap}`;
    button.setAttribute("aria-label", button.title);
    button.style.setProperty("--zsg-pane-before", `--zsg-pane-${gap}`);
    button.style.setProperty("--zsg-pane-after", `--zsg-pane-${gap + 1}`);
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", "20");
    svg.setAttribute("height", "12");
    svg.setAttribute("viewBox", "0 0 24 12");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.5");
    svg.setAttribute("stroke-linecap", "round");
    for (const shape of ["M2 6H22", "M2 6H7 M9 9L12 3 M13 9L16 3 M18 6H22"]) {
      const path = document.createElementNS(svgNS, "path");
      path.setAttribute("d", shape);
      svg.append(path);
    }
    button.append(svg);
    button.addEventListener("mousedown", event => event.stopPropagation());
    wireCompactButton(button);
    button.addEventListener("click", event => {
      event.stopPropagation();
      const current = compactSplitPanes(split);
      if (!button.getClientRects().length || current.length !== panes.length ||
          !current.every((tab, index) => tab === panes[index])) {
        return;
      }
      const selected = panes.find(tab => tab.selected);
      const focus = event.detail === 0 && document.activeElement === button;
      if (split.localName === "tab-split-view-wrapper") {
        split.unsplitTabs("icon_separate");
      } else if (panes.length === 2) {
        gZenViewSplitter.removeTabFromGroup(panes.find(tab => tab !== selected));
      } else if (!snapLegacySplit(panes, gap)) {
        return;
      }
      schedule();
      if (focus) {
        requestAnimationFrame(() => {
          const pane = selected ?? panes[gap - 1];
          if (!pane.isConnected || pane.closing) {
            return;
          }
          // The strip keeps DOM focus on its selected tab and tracks keyboard focus separately.
          gBrowser.selectedTab?.focus();
          const strip = gBrowser.tabContainer;
          strip.ariaFocusedItem = pane;
          if (strip.ariaFocusedItem !== pane && document.activeElement !== pane) {
            // An inactive legacy split's panes aren't individual keyboard targets in Zen.
            pane.closest("[zsg-compact-split]")?.querySelector(":scope > .zsg-split-separate")?.focus();
          }
        });
      }
    });
    return button;
  }

  // Temporary sections for sites that aren't in a section but have at least
  // `min` tabs open in this space, in the order their first tab comes.
  // Automatic sections formed last time, by space: they stay until they're
  // down to one tab, so closing a tab or two doesn't break one up.
  const autoFormed = new Map();

  function autoSections(content, sections, spaceId, min) {
    const counts = new Map();
    for (const el of content) {
      const tabs = isSplit(el) ? splitTabs(el) : el.localName === "tab" ? [el] : [];
      for (const tab of tabs) {
        const address = tabAddress(tab);
        if (address && sectionIndexFor(address, sections, spaceId) < 0) {
          const site = siteForHost(siteHost(address));
          counts.set(site, (counts.get(site) ?? 0) + 1);
        }
      }
    }
    // A name that two sites would share (example.com and example.net), or
    // that a section already has, becomes the full address for all of them,
    // so names don't change with which tab comes first.
    const names = new Set(sections.map(displayName));
    const before = autoFormed.get(spaceId) ?? new Set();
    const formed = [...counts].filter(([site, n]) => n >= (before.has(site) ? 2 : min)).map(([site]) => site);
    autoFormed.set(spaceId, new Set(formed));
    const shared = new Map();
    for (const site of formed) {
      shared.set(defaultName(site), (shared.get(defaultName(site)) ?? 0) + 1);
    }
    const autos = [];
    for (const site of formed) {
      const short = defaultName(site);
      const name = names.has(short) || shared.get(short) > 1 ? site : "";
      const section = { kind: "site", name, sites: [site], color: null, spaces: [], minTabs: 1, auto: true };
      if (!names.has(displayName(section))) {
        names.add(displayName(section));
        autos.push(section);
      }
    }
    return autos;
  }

  // Each floating section's anchor tab, by space and section name.
  const anchors = new Map();

  // Lays out one space's tabs. Returns the tabs it put in a section.
  function layoutSection(container, sections, opts, selectedFill = "") {
    const spaceId = container.getAttribute("zen-workspace-id");
    const content = [...container.children].filter(isContent);
    if (opts.autoGroup) {
      sections = sections.concat(autoSections(content, sections, spaceId, opts.autoGroup));
    } else {
      autoFormed.delete(spaceId);
    }
    // A floating section stays where its first tab is; the others go on top.
    // "mixed" floats only the automatic ones (saved sections stay on top).
    const floats = si => opts.position === "in-place" || (opts.position === "mixed" && !!sections[si].auto);
    const anchorKey = si => `${spaceId}|${sections[si].auto ? sections[si].sites[0] : displayName(sections[si])}`;
    // Each entry is a tab, or a split view that moves as one (it joins the
    // section of its first tab that has one).
    let grouped = [];
    for (const el of content) {
      const split = isSplit(el);
      if (el.localName !== "tab" && !split) {
        continue; // folders keep their tabs
      }
      const tabs = split ? [...el.querySelectorAll("tab")].filter(t => !t.closing) : [el];
      let si = -1;
      for (const tab of tabs) {
        si = sectionIndexFor(tabAddress(tab), sections, spaceId);
        if (si >= 0) {
          break;
        }
      }
      if (si >= 0 && tabs.length) {
        grouped.push({ el, tabs, si, split });
      } else {
        split ? ungroupSplit(el) : ungroup(el);
      }
    }
    // Sections with fewer tabs than their minimum don't form: their tabs stay
    // where they are.
    const counts = new Map();
    for (const { si, tabs } of grouped) {
      counts.set(si, (counts.get(si) ?? 0) + tabs.length);
    }
    grouped = grouped.filter(({ el, si, split }) => {
      if (counts.get(si) >= (sections[si].minTabs ?? opts.minTabs)) {
        return true;
      }
      split ? ungroupSplit(el) : ungroup(el);
      return false;
    });
    // Sections on top come first, in section order. Floating ones follow in
    // the order they come in the list, each where its anchor is (its first
    // tab last time): a new tab opened above a section joins it at the end
    // instead of pulling the whole section up. Sorting is stable, so tabs
    // keep their order within a section.
    const firstAt = new Map();
    const anchorAt = new Map();
    grouped.forEach((g, i) => {
      firstAt.has(g.si) || firstAt.set(g.si, i);
      if (floats(g.si) && g.tabs.includes(anchors.get(anchorKey(g.si)))) {
        anchorAt.set(g.si, i);
      }
    });
    const sortKey = (g, i) => {
      if (!floats(g.si)) {
        return [0, g.si, 0];
      }
      const at = anchorAt.get(g.si) ?? firstAt.get(g.si);
      return [1, at, i < at ? 1 : 0];
    };
    const byKey = (a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.k[2] - b.k[2];
    grouped = grouped
      .map((g, i) => ({ g, k: sortKey(g, i) }))
      .sort(byKey)
      .map(({ g }) => g);
    const anchored = new Set();
    for (const g of grouped) {
      if (floats(g.si) && !anchored.has(g.si)) {
        anchored.add(g.si);
        anchors.set(anchorKey(g.si), g.tabs[0]);
      }
    }
    // Each section's color, and text colors that read on its backgrounds.
    const sidebarStyle = getComputedStyle(container);
    const text = parseColor(sidebarStyle.color);
    if (opts.background === "group") {
      container.style.setProperty("--zsg-card-base", sidebarStyle.color);
    }
    const looks = new Map();
    const lookFor = si => {
      if (!looks.has(si)) {
        const color = colorFor(sections[si], opts);
        looks.set(si, { color, ink: sectionInk(color, text, opts, sidebarStyle, selectedFill) });
      }
      return looks.get(si);
    };
    grouped.forEach(({ el, tabs, si, split }, i) => {
      const label = displayName(sections[si]);
      const collapsed = opts.collapsed.has(label);
      const look = lookFor(si);
      // A folded section hides a split view as a whole (CSS), not tab by tab.
      if (split) {
        el.setAttribute("zsg-split", label);
        el.toggleAttribute("zsg-collapsed", collapsed);
        setColor(el, look.color, look.ink);
      }
      tabs.forEach((tab, j) => {
        tab.setAttribute("zsg-group", label);
        tab.toggleAttribute("zsg-collapsed", collapsed && !split);
        tab.toggleAttribute("zsg-first", j === 0 && grouped[i - 1]?.si !== si);
        tab.toggleAttribute("zsg-last", j === tabs.length - 1 && grouped[i + 1]?.si !== si);
        setColor(tab, look.color, look.ink);
        setInk(tab, "zsg-fg", "--zsg-fg", look.ink?.tabs);
      });
    });

    // 1. Move the sections on top to the top, in section order, and gather
    // each floating section's tabs after its first one. A split view moves
    // as one: Zen moves the whole box when asked to move one of its tabs.
    let prev = null;
    let lastTop = null;
    for (const g of grouped) {
      const { el, tabs, si } = g;
      try {
        if (floats(si)) {
          if (prev?.si === si && nextContent(prev.el) !== el) {
            gBrowser.moveTabAfter(tabs[0], prev.tabs.at(-1));
          }
        } else if (!lastTop) {
          const first = [...container.children].find(isContent);
          if (first && first !== el) {
            gBrowser.moveTabBefore(tabs[0], isSplit(first) ? first.querySelector("tab") : first);
          }
        } else if (nextContent(lastTop.el) !== el) {
          gBrowser.moveTabAfter(tabs[0], lastTop.tabs.at(-1));
        }
      } catch (ex) {
        console.error("[Zen Tab Groups] move failed", ex);
      }
      prev = g;
      if (!floats(si)) {
        lastTop = g;
      }
    }

    // 2. A header above each section (also empty ones, if enabled).
    const existing = new Map();
    for (const el of container.children) {
      if (el.classList.contains("zsg-header")) {
        existing.set(el.getAttribute("data-label"), el);
      }
    }
    const keep = new Set();
    let last = null; // last element of the sections on top so far
    const emptyHeaders = []; // all in place: these go at the very top
    const ends = []; // each floating section's last element
    sections.forEach((section, si) => {
      const members = grouped.filter(g => g.si === si);
      const tabs = members.flatMap(g => g.tabs);
      if ((!tabs.length && !opts.keepEmpty) || !inSpace(section, spaceId)) {
        return;
      }
      const label = displayName(section);
      if (keep.has(existing.get(label))) {
        return; // two sections with the same name: the first one wins
      }
      const header = existing.get(label) ?? makeHeader(label);
      updateHeader(header, section, tabs, opts, lookFor(si));
      header.toggleAttribute("zsg-float", !!tabs.length && floats(si));
      if (opts.background === "group") {
        // Use the same selected-tab exception as the collapse rules.
        const lastVisible = members.findLast(({ el, tabs }) =>
          !el.hasAttribute("hidden") && !el.hasAttribute("glance-closing") &&
          (el.localName !== "tab" || !el.hasAttribute("zen-glance-tab")) &&
          (!opts.collapsed.has(label) || tabs.some(tab => tab.hasAttribute("selected") || tab.hasAttribute("multiselected")))
        );
        header.toggleAttribute("zsg-card-members", !!lastVisible);
        for (const member of members) {
          member.el.toggleAttribute("zsg-card-last", member === lastVisible);
        }
      }

      if (tabs.length) {
        if (header.nextElementSibling !== members[0].el) {
          container.insertBefore(header, members[0].el);
        }
        if (floats(si)) {
          ends.push({ label, el: members.at(-1).el });
        } else {
          last = members.at(-1).el;
        }
      } else if (opts.position === "in-place") {
        emptyHeaders.push(header);
      } else if (last) {
        if (last.nextElementSibling !== header) {
          last.after(header);
        }
        last = header;
      } else {
        // Nothing placed yet: go first. (The new-tab button row is always
        // the container's last child, so never insert after it.)
        const anchor =
          [...container.children].find(isContent) ??
          container.querySelector(":scope > #tabbrowser-arrowscrollbox-periphery");
        if (anchor && header.nextElementSibling !== anchor) {
          container.insertBefore(header, anchor);
        }
        last = header;
      }
      keep.add(header);
    });

    // In place, headers of sections with no tabs open go at the very top.
    if (emptyHeaders.length) {
      let ref =
        [...container.children].find(el => isContent(el) || (keep.has(el) && !emptyHeaders.includes(el))) ??
        container.querySelector(":scope > #tabbrowser-arrowscrollbox-periphery");
      for (const header of emptyHeaders.reverse()) {
        if (header.nextElementSibling !== ref) {
          container.insertBefore(header, ref);
        }
        ref = header;
      }
    }

    // 3. A plain line between the sections on top and everything else, with
    // Zen's Clear on it if picked (then just the button if the line is off),
    // and a line (no button) closing each floating section that tabs follow.
    const groupedEls = new Set(grouped.map(g => g.el));
    if (opts.restDivider) {
      for (const { label, el } of ends) {
        const next = nextContent(el);
        if (!next || groupedEls.has(next) || opts.collapsed.has(label)) {
          continue; // the end of the list, the next section's header, or folded
        }
        const end = [...container.children].find(e => e.getAttribute("data-end") === label) ?? makeRestDivider();
        end.setAttribute("data-end", label);
        end.removeAttribute("zsg-clear");
        end.removeAttribute("zsg-no-line");
        if (end.nextElementSibling !== next) {
          container.insertBefore(end, next);
        }
        keep.add(end);
      }
    }
    const clearHere = opts.clearButton !== "top";
    let dividerClear = false;
    if (last && (opts.restDivider || clearHere)) {
      let ref = nextContent(last);
      // A floating section right below: the line goes above its header.
      if (ref && groupedEls.has(ref) && ref.previousElementSibling?.classList.contains("zsg-header")) {
        ref = ref.previousElementSibling;
      }
      if (ref) {
        let rest = [...container.children].find(el => el.classList.contains("zsg-rest") && !el.hasAttribute("data-end"));
        rest ??= makeRestDivider();
        if (rest.nextElementSibling !== ref) {
          container.insertBefore(rest, ref);
        }
        rest.toggleAttribute("zsg-no-line", !opts.restDivider);
        rest.toggleAttribute("zsg-clear", clearHere);
        dividerClear = clearHere;
        keep.add(rest);
      }
    }
    container.closest("zen-workspace")?.toggleAttribute("zsg-clear-moved", dividerClear && opts.clearButton === "divider");

    for (const el of [...container.children]) {
      if (isOurs(el) && !keep.has(el)) {
        el.remove();
      }
    }
    return grouped.flatMap(({ tabs }) => tabs);
  }

  // Options that style tabs and headers through attributes on the window.
  function applyLook(opts) {
    const root = document.documentElement;
    root.setAttribute("zsg-tab-count", opts.tabCount);
    root.setAttribute("zsg-background", opts.background);
    const [hPct, tPct] = strengthPcts(opts.strength);
    root.style.setProperty("--zsg-hpct", hPct + "%");
    root.style.setProperty("--zsg-tpct", tPct + "%");
    root.toggleAttribute("zsg-no-header-line", !opts.headerLine);
    root.toggleAttribute("zsg-indent", opts.indent);
    root.toggleAttribute("zsg-group-line", opts.groupLine);
    root.toggleAttribute("zsg-top-clear", modEnabled && Services.prefs.getBoolPref(PREF_ZEN_CLEAR, true));
  }

  const choice = (pref, fallback, values) => {
    const value = Services.prefs.getStringPref(pref, fallback);
    return values.includes(value) ? value : fallback;
  };

  // Lay out before the next paint, so new tabs never flash in the wrong spot.
  let frame = null;
  let retry = null;
  function schedule() {
    if (frame === null) {
      frame = requestAnimationFrame(run);
    }
  }

  function run() {
    frame = null;
    // Don't fight the user mid-drag (a tab, or one of our sections).
    if (gBrowser.tabContainer.hasAttribute("movingtab") || drag) {
      clearTimeout(retry);
      retry = setTimeout(schedule, 300);
      return;
    }
    try {
      // Switched off in Settings: an empty list strips everything back out.
      const sections = modEnabled ? getSections() : [];
      const opts = {
        collapsed: getCollapsed(),
        keepEmpty: Services.prefs.getBoolPref(PREF_KEEP_EMPTY, false),
        restDivider: Services.prefs.getBoolPref(PREF_REST_DIVIDER, true),
        colored: Services.prefs.getBoolPref(PREF_COLORED, true),
        chevron: choice(PREF_CHEVRON, "right", ["right", "left", "hidden"]),
        tabCount: choice(PREF_TAB_COUNT, "folded", ["folded", "always", "never"]),
        headerLine: Services.prefs.getBoolPref(PREF_HEADER_LINE, true),
        button: choice(PREF_HEADER_BUTTON, "clear", ["clear", "unload", "none"]),
        indent: Services.prefs.getBoolPref(PREF_INDENT, false),
        groupLine: Services.prefs.getBoolPref(PREF_GROUP_LINE, false),
        background: choice(PREF_BACKGROUND, "none", ["none", "header", "tabs", "both", "group"]),
        strength: Services.prefs.getStringPref(PREF_BG_STRENGTH, "10"),
        colorMode: choice(PREF_COLOR_MODE, "section", ["section", "single"]),
        singleColor: /^#[0-9a-f]{6}$/i.test(Services.prefs.getStringPref(PREF_SINGLE_COLOR, ""))
          ? Services.prefs.getStringPref(PREF_SINGLE_COLOR)
          : "#4da3ff",
        readable: Services.prefs.getBoolPref(PREF_READABLE, true),
        clearButton: choice(PREF_CLEAR_BUTTON, "top", ["top", "divider", "both"]),
        minTabs: Number(choice(PREF_MIN_TABS, "1", Array.from({ length: MAX_MIN_TABS }, (_, i) => String(i + 1)))),
        autoGroup: modEnabled ? Number(choice(PREF_AUTO_GROUP, "0", AUTO_GROUP_CHOICES)) : 0,
        position: choice(PREF_POSITION, "top", ["top", "mixed", "in-place"]),
      };
      applyLook(opts);
      const selectedBackground = opts.groupLine && opts.colored && gBrowser.selectedTab?.querySelector(".tab-background");
      const selectedFill = selectedBackground ? getComputedStyle(selectedBackground).backgroundColor : "";
      knownSpaces = new Set(getSpaces().map(s => s.id));
      const grouped = new Set();
      for (const container of document.querySelectorAll(".zen-workspace-normal-tabs-section")) {
        layoutSection(container, sections, opts, selectedFill).forEach(tab => grouped.add(tab));
      }
      // Tabs that left a space's list (pinned or put in a folder) keep
      // nothing of their section, so a folded one isn't hidden.
      for (const tab of gBrowser.tabs) {
        if (!grouped.has(tab) && tab.hasAttribute("zsg-group")) {
          ungroup(tab);
        }
      }
      for (const el of document.querySelectorAll("[zsg-split]")) {
        if (![...el.querySelectorAll("tab")].some(tab => grouped.has(tab))) {
          ungroupSplit(el);
        }
      }
      updateCompactSplits();
    } catch (ex) {
      console.error("[Zen Tab Groups]", ex);
    }
  }

  /* ---------- moving sections by dragging their header ---------- */

  const EASE = "cubic-bezier(0.2, 0, 0, 1)";
  const SLIDE_MS = 160;
  const SETTLE_MS = 200;

  let drag = null; // the drag going on, if any
  let pressed = null; // a header pressed but not dragged far enough yet
  let swallowClick = false; // the click that ends a drag doesn't fold it

  // Lay out right away (in this frame), for changes the user made.
  function layoutNow() {
    if (frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
    }
    run();
  }

  // The things in a space's tab list a section can be dragged past, top to
  // bottom: each section (header, tabs and end line) and each other tab,
  // split view or folder. Only ones of the same `kind` trade places: saved
  // sections on top ("top"), automatic ones on top ("auto"), or floating
  // sections and the tabs around them ("float").
  function dragUnits(container) {
    const units = [];
    const kids = [...container.children];
    for (let i = 0; i < kids.length; i++) {
      const el = kids[i];
      if (el.classList.contains("zsg-header")) {
        const label = el.getAttribute("data-label");
        const kind = el.hasAttribute("zsg-float") ? "float" : el.hasAttribute("zsg-auto") ? "auto" : "top";
        const unit = { header: el, els: [el], content: [], kind };
        while (i + 1 < kids.length) {
          const next = kids[i + 1];
          if ((next.localName === "tab" && next.getAttribute("zsg-group") === label) || next.getAttribute("zsg-split") === label) {
            unit.els.push(next);
            unit.content.push(next);
          } else if (next.getAttribute("data-end") === label) {
            unit.els.push(next);
          } else {
            break;
          }
          i++;
        }
        units.push(unit);
      } else if (isContent(el) && !el.hasAttribute("zsg-group") && !el.hasAttribute("zsg-split")) {
        units.push({ header: null, els: [el], content: [el], kind: "float" });
      }
    }
    return units;
  }

  // Where a unit is on screen (its visible parts), or null if hidden.
  function unitBox(unit) {
    const rects = unit.els.map(el => el.getBoundingClientRect()).filter(r => r.height > 0);
    return rects.length ? { top: rects[0].top, bottom: rects.at(-1).bottom } : null;
  }

  const scrollerOf = container => container.closest("arrowscrollbox")?.scrollbox ?? null;

  function startDrag(header, startY) {
    const container = header.parentElement;
    const all = dragUnits(container);
    const unit = all.find(u => u.header === header);
    if (!unit || header.hasAttribute("zsg-empty") && unit.kind === "float") {
      return false;
    }
    const items = all.filter(u => u.kind === unit.kind);
    for (const u of items) {
      u.box = unitBox(u);
    }
    const shown = items.filter(u => u.box);
    const index = shown.indexOf(unit);
    if (index < 0 || shown.length < 2) {
      return false;
    }
    // Each one's slot: from its top to the next one's top, so gaps stay.
    const gap = Math.max(0, shown[1].box.top - shown[0].box.bottom);
    shown.forEach((u, i) => {
      u.size = i + 1 < shown.length ? shown[i + 1].box.top - u.box.top : u.box.bottom - u.box.top + gap;
    });
    const scroller = scrollerOf(container);
    drag = {
      container,
      unit,
      items: shown,
      index,
      target: index,
      startY,
      y: startY,
      startScroll: scroller?.scrollTop ?? 0,
      scroller,
      minDy: shown[0].box.top - unit.box.top,
      maxDy: shown.at(-1).box.top + shown.at(-1).size - (unit.box.top + unit.size),
      raf: null,
    };
    for (const u of shown) {
      for (const el of u.els) {
        el.style.transition = u === unit ? "none" : `transform ${SLIDE_MS}ms ${EASE}`;
      }
    }
    for (const el of unit.els) {
      el.setAttribute("zsg-dragged", "");
    }
    document.documentElement.setAttribute("zsg-dragging", "");
    autoScroll();
    return true;
  }

  function updateDrag() {
    const d = drag;
    const scrolled = (d.scroller?.scrollTop ?? 0) - d.startScroll;
    const dy = Math.min(Math.max(d.y - d.startY + scrolled, d.minDy), d.maxDy);
    // Something trades places once the dragged section's leading edge passes
    // its middle (its top edge going up, its bottom edge going down).
    const top = d.unit.box.top + dy;
    const bottom = top + d.unit.size;
    let target = d.index;
    d.items.forEach((u, i) => {
      let shift = 0;
      if (i < d.index && top < u.box.top + u.size / 2) {
        shift = d.unit.size;
        target = Math.min(target, i);
      } else if (i > d.index && bottom > u.box.top + u.size / 2) {
        shift = -d.unit.size;
        target = Math.max(target, i);
      }
      if (u !== d.unit) {
        for (const el of u.els) {
          el.style.transform = shift ? `translateY(${shift}px)` : "";
        }
      }
    });
    for (const el of d.unit.els) {
      el.style.transform = `translateY(${dy}px)`;
    }
    d.target = target;
  }

  // Scrolls the tab list while the pointer is near its top or bottom edge.
  function autoScroll() {
    const d = drag;
    if (!d) {
      return;
    }
    if (d.scroller) {
      const box = d.scroller.getBoundingClientRect();
      const edge = 36;
      const speed =
        d.y < box.top + edge ? -Math.ceil((box.top + edge - d.y) / 4) : d.y > box.bottom - edge ? Math.ceil((d.y - box.bottom + edge) / 4) : 0;
      if (speed) {
        const before = d.scroller.scrollTop;
        d.scroller.scrollTop += speed;
        if (d.scroller.scrollTop !== before) {
          updateDrag();
        }
      }
    }
    d.raf = requestAnimationFrame(autoScroll);
  }

  // Where each of a space's elements is on screen now.
  function snapshot(container) {
    const tops = new Map();
    for (const el of container.children) {
      const r = el.getBoundingClientRect();
      if (r.height > 0) {
        tops.set(el, r.top);
      }
    }
    return tops;
  }

  // Slides everything from where it was (`before`) to where it is now, so a
  // change never jumps. New ones (an end line, unfolded tabs) fade in.
  function settle(container, before) {
    const moved = [];
    for (const el of container.children) {
      const r = el.getBoundingClientRect();
      if (!r.height) {
        continue;
      }
      el.style.transition = "none";
      if (before.has(el)) {
        const delta = before.get(el) - r.top;
        if (Math.abs(delta) < 0.5) {
          el.style.transition = "";
          continue;
        }
        el.style.transform = `translateY(${delta}px)`;
      } else {
        el.style.opacity = "0"; // new, or shown again (unfolded)
      }
      moved.push(el);
    }
    if (!moved.length) {
      return;
    }
    container.getBoundingClientRect(); // apply the start positions first
    for (const el of moved) {
      el.style.transition = `transform ${SETTLE_MS}ms ${EASE}, opacity ${SETTLE_MS}ms ${EASE}`;
      el.style.transform = "";
      el.style.opacity = "";
    }
    setTimeout(() => {
      for (const el of moved) {
        if (!drag?.unit.els.includes(el)) {
          el.style.transition = "";
        }
      }
    }, SETTLE_MS + 50);
  }

  // Runs a change to the sections (a pref or tab moves), lays out at once,
  // and slides everything in that space into its new place.
  function animated(container, change) {
    if (!container?.isConnected) {
      change();
      return;
    }
    const before = snapshot(container);
    change();
    layoutNow();
    settle(container, before);
  }

  const firstTab = el => (isSplit(el) ? el.querySelector("tab") : el);
  const lastTab = el => (isSplit(el) ? [...el.querySelectorAll("tab")].at(-1) : el);

  // Puts the dragged section where it was dropped.
  function applyDrop(d) {
    const order = [...d.items];
    order.splice(d.target, 0, ...order.splice(d.index, 1));
    if (d.unit.kind === "top") {
      // Saved sections: the new order goes into the list of sections. Ones
      // not shown here (other spaces, no tabs) keep their places.
      const sections = getSections();
      const picks = order
        .map(u => sections.findIndex(s => displayName(s) === u.header.getAttribute("data-label")))
        .filter(i => i >= 0);
      const slots = [...picks].sort((a, b) => a - b);
      const result = [...sections];
      slots.forEach((slot, k) => (result[slot] = sections[picks[k]]));
      setSections(result);
      return;
    }
    // The others: their tabs move next to the ones they were dropped by.
    const before = order[d.target - 1];
    const after = order[d.target + 1];
    if (before) {
      let anchor = before.content.at(-1);
      for (const el of d.unit.content) {
        gBrowser.moveTabAfter(firstTab(el), isSplit(anchor) ? lastTab(anchor) : anchor);
        anchor = el;
      }
    } else if (after) {
      const target = after.content[0];
      for (const el of d.unit.content) {
        gBrowser.moveTabBefore(firstTab(el), isSplit(target) ? firstTab(target) : target);
      }
    }
  }

  function endDrag(commit) {
    const d = drag;
    if (!d) {
      return;
    }
    cancelAnimationFrame(d.raf);
    const els = d.items.flatMap(u => u.els);
    const cleanUp = () => {
      for (const el of els) {
        el.removeAttribute("zsg-dragged");
      }
      document.documentElement.removeAttribute("zsg-dragging");
    };
    if (!commit || d.target === d.index) {
      // Glide back.
      for (const el of els) {
        el.style.transition = `transform ${SETTLE_MS}ms ${EASE}`;
        el.style.transform = "";
      }
      drag = null;
      cleanUp();
      setTimeout(() => els.forEach(el => el.isConnected && !drag && (el.style.transition = "")), SETTLE_MS + 50);
      schedule();
      return;
    }
    const before = snapshot(d.container);
    for (const el of els) {
      el.style.transition = "none";
      el.style.transform = "";
    }
    drag = null;
    cleanUp();
    try {
      applyDrop(d);
    } catch (ex) {
      console.error("[Zen Tab Groups] drop failed", ex);
    }
    layoutNow();
    settle(d.container, before);
  }

  function onDragMove(e) {
    if (pressed && !drag) {
      if (Math.abs(e.clientY - pressed.y) < 5) {
        return;
      }
      const header = pressed.header;
      const y = pressed.y;
      pressed = null;
      if (!startDrag(header, y)) {
        stopListening();
        return;
      }
    }
    if (drag) {
      drag.y = e.clientY;
      updateDrag();
    }
  }

  function onDragUp() {
    stopListening();
    pressed = null;
    if (drag) {
      swallowClick = true;
      setTimeout(() => (swallowClick = false), 0);
      endDrag(true);
    }
  }

  function onDragKey(e) {
    if (e.key === "Escape" && drag) {
      e.preventDefault();
      e.stopPropagation();
      stopListening();
      endDrag(false);
    }
  }

  function onDragCancel() {
    stopListening();
    pressed = null;
    endDrag(false);
  }

  function stopListening() {
    window.removeEventListener("mousemove", onDragMove, true);
    window.removeEventListener("mouseup", onDragUp, true);
    window.removeEventListener("keydown", onDragKey, true);
    window.removeEventListener("blur", onDragCancel);
  }

  function pressHeader(header, e) {
    if (e.button !== 0 || drag || e.target.classList.contains("zsg-clear") || gBrowser.tabContainer.hasAttribute("movingtab")) {
      return;
    }
    pressed = { header, y: e.clientY };
    window.addEventListener("mousemove", onDragMove, true);
    window.addEventListener("mouseup", onDragUp, true);
    window.addEventListener("keydown", onDragKey, true);
    window.addEventListener("blur", onDragCancel);
  }

  /* ---------- actions ---------- */

  function toggleCollapsed(label) {
    const set = getCollapsed();
    set.has(label) ? set.delete(label) : set.add(label);
    setCollapsed(set); // pref observer re-runs layout
  }

  function groupTabs(header) {
    const label = header.getAttribute("data-label");
    return [...header.parentElement.children]
      .flatMap(el => (isSplit(el) ? [...el.querySelectorAll("tab")] : [el]))
      .filter(el => el.localName === "tab" && el.getAttribute("zsg-group") === label);
  }

  // Like Zen's own Clear: the tab you're on stays open, unless it's the
  // only one left (so a second click closes it too).
  function clearTabs(tabs) {
    if (tabs.length > 1) {
      tabs = tabs.filter(tab => !tab.selected && !tab.multiselected);
    }
    if (tabs.length) {
      gBrowser.removeTabs(tabs);
    }
  }

  // The divider's Clear: the tabs below it, which aren't in a section
  // (folders and split views are left alone, like Zen's own Clear).
  function closeRest(rest) {
    clearTabs(
      [...rest.parentElement.children].filter(
        el => el.localName === "tab" && !el.hasAttribute("zsg-group") && !el.pinned
      )
    );
  }

  // The header's Clear keeps the tab you're on; the menu's "Close all tabs"
  // closes every one.
  function closeGroup(header, all = false) {
    const tabs = groupTabs(header);
    all ? gBrowser.removeTabs(tabs) : clearTabs(tabs);
  }

  // Like a folder's unload button: the tabs stay, their pages are unloaded
  // (Zen picks another tab first if the selected one is among them).
  function unloadGroup(header) {
    const tabs = groupTabs(header).filter(isLoaded);
    if (tabs.length) {
      gBrowser.explicitUnloadTabs(tabs);
    }
  }

  function openSettings() {
    const existing = gBrowser.tabs.find(t => t.linkedBrowser?.currentURI?.spec === SETTINGS_URL);
    gBrowser.selectedTab = existing ?? gBrowser.addTrustedTab(SETTINGS_URL);
  }

  function promptText(title, message, initial) {
    const value = { value: initial };
    return Services.prompt.prompt(window, title, message, value, null, {}) ? value.value.trim() : null;
  }

  // The site to group for a tab: the main site (en.wikipedia.org ->
  // wikipedia.org), except for real sub-sites like music.youtube.com.
  function siteForHost(host) {
    const site = normalizeSite(host);
    let base = site;
    try {
      base = Services.eTLD.getBaseDomainFromHost(site);
    } catch {
      return site;
    }
    const sub = site.slice(0, -base.length - 1);
    return !sub || /^(www\d*|m|mobile|amp|[a-z]{2}(-[a-z]{2})?)$/.test(sub) ? base : site;
  }

  function addSiteAsSection(host) {
    const site = siteForHost(host);
    const name = promptText("New section", `Name for the section with tabs from ${site}:`, defaultName(site));
    if (name === null) {
      return;
    }
    const sections = getSections();
    sections.push({ kind: "site", name, sites: [site], color: null });
    setSections(sections);
  }

  function addSiteToCollection(host, index) {
    const sections = getSections();
    sections[index].sites.push(siteForHost(host));
    setSections(sections);
  }

  function removeSite(address) {
    const sections = getSections();
    const si = sectionIndexFor(address, sections);
    if (si < 0) {
      return;
    }
    const section = sections[si];
    // The most specific of its sites that the tab is on (the one that matched).
    const site = section.sites
      .filter(d => siteMatches(address, d))
      .reduce((a, b) => (b.length > a.length ? b : a));
    section.sites = section.sites.filter(d => d !== site);
    if (!section.sites.length && section.kind === "site") {
      sections.splice(si, 1);
    }
    setSections(sections);
  }

  /* ---------- menus ---------- */

  function menuItem(label, oncommand) {
    const item = document.createXULElement("menuitem");
    item.setAttribute("label", label);
    item.addEventListener("command", oncommand);
    return item;
  }

  function setupMenus() {
    // Tab context menu: put the tab's website in a section, or take it out.
    let contextAddress = null;
    const tabMenu = document.getElementById("tabContextMenu");
    const sep = document.createXULElement("menuseparator");
    // Labels name the tab's site once the menu opens; these are for anything
    // that lists the items before that (like Zen Context Menu's settings).
    const ownItem = menuItem("Give this site its own section", () => contextAddress && addSiteAsSection(siteHost(contextAddress)));
    const collectionMenu = document.createXULElement("menu");
    collectionMenu.setAttribute("label", "Add this site to a collection");
    const collectionPopup = document.createXULElement("menupopup");
    collectionMenu.append(collectionPopup);
    const removeItem = menuItem("Remove this site from its section", () => contextAddress && removeSite(contextAddress));
    const settingsItem = menuItem("Tab Groups settings…", openSettings);
    const all = [sep, ownItem, collectionMenu, removeItem, settingsItem];
    // Ids let other mods (Zen Context Menu) recognize the items, whose labels
    // change with the tab's site.
    sep.id = "context_zsg-separator";
    ownItem.id = "context_zsg-own-section";
    collectionMenu.id = "context_zsg-add-to-collection";
    removeItem.id = "context_zsg-remove-site";
    settingsItem.id = "context_zsg-settings";
    tabMenu.append(...all);

    tabMenu.addEventListener("popupshowing", e => {
      if (e.target !== tabMenu) {
        return;
      }
      const tab = TabContextMenu.contextTab;
      // Switched off in the options: none of the items, settings included
      // (the header menu and Sine's gear button still open it).
      const showItems = Services.prefs.getBoolPref(PREF_TAB_MENU, true);
      const address = tab && !tab.pinned && modEnabled && showItems ? tabAddress(tab) : null;
      contextAddress = address;
      all.forEach(el => (el.hidden = !address));
      if (!address) {
        return;
      }
      const host = siteHost(address);
      const site = siteForHost(host);
      const sections = getSections();
      const si = sectionIndexFor(address, sections);
      ownItem.hidden = collectionMenu.hidden = si >= 0;
      removeItem.hidden = si < 0;
      if (si >= 0) {
        removeItem.setAttribute("label", `Remove from “${displayName(sections[si])}”`);
        return;
      }
      ownItem.setAttribute("label", `Give ${site} its own section`);
      collectionMenu.setAttribute("label", `Add ${site} to a collection`);
      collectionPopup.replaceChildren(
        ...sections
          .map((s, i) => [s, i])
          .filter(([s]) => s.kind === "collection")
          .map(([s, i]) => menuItem(displayName(s), () => addSiteToCollection(host, i)))
      );
      collectionMenu.hidden = !collectionPopup.children.length;
    });

    // Header context menu: reorder / rename / remove.
    const popup = document.createXULElement("menupopup");
    popup.id = "zsg-header-menu";
    const triggerHeader = () => popup.triggerNode?.closest(".zsg-header");
    const closeAllItem = menuItem("Close all tabs in this section", () => {
      const header = triggerHeader();
      if (header) {
        closeGroup(header, true);
      }
    });
    const unloadAllItem = menuItem("Unload all tabs in this section", () => {
      const header = triggerHeader();
      if (header) {
        unloadGroup(header);
      }
    });
    const edit = fn => () => {
      const header = triggerHeader();
      const label = header?.getAttribute("data-label");
      const sections = getSections();
      const i = sections.findIndex(s => displayName(s) === label);
      if (i >= 0 && fn(sections, i) !== false) {
        animated(header.parentElement, () => setSections(sections));
      }
    };
    // The space whose list the header is in.
    const headerSpace = () => triggerHeader()?.parentElement?.getAttribute("zen-workspace-id") ?? null;
    const spacesSep = document.createXULElement("menuseparator");
    const onlyHereItem = menuItem(
      "Only in this space",
      edit((s, i) => {
        const space = headerSpace();
        if (!space) {
          return false;
        }
        s[i].spaces = [space];
      })
    );
    const everywhereItem = menuItem(
      "Show in all spaces",
      edit((s, i) => {
        s[i].spaces = [];
      })
    );
    // A section made automatically (Auto-group other sites) isn't saved, so
    // its menu offers to keep it instead of editing it.
    const keepItem = menuItem("Keep as a section", () => {
      const header = triggerHeader();
      const site = header?.getAttribute("data-site");
      if (site) {
        // Keeps its name, so a folded section stays folded.
        const label = header.getAttribute("data-label");
        const name = label === defaultName(site) ? "" : label;
        const sections = getSections();
        sections.push({ kind: "site", name, sites: [site], color: null, spaces: [], minTabs: null });
        animated(header.parentElement, () => setSections(sections));
      }
    });
    const editItems = [];
    const moveItems = [];
    popup.addEventListener("popupshowing", e => {
      if (e.target !== popup) {
        return;
      }
      const header = triggerHeader();
      const auto = !!header?.hasAttribute("zsg-auto");
      closeAllItem.disabled = !!header?.hasAttribute("zsg-empty");
      unloadAllItem.disabled = !!header?.hasAttribute("zsg-none-loaded");
      const section = getSections().find(s => displayName(s) === header?.getAttribute("data-label"));
      const space = headerSpace();
      // With one space (or spaces off) there's nothing to choose.
      const several = getSpaces().length > 1;
      onlyHereItem.hidden = auto || !several || !space || (section?.spaces.length === 1 && section.spaces[0] === space);
      everywhereItem.hidden = auto || !section?.spaces.length;
      spacesSep.hidden = onlyHereItem.hidden && everywhereItem.hidden;
      editItems.forEach(item => (item.hidden = auto));
      keepItem.hidden = !auto;
      // A section that stays where its tabs are moves by dragging only.
      moveItems.forEach(item => (item.hidden ||= !!header?.hasAttribute("zsg-float")));
    });
    moveItems.push(
      menuItem("Move section up", edit((s, i) => i > 0 && ([s[i - 1], s[i]] = [s[i], s[i - 1]]))),
      menuItem("Move section down", edit((s, i) => i < s.length - 1 && ([s[i + 1], s[i]] = [s[i], s[i + 1]])))
    );
    editItems.push(
      ...moveItems,
      menuItem(
        "Rename…",
        edit((s, i) => {
          const old = displayName(s[i]);
          const name = promptText("Rename section", "New name:", old);
          if (!name) {
            return false;
          }
          s[i].name = name;
          const set = getCollapsed();
          if (set.delete(old)) {
            set.add(name);
            setCollapsed(set);
          }
          return true;
        })
      ),
      menuItem("Remove section", edit((s, i) => s.splice(i, 1)))
    );
    popup.append(
      keepItem,
      ...editItems,
      spacesSep,
      onlyHereItem,
      everywhereItem,
      document.createXULElement("menuseparator"),
      unloadAllItem,
      closeAllItem,
      document.createXULElement("menuseparator"),
      menuItem("Tab Groups settings…", openSettings)
    );
    document.getElementById("mainPopupSet").append(popup);
  }

  // The settings button on this mod's card (Settings > Zen Mods, or Sine
  // Mods) opens the full settings page instead of the basic options box.
  function hookModCard(browser) {
    let win;
    try {
      win = browser.contentWindow;
    } catch {
      return;
    }
    if (!win || win.__zsgHooked || !/^about:(preferences|settings)/.test(String(win.location?.href))) {
      return;
    }
    win.__zsgHooked = true;
    win.addEventListener(
      "click",
      e => {
        const zenButton = e.target.closest?.(".zenThemeMarketplaceItemConfigureButton");
        const sineButton = e.target.closest?.(".sineItemConfigureButton");
        const ours =
          zenButton
            ?.closest(".zenThemeMarketplaceItem")
            ?.querySelector(".zenThemeMarketplaceItemUninstallButton")
            ?.getAttribute("zen-mod-id") === MOD_ID ||
          sineButton?.closest(".sineItem")?.getAttribute("mod-id") === SINE_MOD_ID;
        if (ours) {
          e.preventDefault();
          e.stopImmediatePropagation();
          openSettings();
        }
      },
      true
    );
  }

  /* ---------- wiring ---------- */

  function init() {
    migrateOldPrefs();
    windowUtils.loadSheetUsingURIString(
      "data:text/css;charset=utf-8," + encodeURIComponent(CSS),
      windowUtils.AUTHOR_SHEET
    );
    // Zenppuccin sets its accent and split padding in a user stylesheet with !important.
    windowUtils.loadSheetUsingURIString(
      "data:text/css;charset=utf-8," + encodeURIComponent(`
        :root[zsg-group-line]:not([zen-sidebar-expanded="true"])
          tab[zsg-group]:not([zen-glance-tab])[visuallyselected] > .tab-stack > .tab-background {
          background-image: none !important;
        }
        :root:not([zen-sidebar-expanded="true"]) #tabbrowser-tabs[orient="vertical"]:not([expanded])
          .zen-workspace-normal-tabs-section tab-group[split-view-group]:not([zen-essential])
          > .tab-group-container > tab:not([pinned], [zen-glance-tab]) > .tab-stack > .tab-content {
          padding-inline: 0 !important;
        }
        :root:not([zen-sidebar-expanded="true"]) #tabbrowser-tabs[orient="vertical"]:not([expanded])
           [zsg-compact-split] tab:not([multiselected]) > .tab-stack > .tab-background {
          background-color: transparent !important;
        }
        :root:not([zen-sidebar-expanded="true"], [zsg-group-line]) #tabbrowser-tabs[orient="vertical"]:not([expanded])
           [zsg-compact-split][zsg-split] tab:is([selected], [visuallyselected]):not([multiselected])
          > .tab-stack > .tab-background {
          background-color: var(--tab-background-color-selected) !important;
        }
        :root:not([zen-sidebar-expanded="true"]) #tabbrowser-tabs[orient="vertical"]:not([expanded])
           [zsg-compact-split]:not([zsg-split]) tab[visuallyselected] > .tab-stack > .tab-background {
          background-image: none !important;
        }
      `),
      windowUtils.USER_SHEET
    );
    setupMenus();

    // Used by the settings page.
    window.ZenSiteGroups = {
      getSections, setSections, defaultSections, normalizeSite, defaultName, displayName, iconColor, getSpaces,
      validateGroupIcon, normalizeGroupIcon, decodeStoredGroupIcon,
    };
    window.dispatchEvent(new Event("ZenSiteGroupsReady"));
    for (const pref of OLD_ICON_COLOR_PREFS) {
      if (Services.prefs.prefHasUserValue(pref)) {
        Services.prefs.clearUserPref(pref);
      }
    }

    const tabContainer = gBrowser.tabContainer;
    tabContainer.addEventListener("TabClose", event => {
      const pane = event.target;
      const split = pane.closest?.('#tabbrowser-tabs[orient="vertical"]:not([expanded]) tab-group[zsg-compact-split]');
      if (!split || document.documentElement.getAttribute("zen-sidebar-expanded") === "true") {
        return;
      }
      const splitter = gZenViewSplitter;
      const data = splitter._data?.find(group => group.tabs.length > 2 && group.tabs.includes(pane));
      if (!data?.layoutTree || !splitter._tabToSplitNode || !splitter._removeNodeSplitters) {
        return;
      }
      // Zen handles TabClose on the window and needs a leaf even for an unrendered split.
      const previousRoot = data.layoutTree;
      const leaf = splitLeaves(previousRoot).find(node => node.tab === pane);
      if (leaf) {
        splitter._tabToSplitNode.set(pane, leaf);
      }
      queueMicrotask(() => cleanLegacySplitters(splitter, data, previousRoot));
    }, true);
    tabContainer.addEventListener("click", event => {
      if (event.button !== 0 || event.getModifierState("Accel") ||
          document.documentElement.getAttribute("zen-sidebar-expanded") === "true") {
        return;
      }
      const close = event.target.closest?.(".tab-close-button");
      const pane = close?.closest("tab");
      const split = pane?.closest('#tabbrowser-tabs[orient="vertical"]:not([expanded]) [zsg-compact-split]');
      if (pane?.multiselected && split && compactSplitPanes(split).includes(pane)) {
        // Zen's normal close button closes the entire multiselection.
        event.stopPropagation();
        gBrowser.removeTab(pane, { animate: true, triggeringEvent: event });
      }
    }, true);
    const { PrivateBrowsingUtils } = ChromeUtils.importESModule("resource://gre/modules/PrivateBrowsingUtils.sys.mjs");
    const privateWindow = PrivateBrowsingUtils.isWindowPrivate(window);
    let eligibleIconSites = new Map();
    let iconSetupGeneration = 0;
    let iconSetupTimer;
    async function acquireFavicons(sites, allowNetwork) {
      for (const site of sites) {
        await acquireSavedFavicon(site, allowNetwork).catch(ex => console.error("[Tab Groups] Favicon lookup failed", ex));
      }
    }
    function queueSavedIcons() {
      if (privateWindow) return;
      const generation = ++iconSetupGeneration;
      clearTimeout(iconSetupTimer);
      iconSetupTimer = setTimeout(async () => {
        const sites = modEnabled ? await savedFaviconConfigurations() : new Map();
        if (!sites || generation !== iconSetupGeneration) return;
        const added = newlyEligibleSites(eligibleIconSites, sites);
        eligibleIconSites = sites;
        void acquireFavicons(added, true);
      }, 500);
    }
    // TabBrowserDiscarded / TabBrowserInserted: a tab unloaded or loaded
    // again, for the Unload button.
    for (const type of ["TabOpen", "TabClose", "TabMove", "TabPinned", "TabUnpinned", "TabSelect", "TabMultiSelect", "TabShow", "TabHide", "TabGrouped", "TabUngrouped", "TabBrowserDiscarded", "TabBrowserInserted", "SplitViewTabChange", "SplitViewRemoved", "ZenSplitViewTabsSplit", "ZenTabRemovedFromSplit"]) {
      tabContainer.addEventListener(type, schedule);
    }
    window.addEventListener("ZenWorkspacesUIUpdate", schedule);
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", schedule);

    // New tabs get an outline until they're selected (tabs opened in front
    // are selected right away) or the time runs out.
    const unmarkNew = tab => {
      if (tab.hasAttribute("zsg-new")) {
        tab.removeAttribute("zsg-new");
        schedule(); // its folded header, if any
      }
    };
    tabContainer.addEventListener("TabOpen", e => {
      const time = choice(PREF_NEW_TAB, "15", NEW_TAB_CHOICES);
      if (!modEnabled || time === "0") {
        return;
      }
      const tab = e.target;
      tab.setAttribute("zsg-new", "");
      if (time !== "click") {
        setTimeout(() => unmarkNew(tab), time * 1000);
      }
    });
    tabContainer.addEventListener("TabSelect", e => unmarkNew(e.target));
    let iconRefresh;
    const changedIconHosts = new Set();
    tabContainer.addEventListener("TabAttrModified", e => {
      if (!e.detail?.changed?.includes("image")) {
        return;
      }
      if (unsureSites.size) {
        retryUnsureColors();
      }
      const spec = e.target.linkedBrowser?.currentURI?.spec;
      if (spec && /^https?:\/\//i.test(spec)) {
        changedIconHosts.add(new URL(spec).hostname);
      }
      clearTimeout(iconRefresh);
      iconRefresh = setTimeout(async () => {
        schedule();
        const hosts = new Set(changedIconHosts);
        changedIconHosts.clear();
        if (!privateWindow && modEnabled) {
          const sites = [...await savedFaviconSites()].filter(site =>
            hosts.has(site) || hosts.has(`www.${site}`));
          void acquireFavicons(sites, false);
        }
      }, ICON_RETRY_MS * 2);
    });

    const { STATE_START, STATE_STOP, STATE_IS_DOCUMENT } = Ci.nsIWebProgressListener;
    gBrowser.addTabsProgressListener({
      onStateChange(browser, webProgress, request, flags) {
        if (!webProgress?.isTopLevel || !(flags & STATE_IS_DOCUMENT)) {
          return;
        }
        if (flags & STATE_START) {
          let spec = null;
          try {
            spec = request.QueryInterface(Ci.nsIChannel).URI.spec;
          } catch {
            spec = request?.name ?? null;
          }
          if (spec && /^https?:/i.test(spec)) {
            pendingURL.set(browser, spec);
            schedule();
          }
        } else if (flags & STATE_STOP) {
          pendingURL.delete(browser);
          hookModCard(browser);
        }
      },
      onLocationChange(browser, webProgress) {
        if (webProgress?.isTopLevel) {
          pendingURL.delete(browser);
          schedule();
          hookModCard(browser);
        }
      },
    });

    // Any zen.sitegroups.* change (settings page, menus, collapsing, colors).
    const prefObserver = { observe: (_subject, _topic, pref) => {
      schedule();
      if (pref === PREF_SECTIONS) queueSavedIcons();
    } };
    // Zen flips this pref whenever a mod is switched on/off in Settings.
    const refresh = () => refreshModEnabled().then(() => {
      schedule();
      queueSavedIcons();
    });
    const modsObserver = { observe: refresh };
    const modPrefs = ["zen.mods.updated-value-observer", "zen.themes.disable-all"];
    Services.prefs.addObserver(PREF_BRANCH, prefObserver);
    Services.prefs.addObserver(PREF_ZEN_CLEAR, prefObserver);
    modPrefs.forEach(p => Services.prefs.addObserver(p, modsObserver));
    window.addEventListener("unload", () => {
      iconSetupGeneration++;
      clearTimeout(iconSetupTimer);
      clearTimeout(iconRefresh);
      Services.prefs.removeObserver(PREF_BRANCH, prefObserver);
      Services.prefs.removeObserver(PREF_ZEN_CLEAR, prefObserver);
      modPrefs.forEach(p => Services.prefs.removeObserver(p, modsObserver));
    });

    // Settings may already be open (e.g. restored from the last session).
    gBrowser.browsers.forEach(hookModCard);

    refresh();
  }

  function whenReady(fn) {
    // Some windows (e.g. with spaces disabled) may never report "initialized".
    const go = () =>
      Promise.race([
        window.gZenWorkspaces?.promiseInitialized ?? Promise.resolve(),
        new Promise(resolve => setTimeout(resolve, 5000)),
      ]).then(fn);
    if (gBrowserInit.delayedStartupFinished) {
      go();
      return;
    }
    const obs = subject => {
      if (subject === window) {
        Services.obs.removeObserver(obs, "browser-delayed-startup-finished");
        go();
      }
    };
    Services.obs.addObserver(obs, "browser-delayed-startup-finished");
  }

  whenReady(init);
})();
