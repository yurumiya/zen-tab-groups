const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const { runInNewContext } = require("node:vm");

const settings = readFileSync(join(__dirname, "../tab-groups/settings.js"), "utf8");

function picker() {
  const element = () => Object.assign(new EventTarget(), {
    classList: { add() {}, remove() {}, toggle() {} },
    style: { setProperty() {} },
    append() {},
    getBoundingClientRect: () => ({ bottom: 0 }),
    querySelector: () => ({ append() {} }),
    querySelectorAll: () => [],
  });
  const popover = element();
  const hue = element();
  const hex = element();
  const swatch = element();
  const frames = new Map();
  let nextFrame = 0;
  let automatic = "#112233";
  const saves = [];
  const api = runInNewContext(
    settings.slice(settings.indexOf("/* ---------- color picker"), settings.indexOf("/* ---------- spaces ---------- */")) +
      settings.slice(settings.indexOf("let frame = null;"), settings.indexOf("/* ---------- options ---------- */",
        settings.indexOf("let frame = null;"))) +
      "\n({ open: openPopover, close: closePopover, renderSoon });",
    {
      document: {
        getElementById: id => ({ "color-popover": popover, hue, "group-hex": hex, "group-hex-swatch": swatch })[id],
        querySelectorAll: () => [],
        body: element(),
      },
      PALETTE: [],
      window: { innerHeight: 800 },
      autoColor: () => automatic,
      closeSpacesPopover() {},
      renderPreview() {},
      save() {},
      setTimeout: callback => saves.push(callback),
      clearTimeout() {},
      requestAnimationFrame: callback => frames.set(++nextFrame, callback) && nextFrame,
      cancelAnimationFrame: id => frames.delete(id),
    },
  );
  const button = { parentElement: element() };
  return {
    ...api, button, hex, hue, saves,
    type(value) {
      hex.value = value;
      hex.dispatchEvent(new Event("input"));
    },
    setAutomatic(color) { automatic = color; },
    paint() {
      const queued = [...frames.values()];
      frames.clear();
      for (const callback of queued) callback();
    },
  };
}

test("the per-group picker saves exact hex colors without applying invalid or stale edits", () => {
  const { open, close, button, hex, hue, saves, paint, type } = picker();
  const first = { color: null };
  open(first, button);
  hex.dispatchEvent(new Event("blur"));
  assert.equal(first.color, null);

  type(" E85B76 ");
  hex.dispatchEvent(Object.assign(new Event("keydown"), { key: "Enter" }));
  hex.dispatchEvent(new Event("blur"));
  assert.equal(first.color, "#e85b76");
  assert.equal(saves.length, 1);

  type("#e85");
  hex.dispatchEvent(new Event("blur"));
  assert.equal(first.color, "#e85b76");
  assert.equal(hex.value, "#E85B76");

  hue.value = "90";
  hue.dispatchEvent(new Event("input"));
  type("#0A0b0C");
  hex.dispatchEvent(new Event("blur"));
  paint();
  assert.equal(first.color, "#0a0b0c");

  hue.dispatchEvent(new Event("input"));
  close();
  const second = { color: "#445566" };
  open(second, button);
  paint();
  assert.equal(second.color, "#445566");
  assert.equal(hex.value, "#445566");
});

test("a queued slider update leaves the newer hex draft available to commit", () => {
  const { open, button, hex, hue, paint, type } = picker();
  const section = { color: "#445566" };
  open(section, button);
  hue.value = "90";
  hue.dispatchEvent(new Event("input"));
  type("#012345");
  paint();
  assert.equal(hex.value, "#012345");
  hex.dispatchEvent(new Event("blur"));
  assert.equal(section.color, "#012345");
});

test("an open automatic picker reflects late icon colors while preserving a draft", () => {
  const { open, button, hex, hue, paint, type, setAutomatic, renderSoon } = picker();
  const section = { color: null };
  setAutomatic(null);
  open(section, button);
  setAutomatic("#123456");
  renderSoon();
  paint();
  assert.equal(hex.value, "#123456");
  assert.equal(Number(hue.value), 210);
  type("#012345");
  setAutomatic("#ff0000");
  renderSoon();
  paint();
  assert.equal(hex.value, "#012345");
  hex.dispatchEvent(new Event("blur"));
  assert.equal(section.color, "#012345");
});

test("an explicit hex edit still saves when a late automatic color matches it", () => {
  const { open, button, hex, paint, type, setAutomatic, renderSoon } = picker();
  const section = { color: null };
  setAutomatic(null);
  open(section, button);
  type("#123456");
  setAutomatic("#123456");
  renderSoon();
  paint();
  hex.dispatchEvent(Object.assign(new Event("keydown"), { key: "Enter" }));
  assert.equal(section.color, "#123456");
});
