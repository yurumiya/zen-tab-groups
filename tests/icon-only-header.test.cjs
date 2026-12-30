const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const test = require("node:test");
const { runInNewContext } = require("node:vm");

const script = readFileSync(resolve(__dirname, "../tab-groups.uc.js"), "utf8");
const customIcon = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jKuoAAAAASUVORK5CYII=";

function element(localName) {
  const attributes = new Map();
  const children = [];
  const node = {
    localName,
    dataset: {},
    classList: { contains: name => node.className === name },
    style: { removeProperty() {}, setProperty() {} },
    addEventListener(type, listener, { mozSystemGroup } = {}) {
      this[mozSystemGroup ? `system:${type}` : type] = listener;
    },
    append(...items) {
      children.push(...items);
      for (const child of items) child.parentElement = node;
    },
    get children() { return children; },
    get nextElementSibling() {
      return this.parentElement?.children[this.parentElement.children.indexOf(this) + 1];
    },
    insertBefore(child, sibling) {
      children.splice(children.indexOf(sibling), 0, child);
      child.parentElement = node;
    },
    closest(tag) { return this.parentElement?.localName === tag ? this.parentElement : null; },
    querySelector(selector) { return children.find(child => "." + child.className === selector); },
    querySelectorAll(selector) { return children.filter(child => child.localName === selector); },
    setAttribute(name, value) { attributes.set(name, String(value)); },
    getAttribute(name) { return attributes.get(name) ?? null; },
    hasAttribute(name) { return attributes.has(name); },
    removeAttribute(name) { attributes.delete(name); },
    toggleAttribute(name, enabled) { enabled ? attributes.set(name, "") : attributes.delete(name); },
  };
  return node;
}

function setup(getFaviconForPage = async () => null, now = Date.now, {
  prefs = new Map(), fetch, otherTabs = [], sidebarText = "rgb(0, 0, 0)",
} = {}) {
  class TestImage {
    set src(_value) {
      this.naturalWidth = this.naturalHeight = 16;
      queueMicrotask(() => this.onload());
    }
  }
  const removedTabs = [];
  const context = {
    AbortSignal,
    fetch,
    setTimeout: () => {},
    gBrowser: { tabs: [], removeTabs: tabs => removedTabs.push(...tabs) },
    Components: { stack: { filename: "file:///tab-groups.uc.js" } },
    Date: { now },
    ChromeUtils: {
      importESModule: url => url.includes("FaviconUtils")
        ? { getMozRemoteImageURL: raw => "moz-remote-image://?" + new URLSearchParams({ url: raw }) }
        : url.includes("PrivateBrowsingUtils") ? { PrivateBrowsingUtils: { isWindowPrivate: () => false } }
        : { PlacesUtils: { favicons: { getFaviconForPage } } },
    },
    URL,
    window: {
      devicePixelRatio: 1, atob, Image: TestImage, Blob,
      createImageBitmap: async blob => {
        const bytes = new Uint8Array(await blob.arrayBuffer());
        assert.equal(bytes.toBase64(), customIcon.split(",")[1]);
        return { close() {} };
      },
    },
    document: {
      createElement: tag => tag === "canvas"
        ? { getContext: () => ({ drawImage() {} }), toDataURL: () => customIcon }
        : element(tag),
      createXULElement: element,
    },
    getComputedStyle: () => ({ color: sidebarText, getPropertyValue: () => "" }),
    Services: {
      wm: { getEnumerator: () => [{ gBrowser: { tabs: otherTabs } }] },
      io: { newURI: spec => ({ spec, host: new URL(spec).hostname, pathQueryRef: new URL(spec).pathname }) },
      prefs: {
        getStringPref: (name, fallback) => prefs.get(name) ?? fallback,
        setStringPref: (name, value) => prefs.set(name, value),
      },
    },
  };
  const {
    makeHeader, updateHeader, layoutSection, getCollapsed, pendingURL, acquireSavedFavicon,
    savedFaviconSites, savedFaviconConfigurations, newlyEligibleSites,
  } = runInNewContext(script.replace(
    "whenReady(init);",
    `animated = (_container, change) => change(); return { makeHeader, updateHeader, layoutSection, getCollapsed, pendingURL,
      acquireSavedFavicon, savedFaviconSites, savedFaviconConfigurations, newlyEligibleSites };`,
  ), context);
  const header = makeHeader("Social");
  const section = { kind: "collection", name: "Social", sites: ["reddit.com", "facebook.com"] };
  return {
    header,
    getCollapsed,
    acquireSavedFavicon,
    savedFaviconSites,
    savedFaviconConfigurations,
    newlyEligibleSites,
    removedTabs,
    setCustomIcon(icon) { section.customIcon = icon; },
    layout(container, options = {}, selectedFill) {
      layoutSection(container, [section], { collapsed: new Set(["Social"]), minTabs: 1, clearButton: "top", ...options }, selectedFill);
    },
    update(count, folded, sites = section.sites, ...faviconTabs) {
      const tabs = Array.from({ length: count }, () => element("tab"));
      tabs[0]?.setAttribute("selected", "");
      faviconTabs.forEach((faviconTab, index) => {
        const tab = tabs[index];
        tab.linkedBrowser = { currentURI: {
          host: faviconTab.host,
          spec: `https://${faviconTab.host}${faviconTab.path ?? "/"}`,
          pathQueryRef: faviconTab.path ?? "/",
        } };
        if (faviconTab.icon) {
          tab.setAttribute("image", faviconTab.icon);
        }
        if (faviconTab.pending) {
          pendingURL.set(tab.linkedBrowser, faviconTab.pending);
        }
      });
      updateHeader(header, { ...section, sites }, tabs, { collapsed: new Set(folded ? ["Social"] : []) }, {});
    },
  };
}

test("the compact indicator chooses count, chevron, line, or nothing in priority order", () => {
  const { header, layout } = setup();
  const button = header.querySelector(".zsg-compact");
  const container = element("vbox");
  const tab = element("tab");
  tab.linkedBrowser = { currentURI: { host: "reddit.com", pathQueryRef: "/" } };
  container.append(header, tab);
  for (const [folded, tabCount, chevron, headerLine, indicator] of [
    [false, "always", "right", true, "count"],
    [false, "always", "hidden", false, "count"],
    [true, "folded", "right", true, "count"],
    [false, "folded", "right", true, "chevron"],
    [true, "never", "right", true, "chevron"],
    [false, "never", "hidden", true, "line"],
    [true, "never", "hidden", false, null],
  ]) {
    layout(container, { tabCount, chevron, headerLine, collapsed: new Set(folded ? ["Social"] : []) });
    assert.equal(button.getAttribute("data-indicator"), indicator);
  }
  container.children.pop();
  layout(container, { tabCount: "always", chevron: "right", headerLine: true, keepEmpty: true });
  assert.equal(button.getAttribute("data-indicator"), null);
});

test("divider placement keeps top Clear when no replacement exists and only clears ungrouped tabs", () => {
  const { layout, removedTabs } = setup();
  const workspace = element("zen-workspace");
  const container = element("vbox");
  const grouped = element("tab");
  grouped.linkedBrowser = { currentURI: { host: "reddit.com", pathQueryRef: "/" } };
  workspace.append(container);
  container.append(grouped);
  layout(container, { clearButton: "divider" });
  assert.equal(workspace.hasAttribute("zsg-clear-moved"), false);

  const outside = element("tab");
  const split = element("tab-split-view-wrapper");
  container.append(outside, split);
  layout(container, { clearButton: "divider", restDivider: false });
  const divider = container.querySelector(".zsg-rest");
  const button = divider.querySelector(".zsg-rest-compact-clear");
  assert.equal(workspace.hasAttribute("zsg-clear-moved"), true);
  assert.equal(button.localName, "button");
  assert.equal(button.getAttribute("aria-label"), "Clear ungrouped tabs");
  divider.click({ button: 0, target: button, stopPropagation() {} });
  assert.deepEqual(removedTabs, [outside]);

  layout(container, { clearButton: "both" });
  assert.equal(workspace.hasAttribute("zsg-clear-moved"), false);
});

test("a custom icon takes precedence even if an automatic lookup finishes later", async () => {
  let finish;
  const { header, update, setCustomIcon } = setup(() => new Promise(resolve => { finish = resolve; }));
  const icon = header.querySelector(".zsg-compact").querySelector(".zsg-compact-icon");
  update(1, false, ["youtube.com"]);
  setCustomIcon(customIcon);
  update(1, false, ["youtube.com"]);
  finish({ dataURI: { spec: "data:image/png;base64,automatic" } });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(icon.getAttribute("src"), customIcon);

  update(1, false, ["youtube.com", "example.org"]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(icon.getAttribute("src"), customIcon);
  setCustomIcon(null);
  update(1, false, ["youtube.com", "example.org"]);
  assert.equal(icon.getAttribute("src"), null);
});

test("the compact header identifies the section and updates the full count as tabs change", () => {
  const { header, update } = setup();
  const button = header.querySelector(".zsg-compact");
  assert.ok(button, "missing compact section button");
  update(3, false);
  assert.equal(button.getAttribute("aria-label"), "Social · 3 tabs");
  assert.equal(button.getAttribute("aria-expanded"), "true");
  assert.equal(button.getAttribute("data-count"), "3");
  update(12, true);
  assert.equal(button.getAttribute("data-count"), "12");
  assert.equal(button.getAttribute("aria-expanded"), "false");
  update(0, true);
  assert.equal(button.getAttribute("aria-disabled"), "true");
  assert.equal(button.getAttribute("data-count"), null);
});

test("activating the compact button uses the existing section fold state", () => {
  const { header, getCollapsed, update } = setup();
  const button = header.querySelector(".zsg-compact");
  assert.ok(button, "missing compact section button");
  update(2, false);
  header.click({ button: 0, target: button, stopPropagation() {} });
  assert.equal(getCollapsed().has("Social"), true);
});

test("Enter and Space bypass Zen's system key handler without canceling native button activation", () => {
  const { header } = setup();
  const button = header.querySelector(".zsg-compact");
  for (const key of ["Enter", " ", "Tab"]) {
    let stopped = false;
    button["system:keydown"]({
      key,
      stopPropagation() { stopped = true; },
      preventDefault() { assert.fail("native button activation was canceled"); },
    });
    assert.equal(stopped, key !== "Tab");
  }
});

test("a folded group counts all live split-view tabs, even the selected or non-matching member", () => {
  const { layout } = setup();
  const container = element("vbox");
  const split = element("tab-split-view-wrapper");
  const selected = element("tab");
  selected.setAttribute("selected", "");
  selected.linkedBrowser = { currentURI: { host: "reddit.com", pathQueryRef: "/" } };
  const otherSite = element("tab");
  otherSite.linkedBrowser = { currentURI: { host: "example.org", pathQueryRef: "/" } };
  const closing = element("tab");
  closing.closing = true;
  split.append(selected, otherSite, closing);
  container.append(split);
  layout(container);
  const header = container.querySelector(".zsg-header");
  assert.equal(header.querySelector(".zsg-compact").getAttribute("data-count"), "2");
});

test("compact group card ends at the last visible row, including a selected split view", () => {
  const { layout } = setup();
  const container = element("vbox");
  const first = element("tab");
  first.linkedBrowser = { currentURI: { host: "reddit.com", pathQueryRef: "/" } };
  const split = element("tab-split-view-wrapper");
  const splitTab = element("tab");
  splitTab.linkedBrowser = { currentURI: { host: "reddit.com", pathQueryRef: "/" } };
  split.append(splitTab);
  container.append(first, split);

  const opts = { background: "group", collapsed: new Set() };
  layout(container, opts);
  const header = container.querySelector(".zsg-header");
  assert.equal(header.hasAttribute("zsg-card-members"), true);
  assert.equal(split.hasAttribute("zsg-card-last"), true);

  opts.collapsed.add("Social");
  layout(container, opts);
  assert.equal(header.hasAttribute("zsg-card-members"), false);
  assert.equal(split.hasAttribute("zsg-card-last"), false);

  first.setAttribute("selected", "");
  layout(container, opts);
  assert.equal(header.hasAttribute("zsg-card-members"), true);
  assert.equal(first.hasAttribute("zsg-card-last"), true);

  splitTab.setAttribute("multiselected", "");
  layout(container, opts);
  assert.equal(first.hasAttribute("zsg-card-last"), false);
  assert.equal(split.hasAttribute("zsg-card-last"), true);
});

test("compact group accents keep readable group colors and lighten dark colors for contrast", () => {
  const { layout } = setup(undefined, undefined, { sidebarText: "rgb(230, 230, 240)" });
  const container = element("vbox");
  const first = element("tab");
  first.linkedBrowser = { currentURI: { host: "reddit.com", pathQueryRef: "/" } };
  const split = element("tab-split-view-wrapper");
  const pane = element("tab");
  pane.linkedBrowser = first.linkedBrowser;
  split.append(pane);
  container.append(first, split);
  for (const row of [first, split, pane]) {
    row.style = new Map();
    row.style.setProperty = (name, value) => value ? row.style.set(name, value) : row.style.delete(name);
    row.style.removeProperty = name => row.style.delete(name);
  }
  const accent = row => row.style.get("--zsg-active-accent");
  const opts = {
    colorMode: "single", colored: true, singleColor: "#ffaa55",
    background: "group", strength: 10, groupLine: true, collapsed: new Set(),
  };
  layout(container, opts);
  for (const row of [first, split, pane]) {
    assert.equal(row.style.get("--zsg-color"), "#ffaa55");
    assert.equal(accent(row), "#ffaa55");
  }
  layout(container, { ...opts, strength: 60 }, "rgb(49, 50, 68)");
  for (const row of [first, split, pane]) {
    assert.equal(accent(row), "#ffaa55");
  }
  const compactLine = row => row.style.get("--zsg-compact-line");
  layout(container, { ...opts, singleColor: "#cba6f7", strength: 10 });
  const lightTintLine = compactLine(first);
  assert.equal(lightTintLine, "rgb(103, 86, 129)");
  layout(container, { ...opts, singleColor: "#cba6f7", strength: 44 });
  const strongTintLine = compactLine(first);
  assert.ok(strongTintLine && strongTintLine !== lightTintLine);
  assert.equal(compactLine(split), strongTintLine);
  assert.equal(compactLine(pane), strongTintLine);
  layout(container, { ...opts, singleColor: "#102030" });
  const lighter = accent(first);
  assert.match(lighter, /^#[0-9a-f]{6}$/);
  assert.ok(parseInt(lighter.slice(1, 3), 16) > 0x10);
  assert.equal(accent(split), lighter);
  layout(container, { ...opts, colored: false });
  for (const row of [first, split, pane]) {
    assert.equal(accent(row), undefined);
    assert.equal(compactLine(row), undefined);
  }
});

test("a single-domain group uses the committed page's saved favicon; a multi-domain group keeps its initial", async () => {
  const saved = "data:image/png;base64,page";
  const { header, update } = setup(async uri =>
    uri.spec === "https://www.youtube.com/watch" ? { dataURI: { spec: saved } } : null,
  );
  const button = header.querySelector(".zsg-compact");
  const icon = button.querySelector(".zsg-compact-icon");
  assert.ok(icon, "missing compact favicon");
  const tab = { host: "www.youtube.com", path: "/watch" };
  update(1, true, ["youtube.com"], tab);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(icon.getAttribute("src"), saved);
  assert.equal(icon.hidden, true);
  icon.naturalWidth = 16;
  icon.load();
  assert.equal(icon.hidden, false);

  update(1, true, ["youtube.com", "example.org"], tab);
  assert.equal(icon.getAttribute("src"), null);
  assert.equal(icon.hidden, true);
  assert.equal(button.getAttribute("data-initial"), "S");
});

test("an empty group uses a saved favicon without borrowing an icon from a different host", async () => {
  const saved = "data:image/png;base64,saved";
  const { header, update } = setup(async uri =>
    uri.spec === "https://www.youtube.com/" ? { dataURI: { spec: saved } } : null,
  );
  const icon = header.querySelector(".zsg-compact").querySelector(".zsg-compact-icon");
  assert.ok(icon, "missing compact favicon");
  update(0, false, ["youtube.com"]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(icon.getAttribute("src"), saved);

  update(1, false, ["example.org"], { host: "work.example.org", icon: "data:image/png;base64,subdomain" });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(icon.getAttribute("src"), null);
  assert.equal(icon.hidden, true);
});

test("a cache miss is retried after the favicon becomes available", async () => {
  let now = 0;
  let favicon = null;
  const { header, update } = setup(async () => favicon, () => now);
  const icon = header.querySelector(".zsg-compact").querySelector(".zsg-compact-icon");
  update(0, false, ["youtube.com"]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(icon.getAttribute("src"), null);
  const saved = "data:image/png;base64,later";
  favicon = { dataURI: { spec: saved } };
  now = 500;
  update(0, false, ["youtube.com"]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(icon.getAttribute("src"), null);
  now = 1001;
  update(0, false, ["youtube.com"]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(icon.getAttribute("src"), saved);
});

test("two paths on one host use that site's safely decoded SVG favicon", async () => {
  const svg = "data:image/svg+xml;base64,svg";
  const { header, update } = setup(async uri =>
    uri.spec === "https://github.com/" ? { dataURI: { spec: svg } } : null,
  );
  const icon = header.querySelector(".zsg-compact").querySelector(".zsg-compact-icon");
  update(0, false, ["github.com/team-a", "github.com/team-b"]);
  await new Promise(resolve => setImmediate(resolve));
  const src = icon.getAttribute("src");
  assert.ok(src?.startsWith("moz-remote-image:"), "SVG must use Zen's remote image decoder");
  assert.equal(new URL(src).searchParams.get("url"), svg);
});

test("a pending navigation cannot lend the previous site's favicon to its destination", async () => {
  const saved = "data:image/png;base64,main";
  const { header, update } = setup(async uri =>
    uri.spec === "https://youtube.com/" ? { dataURI: { spec: saved } } : null,
  );
  const icon = header.querySelector(".zsg-compact").querySelector(".zsg-compact-icon");
  update(1, false, ["youtube.com"], {
    host: "music.youtube.com",
    icon: "data:image/png;base64,music",
    pending: "https://youtube.com/watch",
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(icon.getAttribute("src"), saved);
});

test("an old lookup cannot replace a newer favicon after leaving and returning to the same domain", async () => {
  const requests = [];
  const { header, update } = setup(() => new Promise(resolve => requests.push(resolve)));
  const icon = header.querySelector(".zsg-compact").querySelector(".zsg-compact-icon");
  update(0, false, ["youtube.com"]);
  update(0, false, ["youtube.com", "example.org"]);
  update(0, false, ["youtube.com"]);
  requests[1]({ dataURI: { spec: "data:image/png;base64,new" } });
  await new Promise(resolve => setImmediate(resolve));
  requests[0]({ dataURI: { spec: "data:image/png;base64,old" } });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(icon.getAttribute("src"), "data:image/png;base64,new");
});

test("a root fallback stays visible while retrying the page's favicon", async () => {
  let now = 0;
  const rootIcon = "data:image/png;base64,root";
  const pageIcon = "data:image/png;base64,page";
  const saved = new Map([["https://youtube.com/", rootIcon]]);
  const { header, update } = setup(async uri => {
    const icon = saved.get(uri.spec);
    return icon ? { dataURI: { spec: icon } } : null;
  }, () => now);
  const icon = header.querySelector(".zsg-compact").querySelector(".zsg-compact-icon");
  const tab = { host: "www.youtube.com", path: "/watch" };
  update(1, false, ["youtube.com"], tab);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(icon.getAttribute("src"), rootIcon);
  icon.naturalWidth = 16;
  icon.load();

  now = 1001;
  saved.set("https://www.youtube.com/watch", pageIcon);
  update(1, false, ["youtube.com"], tab);
  assert.equal(icon.getAttribute("src"), rootIcon);
  assert.equal(icon.hidden, false);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(icon.getAttribute("src"), pageIcon);
});

test("a cached second tab can supply the favicon when the first tab has none", async () => {
  const saved = "data:image/png;base64,second";
  const queries = [];
  const { header, update } = setup(async uri => {
    queries.push(uri.spec);
    return uri.spec === "https://www.youtube.com/second" ? { dataURI: { spec: saved } } : null;
  });
  const icon = header.querySelector(".zsg-compact").querySelector(".zsg-compact-icon");
  const first = { host: "www.youtube.com", path: "/first" };
  const second = { host: "www.youtube.com", path: "/second" };
  update(3, false, ["youtube.com"], first, first, second);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(icon.getAttribute("src"), saved);
  assert.deepEqual(queries, ["https://www.youtube.com/first", "https://www.youtube.com/second"]);
});

test("a finished cache miss restores the initial after same-site navigation", async () => {
  const saved = "data:image/png;base64,original";
  const { header, update } = setup(async uri =>
    uri.spec === "https://www.youtube.com/first" ? { dataURI: { spec: saved } } : null,
  );
  const button = header.querySelector(".zsg-compact");
  const icon = button.querySelector(".zsg-compact-icon");
  update(1, false, ["youtube.com"], { host: "www.youtube.com", path: "/first" });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(icon.getAttribute("src"), saved);
  icon.naturalWidth = 16;
  icon.load();

  update(1, false, ["youtube.com"], { host: "www.youtube.com", path: "/second" });
  assert.equal(icon.hidden, false);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(icon.getAttribute("src"), null);
  assert.equal(icon.hidden, true);
  assert.equal(button.getAttribute("data-initial"), "S");
});

function faviconPrefs(sections = [{ sites: ["example.com"] }]) {
  return new Map([["zen.sitegroups.sections", JSON.stringify(sections)]]);
}

test("a Places hit is stored and reused on restart without contacting the site", async () => {
  const prefs = faviconPrefs();
  let networkRequests = 0;
  let restartLookups = 0;
  const noNetwork = () => { networkRequests++; };
  const first = setup(async () => ({ dataURI: { spec: customIcon } }), Date.now, { prefs, fetch: noNetwork });
  await first.acquireSavedFavicon("example.com", true);
  const restarted = setup(async () => { restartLookups++; }, Date.now, { prefs, fetch: noNetwork });
  await restarted.acquireSavedFavicon("example.com", true);
  restarted.update(0, false, ["example.com"]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(restarted.header.querySelector(".zsg-compact").querySelector(".zsg-compact-icon").getAttribute("src"), customIcon);
  assert.equal(networkRequests, 0);
  assert.equal(restartLookups, 0);
});

test("two windows share a single direct favicon request and persist the result", async () => {
  const prefs = faviconPrefs();
  const png = Uint8Array.fromBase64(customIcon.split(",")[1]);
  const requests = [];
  const fetch = async (url, options) => {
    requests.push([url, options]);
    return new Response(png, { headers: { "Content-Type": "image/png" } });
  };
  const first = setup(undefined, Date.now, { prefs, fetch });
  const second = setup(undefined, Date.now, { prefs, fetch });
  await Promise.all([first.acquireSavedFavicon("example.com", true), second.acquireSavedFavicon("example.com", true)]);
  assert.equal(requests.length, 1);
  assert.equal(requests[0][0], "https://example.com/favicon.ico");
  assert.equal(requests[0][1].credentials, "omit");
  assert.equal(requests[0][1].redirect, "error");
  assert.equal(requests[0][1].referrerPolicy, "no-referrer");
  assert.equal(JSON.parse(prefs.get("zen.sitegroups.auto-favicon.example.com")).icon, customIcon);
});

test("failed direct lookups cool down, and cache-only retries never request the site", async () => {
  let now = 1;
  let requests = 0;
  const { acquireSavedFavicon } = setup(undefined, () => now, {
    prefs: faviconPrefs(),
    fetch: async () => { requests++; return new Response(null, { status: 404 }); },
  });
  await acquireSavedFavicon("example.com", false);
  await acquireSavedFavicon("example.com", true);
  await acquireSavedFavicon("example.com", true);
  now += 24 * 60 * 60 * 1000;
  await acquireSavedFavicon("example.com", false);
  assert.equal(requests, 1);
  await acquireSavedFavicon("example.com", true);
  assert.equal(requests, 2);
});

test("only saved single-domain configurations without overrides are eligible", async () => {
  const prefs = faviconPrefs([
    { sites: ["example.com/team", "example.com/project"] },
    { sites: ["two.example.com", "three.example.com"] },
    { sites: ["custom.example.com"], customIcon },
    { kind: "collection", sites: [] },
  ]);
  let requests = 0;
  const { savedFaviconSites, acquireSavedFavicon } = setup(undefined, Date.now, {
    prefs, fetch: () => { requests++; },
  });
  assert.deepEqual([...await savedFaviconSites()], ["example.com"]);
  await acquireSavedFavicon("temporary.example.com", true);
  prefs.set("zen.sitegroups.sections", JSON.stringify([{ sites: ["changed.example.com"] }]));
  assert.deepEqual([...await savedFaviconSites()], ["changed.example.com"]);
  await acquireSavedFavicon("example.com", true);
  assert.equal(requests, 0);
});

test("a direct response over the size limit is discarded even if it starts with a PNG", async () => {
  const prefs = faviconPrefs();
  const body = new Uint8Array(1024 * 1024 + 1);
  body.set(Uint8Array.fromBase64(customIcon.split(",")[1]));
  const { acquireSavedFavicon } = setup(undefined, Date.now, {
    prefs,
    fetch: async () => new Response(body, { headers: { "Content-Type": "image/png" } }),
  });
  await acquireSavedFavicon("example.com", true);
  assert.equal(JSON.parse(prefs.get("zen.sitegroups.auto-favicon.example.com")).icon, null);
});

test("a second section becoming eligible on an existing host triggers that host again", async () => {
  const sections = [{ sites: ["example.com/a"] }, { sites: ["example.com/b"], customIcon }];
  const prefs = faviconPrefs(sections);
  const { savedFaviconConfigurations, newlyEligibleSites } = setup(undefined, Date.now, { prefs });
  const before = await savedFaviconConfigurations();
  delete sections[1].customIcon;
  prefs.set("zen.sitegroups.sections", JSON.stringify(sections));
  assert.deepEqual([...newlyEligibleSites(before, await savedFaviconConfigurations())], ["example.com"]);
});

test("an exact Places hit in another window prevents a direct request", async () => {
  let network = 0;
  const prefs = faviconPrefs();
  const { acquireSavedFavicon } = setup(async uri =>
    uri.spec === "https://example.com/other" ? { dataURI: { spec: customIcon } } : null, Date.now, {
    prefs,
    otherTabs: [{ linkedBrowser: { currentURI: { spec: "https://example.com/other" } } }],
    fetch: () => { network++; },
  });
  await acquireSavedFavicon("example.com", true);
  assert.equal(network, 0);
  assert.equal(JSON.parse(prefs.get("zen.sitegroups.auto-favicon.example.com")).icon, customIcon);
});

test("a PNG with valid-looking framing but no image data cannot block favicon acquisition", async () => {
  const bytes = Uint8Array.fromBase64(customIcon.split(",")[1]);
  const corrupt = "data:image/png;base64," + Buffer.concat([bytes.slice(0, 33), bytes.slice(-12)]).toString("base64");
  const prefs = faviconPrefs([{ sites: ["example.com"], customIcon: corrupt }]);
  prefs.set("zen.sitegroups.auto-favicon.example.com", JSON.stringify({ icon: corrupt, retryAfter: 0 }));
  const { acquireSavedFavicon } = setup(async () => ({ dataURI: { spec: customIcon } }), Date.now, { prefs });
  await acquireSavedFavicon("example.com", false);
  assert.equal(JSON.parse(prefs.get("zen.sitegroups.auto-favicon.example.com")).icon, customIcon);
});
