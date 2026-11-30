// Run: node --test tests/*/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { THEME_KEY, THEME_SCRIPT, saveTheme } from "../../lib/theme.ts";

const page = () => ({ documentElement: { dataset: {} } });
const storage = value => ({ getItem: key => (key === THEME_KEY ? value : null) });
const blocked = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
const load = localStorage => {
  const document = page();
  new Function("localStorage", "document", THEME_SCRIPT)(localStorage, document);
  return document.documentElement.dataset.theme;
};

test("a saved dark or light choice is applied before the page shows", () => {
  assert.equal(load(storage("dark")), "dark");
  assert.equal(load(storage("light")), "light");
});

test("no choice or an unknown value leaves the device setting in charge", () => {
  for (const value of [null, "", "auto", "Dark", "<script>"]) assert.equal(load(storage(value)), undefined, String(value));
});

test("blocked storage does not break the page", () => {
  assert.equal(load(blocked), undefined);
});

test("saving applies the theme and remembers it", () => {
  const document = page(), saved = {};
  saveTheme("light", { document, localStorage: { setItem: (k, v) => { saved[k] = v; } } });
  assert.equal(document.documentElement.dataset.theme, "light");
  assert.deepEqual(saved, { [THEME_KEY]: "light" });
});

test("the choice still applies when it cannot be saved", () => {
  const document = page();
  saveTheme("dark", { document, localStorage: blocked });
  assert.equal(document.documentElement.dataset.theme, "dark");
});
