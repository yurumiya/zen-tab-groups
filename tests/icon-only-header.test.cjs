const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const test = require("node:test");
const { runInNewContext } = require("node:vm");

const script = readFileSync(resolve(__dirname, "../tab-groups.uc.js"), "utf8");

function element() {
  const attributes = new Map();
  const children = [];
  const node = {
    classList: { contains: name => node.className === name },
    style: { removeProperty() {}, setProperty() {} },
    addEventListener(type, listener) { this[type] = listener; },
    append(...items) { children.push(...items); },
    querySelector(selector) { return children.find(child => "." + child.className === selector); },
    setAttribute(name, value) { attributes.set(name, String(value)); },
    getAttribute(name) { return attributes.get(name) ?? null; },
    hasAttribute(name) { return attributes.has(name); },
    removeAttribute(name) { attributes.delete(name); },
    toggleAttribute(name, enabled) { enabled ? attributes.set(name, "") : attributes.delete(name); },
  };
  return node;
}

function setup() {
  const prefs = new Map();
  const context = {
    Components: { stack: { filename: "file:///tab-groups.uc.js" } },
    URL,
    document: { createElement: element, createXULElement: element },
    Services: { prefs: {
      getStringPref: (name, fallback) => prefs.get(name) ?? fallback,
      setStringPref: (name, value) => prefs.set(name, value),
    } },
  };
  const { makeHeader, updateHeader, getCollapsed } = runInNewContext(script.replace(
    "whenReady(init);",
    "animated = (_container, change) => change(); return { makeHeader, updateHeader, getCollapsed };",
  ), context);
  const header = makeHeader("Social");
  return {
    header,
    getCollapsed,
    update(count, folded) {
      const section = { kind: "collection", name: "Social", sites: ["reddit.com", "facebook.com"] };
      const tabs = Array.from({ length: count }, element);
      tabs[0]?.setAttribute("selected", "");
      updateHeader(header, section, tabs, { collapsed: new Set(folded ? ["Social"] : []) }, {});
    },
  };
}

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
