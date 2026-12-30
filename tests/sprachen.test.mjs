// Prüft, dass Deutsch und Englisch vollständig sind und Chrome die passende Sprache wählt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { startChrome } from "../tools/chrome.mjs";

const EXTENSION = fileURLToPath(new URL("../alias-generator", import.meta.url));
const read = (file) => readFileSync(`${EXTENSION}/${file}`, "utf8");
const de = JSON.parse(read("_locales/de/messages.json"));
const en = JSON.parse(read("_locales/en/messages.json"));

test("Beide Sprachen haben dieselben Schlüssel und Platzhalter", () => {
  assert.deepEqual(readdirSync(`${EXTENSION}/_locales`).sort(), ["de", "en"]);
  assert.deepEqual(Object.keys(en), Object.keys(de));
  const names = (text) => (text.match(/\$\w+\$/g) ?? []).sort();
  for (const key of Object.keys(de)) {
    assert.ok(de[key].message && en[key].message, key);
    assert.deepEqual(names(en[key].message), names(de[key].message), key);
    assert.deepEqual(en[key].placeholders, de[key].placeholders, key);
  }
});

test("Jeder benutzte Text ist vorhanden, Titel und Kurzbeschreibung passen in den Store", () => {
  const used = new Set();
  for (const file of ["setup.html", "popup.html", "setup.js", "popup.js", "background.js", "manifest.json", "i18n.js"])
    for (const [, a, b, c] of read(file).matchAll(/data-i18n(?:-label)?="(\w+)"|message\("(\w+)"|__MSG_(\w+)__/g)) used.add(a ?? b ?? c);
  assert.ok(used.size > 20);
  for (const key of used) assert.ok(de[key], key);
  for (const texts of [de, en]) assert.ok(texts.description.message.length <= 132 && texts.storeTitle.message.length <= 75);
});

for (const [language, texts] of [["de", de], ["en", en], ["fr", en]])
  test(`Chrome auf „${language}“ zeigt ${texts.language.message}`, async () => {
    const chrome = await startChrome(["-AppleLanguages", `(${language})`]);
    try {
      const { id } = await chrome.send("Extensions.loadUnpacked", { path: EXTENSION });
      const info = await chrome.open(`chrome-extension://${id}/popup.html`);
      for (let i = 0; i < 100 && !(await info.eval("Boolean(globalThis.chrome?.runtime?.getManifest)").catch(() => false)); i++)
        await new Promise((resolve) => setTimeout(resolve, 50));
      const { name, short_name } = await info.eval("chrome.runtime.getManifest()");
      assert.deepEqual([name, short_name], [texts.storeTitle.message, "Chamalias"]);
      for (const [file, title] of [["setup.html", "setupTitle"], ["popup.html", "setupTitle"]]) {
        const page = await chrome.open(`chrome-extension://${id}/${file}`);
        for (let i = 0; i < 100 && !(await page.eval("Boolean(document.documentElement.lang)").catch(() => false)); i++)
          await new Promise((resolve) => setTimeout(resolve, 50));
        assert.equal(await page.eval("document.documentElement.lang"), texts.language.message);
        assert.equal(await page.eval(`document.querySelector("h1").textContent`), texts[title].message);
        assert.equal(await page.eval(`document.getElementById("domain").placeholder`), texts.domainPlaceholder.message);
        const wrong = await page.eval(`[...document.querySelectorAll("[data-i18n]")].filter((element) =>
          element.textContent !== (${JSON.stringify(texts)})[element.dataset.i18n].message).map((element) => element.dataset.i18n)`);
        assert.deepEqual(wrong, []);
      }
    } finally {
      await chrome.close();
    }
  });
