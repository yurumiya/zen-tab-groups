const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const { runInNewContext } = require("node:vm");

const settings = readFileSync(join(__dirname, "../tab-groups/settings.js"), "utf8");

test("the per-group picker saves exact hex colors without applying invalid or stale edits", () => {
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
  const saves = [];
  const { open, close } = runInNewContext(
    settings.slice(settings.indexOf("/* ---------- color picker"), settings.indexOf("/* ---------- spaces ---------- */")) +
      "\n({ open: openPopover, close: closePopover });",
    {
      document: {
        getElementById: id => ({ "color-popover": popover, hue, "group-hex": hex, "group-hex-swatch": swatch })[id],
        querySelectorAll: () => [],
        body: element(),
      },
      PALETTE: [],
      window: { innerHeight: 800 },
      autoColor: () => "#112233",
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
  const first = { color: null };
  open(first, button);
  hex.dispatchEvent(new Event("blur"));
  assert.equal(first.color, null);

  hex.value = " E85B76 ";
  hex.dispatchEvent(Object.assign(new Event("keydown"), { key: "Enter" }));
  hex.dispatchEvent(new Event("blur"));
  assert.equal(first.color, "#e85b76");
  assert.equal(saves.length, 1);

  hex.value = "#e85";
  hex.dispatchEvent(new Event("blur"));
  assert.equal(first.color, "#e85b76");
  assert.equal(hex.value, "#E85B76");

  hue.value = "90";
  hue.dispatchEvent(new Event("input"));
  hex.value = "#0A0b0C";
  hex.dispatchEvent(new Event("blur"));
  for (const callback of frames.values()) callback();
  frames.clear();
  assert.equal(first.color, "#0a0b0c");

  hue.dispatchEvent(new Event("input"));
  close();
  const second = { color: "#445566" };
  open(second, button);
  for (const callback of frames.values()) callback();
  assert.equal(second.color, "#445566");
  assert.equal(hex.value, "#445566");
});
