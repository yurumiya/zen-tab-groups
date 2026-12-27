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
