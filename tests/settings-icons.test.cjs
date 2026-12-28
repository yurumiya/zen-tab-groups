const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const { runInNewContext } = require("node:vm");

const settings = readFileSync(join(__dirname, "../tab-groups/settings.js"), "utf8");
const browserScript = readFileSync(join(__dirname, "../tab-groups.uc.js"), "utf8");
const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jKuoAAAAASUVORK5CYII=";

function parse(backup) {
  const end = settings.indexOf("let sections = load();");
  const api = runInNewContext(browserScript.replace("whenReady(init);", "return { validateGroupIcon };"), {
    Components: { stack: { filename: "file:///tab-groups.uc.js" } },
    URL,
    window: { atob },
  });
  return runInNewContext(settings.slice(0, end) + "\nparseSections(raw);", {
    window: { browsingContext: { topChromeWindow: { ZenSiteGroups: api } } },
    structuredClone,
    raw: JSON.parse(JSON.stringify(backup)).sections,
  });
}

test("JSON backups preserve custom icons and load old or invalid icons as blank", () => {
  const sections = parse({ format: 1, sections: [
    { name: "Custom", sites: ["example.com"], customIcon: png },
    { name: "Old", sites: ["old.example.com"] },
    { name: "Invalid", sites: ["invalid.example.com"], customIcon: "https://example.org/icon.png" },
  ] });
  assert.equal(sections[0].customIcon, png);
  assert.equal(sections[1].customIcon, null);
  assert.equal(sections[2].customIcon, null);
  assert.equal(sections[2].sites[0], "invalid.example.com");
});

function setupSettings({ bridge, initial = [], confirm = async () => true } = {}) {
  const chrome = { ZenSiteGroups: bridge, addEventListener() {} };
  const name = "zen.sitegroups.sections";
  let stored = JSON.stringify(initial);
  const notes = [];
  const context = {
    window: { browsingContext: { topChromeWindow: chrome }, addEventListener() {} },
    structuredClone,
    Services: { prefs: {
      getStringPref: (_name, fallback) => stored ?? fallback,
      setStringPref: (pref, value) => {
        assert.equal(pref, name);
        if (Buffer.byteLength(value) > 1024 * 1024) throw new Error("Preference too long");
        stored = value;
      },
    } },
    noteBackup: text => notes.push(text),
    ask: confirm,
    renderSoon() {},
    render() {},
    showOptions() {},
    optionControls: () => [],
  };
  const state = settings.slice(0, settings.indexOf("const coloredHeaders"));
  const editing = settings.slice(settings.indexOf("async function claim("), settings.indexOf("function move("));
  const thumbnails = settings.slice(settings.indexOf("const iconSelections"), settings.indexOf("function renderSection("));
  const restore = settings.slice(settings.indexOf("let activeRestore;"), settings.indexOf("/* ---------- wiring ---------- */"));
  const api = runInNewContext(`${state}\nh = mockElement; favicon = mockFavicon;\n${editing}\n${thumbnails}\nlet focusAfterRender;\nconst BACKUP_APP = "zen-tab-groups";\n${restore}\n({
    restoreBackup, readBackup, addToCollection, sectionIcons, saveSectionProperty,
    rename() { return saveSectionProperty(sections[0], "name", "Renamed"); },
    current() { return sections; },
  });`, {
    ...context,
    mockFavicon: site => ({ src: site }),
    mockElement: (tag, props, ...children) => ({
      tag,
      ...props,
      children: children.flat(),
      replaceChildren(...nodes) { this.children = nodes; },
    }),
  });
  return { ...api, chrome, notes, persisted: () => JSON.parse(stored) };
}

const backup = sections => JSON.stringify({ app: "zen-tab-groups", format: 1, sections });
const validator = icon => typeof icon === "string" && icon.startsWith("data:image/png;base64,") ? icon : null;

test("a rename before the settings bridge is ready preserves the configured icon", () => {
  const settings = setupSettings({ initial: [{ name: "Original", customIcon: png }] });
  assert.equal(settings.rename(), true);
  settings.chrome.ZenSiteGroups = { validateGroupIcon: validator };
  assert.equal(settings.persisted()[0].customIcon, png);
});

test("an older pending restore cannot supersede a later restore", async () => {
  let finishA;
  const settings = setupSettings({ bridge: {
    validateGroupIcon: validator,
    decodeStoredGroupIcon: () => new Promise(resolve => { finishA = resolve; }),
  } });
  const a = settings.restoreBackup(backup([{ name: "A", customIcon: png }]), "a.json");
  await settings.restoreBackup(backup([{ name: "B" }]), "b.json");
  finishA(png);
  await a;
  assert.equal(settings.persisted()[0].name, "B");
});

test("an oversized backup write leaves both the saved and displayed sections intact", async () => {
  const settings = setupSettings({
    initial: [{ name: "Original" }],
    bridge: { validateGroupIcon: validator, decodeStoredGroupIcon: async icon => icon },
  });
  const largeIcon = "data:image/png;base64," + "A".repeat(24000);
  const sections = Array.from({ length: 48 }, (_, index) => ({ name: `New ${index}`, customIcon: largeIcon }));
  await settings.restoreBackup(backup(sections), "large.json");
  assert.equal(settings.persisted()[0].name, "Original");
  assert.equal(settings.current()[0].name, "Original");
  assert.match(settings.notes.at(-1), /could not be saved/);
});

test("saving an icon preserves the destination object held by a confirmed site move", async () => {
  let approve;
  const settings = setupSettings({
    initial: [{ name: "Destination", kind: "collection" }, { name: "Origin", sites: ["example.com"] }],
    confirm: () => new Promise(resolve => { approve = resolve; }),
  });
  const destination = settings.current()[0];
  const moving = settings.addToCollection(destination, "example.com");
  assert.equal(settings.saveSectionProperty(destination, "customIcon", png), true);
  approve(true);
  assert.equal(await moving, true);
  assert.equal(settings.persisted()[0].sites[0], "example.com");
  assert.equal(settings.persisted()[0].customIcon, png);
  assert.equal(settings.current()[0], destination);
});

test("an older file read cannot present a confirmation after a newer backup is selected", async () => {
  let finishRead;
  const prompts = [];
  const settings = setupSettings({ confirm: async text => { prompts.push(text); return true; } });
  const old = settings.readBackup("old.json", () => new Promise(resolve => { finishRead = resolve; }));
  await settings.readBackup("new.json", async () => backup([{ name: "New" }]));
  finishRead(backup([{ name: "Old" }]));
  await old;
  assert.equal(prompts.length, 1);
  assert.match(prompts[0], /new.json/);
  assert.equal(settings.persisted()[0].name, "New");
});

test("a rejected name edit can be retried with the same bound section", () => {
  const settings = setupSettings({ initial: [{ name: "Original" }] });
  const section = settings.current()[0];
  assert.equal(settings.saveSectionProperty(section, "name", "X".repeat(1024 * 1024)), false);
  assert.equal(section.name, "Original");
  assert.equal(settings.saveSectionProperty(section, "name", "Short"), true);
  assert.equal(settings.persisted()[0].name, "Short");
});

test("a corrupt custom thumbnail keeps the site favicon after failed decoding", async () => {
  const settings = setupSettings();
  const section = { sites: ["example.com"], customIcon: png };
  const icons = settings.sectionIcons(section, false, { decodeStoredGroupIcon: async () => null });
  assert.equal(icons.children[0].src, "example.com");
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(icons.children[0].src, "example.com");
  assert.equal(icons.children.some(child => child.tag === "button"), false);
});

test("removing a custom thumbnail clears the saved icon and restores the site favicon", async () => {
  const bridge = { decodeStoredGroupIcon: async icon => icon };
  const settings = setupSettings({
    bridge,
    initial: [{ name: "Example", sites: ["example.com"], customIcon: png }],
  });
  const section = settings.current()[0];
  const icons = settings.sectionIcons(section, false, bridge, {});
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(icons.children[0].src, png);
  const remove = icons.children.find(child => child.tag === "button");
  assert.ok(remove, "the custom thumbnail has a remove button");
  remove.onclick();
  assert.equal(settings.persisted()[0].customIcon, null);

  const refreshed = settings.sectionIcons(section, false, bridge, {});
  assert.equal(refreshed.children[0].src, "example.com");
  assert.equal(refreshed.children.some(child => child.tag === "button"), false);
});
