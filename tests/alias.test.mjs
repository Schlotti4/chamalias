// Start im Ordner Chrome-Extension: node --test
import test from "node:test";
import assert from "node:assert/strict";
import { createAlias, normalizeDomain, siteName } from "../alias-generator/alias.js";

const SITES = {
  "https://www.netflix.com/login": "netflix",
  "https://netflix.com": "netflix",
  "https://accounts.dm.de/": "dm",
  "https://www.amazon.co.uk/": "amazon",
  "https://shop.example.com.au/": "example",
  "https://www.wien.gv.at/": "wien",
  "https://www.verein.or.at/": "verein",
  "https://www.gov.uk/": "gov",
  "https://www.impots.gouv.fr/": "impots",
  "https://www.yahoo.co.jp/": "yahoo",
  "https://mein-projekt.vercel.app/": "mein-projekt",
  "https://name.github.io/seite": "name",
  "https://github.io/": "github",
  "https://vercel.app/": "vercel",
  "https://api.id.me/": "id",
  "https://www.müller.de/": "mueller",
  "https://fußball.de/": "fussball",
  "https://café.fr/": "cafe",
  "https://españa.es/": "espana",
  "https://bücher-größe-übung.de/": "buecher-groesse-uebung",
  "https://пример.рф/": "alias",
  "http://localhost:3000/": "localhost",
  "http://192.168.0.10:8080/": "alias",
  "http://[::1]/": "alias",
  "chrome://extensions/": "alias",
  "file:///Users/x/test.html": "alias",
};

for (const [url, expected] of Object.entries(SITES)) {
  test(`${url} -> ${expected}`, () => assert.equal(siteName(url), expected));
}
test("ohne Adresse", () => {
  assert.equal(siteName(undefined), "alias");
  assert.equal(siteName(""), "alias");
});
test("sehr langer Name wird gekürzt", () => {
  assert.equal(siteName(`https://${"a".repeat(63)}.de`).length, 40);
});
test("Umlaute stimmen mit dem URL-Parser überein", () => {
  for (const name of ["zürich", "ärzte-ohne-grenzen", "öäüß", "ü", "smörgåsbord"]) {
    assert.match(siteName(`https://${name}.de`), /^[a-z0-9-]+$/);
    assert.notEqual(siteName(`https://${name}.de`), "alias");
  }
});

test("Aufbau des Alias", () => {
  const seen = new Set();
  for (let i = 0; i < 500; i++) {
    const alias = createAlias("https://www.netflix.com/", "deine-domain.de");
    assert.match(alias, /^netflix-[a-km-np-z2-9]{5}@deine-domain\.de$/);
    seen.add(alias);
  }
  assert.ok(seen.size > 495);
});

const DOMAINS = {
  "deine-domain.de": "deine-domain.de",
  "  Deine-Domain.DE ": "deine-domain.de",
  "https://www.deine-domain.de/pfad?x=1": "deine-domain.de",
  "@deine-domain.de": "deine-domain.de",
  "ich@deine-domain.de": "deine-domain.de",
  "mail.deine-domain.de": "mail.deine-domain.de",
  "deine-domain.de.": "deine-domain.de",
  "deine-domain.de:443": "deine-domain.de",
  "müller.de": "xn--mller-kva.de",
  "www.de": "www.de",
  "deine-domain": "",
  "deine domain.de": "",
  "deine_domain.de": "",
  "-domain.de": "",
  "domain-.de": "",
  "domain..de": "",
  "192.168.1.1": "",
  "": "",
  "   ": "",
  "@": "",
  ".de": "",
};
for (const [input, expected] of Object.entries(DOMAINS)) {
  test(`Eingabe "${input}" -> "${expected}"`, () => assert.equal(normalizeDomain(input), expected));
}
