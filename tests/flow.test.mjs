// Spielt den ganzen Ablauf in einem eigenen, unsichtbaren Chrome durch.
// Alle Adressen landen auf einem lokalen Testserver, die Zwischenablage ist die des Test-Chrome.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { startChrome } from "../tools/chrome.mjs";

const EXTENSION = fileURLToPath(new URL("../alias-generator", import.meta.url));
const ALIAS = /^buchladen-[a-km-np-z2-9]{5}@example\.de$/;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const FIELDS = `<!DOCTYPE html><meta charset="utf-8"><title>Test</title>
  <input type="email" id="email"><textarea id="textarea"></textarea><div id="editable" contenteditable></div>
  <div id="host"></div><iframe id="same" src="/feld"></iframe><iframe id="foreign" src="http://fremd.org/feld"></iframe>
  <script>
    host.attachShadow({ mode: "open" }).innerHTML = "<input id=inner>";
    addEventListener("input", (event) => (window.lastInput = event.target.id), true);
  </script>`;
const pages = {
  "/": [FIELDS],
  "/feld": [`<!DOCTYPE html><input id="field" autofocus>`],
  "/streng": [
    `<!DOCTYPE html><title>Streng</title><style>div { display: none !important }</style><p>Seite</p>`,
    { "content-security-policy": "default-src 'none'; require-trusted-types-for 'script'; trusted-types 'none'" },
  ],
};

let server, chrome, id, worker;
const problems = [];

async function targets(match) {
  const { targetInfos } = await chrome.send("Target.getTargets", { filter: [{}] });
  return targetInfos.filter(match);
}

// Wartet, bis die Abfrage etwas liefert
async function until(query, what, timeout = 5000) {
  for (const end = Date.now() + timeout; Date.now() < end; await wait(50)) {
    const result = await query();
    if (result) return result;
  }
  assert.fail(`Nicht eingetreten: ${what}`);
}

async function attachTo(file) {
  const [target] = await until(async () => {
    const found = await targets((t) => t.type === "page" && t.url === `chrome-extension://${id}/${file}`);
    return found.length && found;
  }, `${file} geöffnet`);
  const page = await chrome.attach(target.targetId);
  page.targetId = target.targetId;
  await page("Runtime.enable");
  await until(() => page.eval(`document.documentElement.lang === "de"`), `${file} geladen`);
  return page;
}

async function attachWorker() {
  const [target] = await until(async () => {
    const found = await targets((t) => t.type === "service_worker" && t.url.includes(id));
    return found.length && found;
  }, "Service Worker läuft");
  worker = await chrome.attach(target.targetId);
  await worker("Runtime.enable");
  await until(() => worker.eval("Boolean(globalThis.chrome?.action)").catch(() => false), "Service Worker bereit");
  // Mitschreiben, welches Icon wann gezeigt wird
  await worker.eval(`if (!globalThis.icons) {
    globalThis.icons = [];
    const setIcon = chrome.action.setIcon.bind(chrome.action);
    chrome.action.setIcon = (details) => (icons.push([details.path[16], Date.now()]), setIcon(details));
  }`);
}

// Ein neuer Tab ist zuerst kurz leer
const loaded = (page, url) =>
  until(() => page.eval(`location.href === "${url}" && document.readyState === "complete"`).catch(() => false), `${url} geladen`);

async function openPage(url) {
  const page = await chrome.open(url);
  await loaded(page, url);
  return page;
}

// Echter Klick auf das Icon, mit allen Rechten, die Chrome dabei vergibt
async function clickIcon(page) {
  const { targetInfo } = await chrome.send("Target.getTargetInfo", { targetId: page.targetId });
  const [tab] = await targets((t) => t.type === "tab" && t.url === targetInfo.url);
  await chrome.send("Extensions.triggerAction", { id, targetId: tab.targetId });
}

// Das Rechtsklick-Menü zeichnet das Betriebssystem, deshalb wird nur sein Ereignis ausgelöst
const chooseMenu = (menuItemId, frameId = 0) =>
  worker.eval(`chrome.tabs.query({ active: true, lastFocusedWindow: true }).then(([tab]) =>
    chrome.contextMenus.onClicked.dispatch({ menuItemId: "${menuItemId}", frameId: ${frameId} }, tab))`);

let reader;
const clipboard = () => reader.eval("navigator.clipboard.readText()");
const tooltip = () => worker.eval("chrome.action.getTitle({})");
const icons = () => worker.eval("icons.splice(0).map(([name]) => name)");
const setDomain = (domain) =>
  worker.eval(domain ? `chrome.storage.local.set({ domain: "${domain}" })` : "chrome.storage.local.clear()");
const type = async (page, text) => {
  await page.eval(`document.getElementById("domain").select()`);
  await page("Input.insertText", { text });
};
const press = (page, key, code, text) => page("Input.dispatchKeyEvent", { type: "keyDown", key, code: key, windowsVirtualKeyCode: code, text });
const enter = (page) => press(page, "Enter", 13, "\r");
const visible = (page, elementId) => page.eval(`document.getElementById("${elementId}").checkVisibility()`);
const close = (page) => chrome.send("Target.closeTarget", { targetId: page.targetId });
// Der Klick soll an der Website selbst nichts verändern
const source = (page) => page.eval("document.documentElement.outerHTML + document.fonts.size");
const copied = (count = 2) => until(async () => (await worker.eval("icons.length")) === count, "Haken und wieder normal");

async function setPinned(pinned) {
  const page = await openPage("chrome://extensions/");
  await page.eval(`chrome.developerPrivate.updateExtensionConfiguration({ extensionId: "${id}", pinnedToToolbar: ${pinned} })`);
  await close(page);
}

before(async () => {
  server = createServer((request, response) => {
    const [body, headers] = pages[new URL(request.url, "http://x").pathname] ?? ["", {}];
    response.writeHead(200, { "content-type": "text/html; charset=utf-8", ...headers }).end(body);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  chrome = await startChrome([
    "-AppleLanguages", "(de)", // auf dem Mac wirkt --lang nicht
    `--host-resolver-rules=MAP * 127.0.0.1:${server.address().port}`,
    "--disable-features=HttpsUpgrades,HttpsFirstBalancedMode,HttpsFirstBalancedModeAutoEnable", // der Testserver kann nur http
  ]);
  chrome.onEvent(({ method, params }) => {
    if (method === "Runtime.exceptionThrown") problems.push(params.exceptionDetails.exception?.description);
  });
  ({ id } = await chrome.send("Extensions.loadUnpacked", { path: EXTENSION }));
  await attachWorker();
  await chrome.send("Browser.grantPermissions", { permissions: ["clipboardReadWrite"] });
});
after(async () => {
  await chrome?.close();
  server?.close();
});

test("Installation öffnet die Einrichtung", async () => {
  const page = await attachTo("setup.html");
  assert.equal(await page.eval("document.title"), "Chamalias einrichten");
  assert.equal(await page.eval("document.activeElement.id"), "domain");
  assert.equal(await tooltip(), "Chamalias einrichten");
  // Ändern gelingt nur bei Einträgen, die es gibt
  await worker.eval(`Promise.all(["change", "insert"].map((entry) => chrome.contextMenus.update(entry, {})))`);
  assert.equal(await page.eval(`document.getElementById("guide-alias").textContent`), "buchladen-k7m2x@deine-domain.de");
});

test("Einrichtung: Hilfe und Fehleingabe", async () => {
  const page = await attachTo("setup.html");
  await page.eval(`document.getElementById("help-button").click()`);
  assert.equal(await visible(page, "help"), true);
  assert.equal(await page.eval(`document.getElementById("guide-link").href`), "https://chamalias.schloti.com/de/catch-all");
  assert.equal(await page.eval(`document.getElementById("privacy").innerText`), "Beim Klick liest Chamalias die Adresse der Website. Alles bleibt auf deinem Gerät.");
  await type(page, "keine domain");
  await enter(page);
  assert.equal(await visible(page, "error"), true);
  assert.equal(await visible(page, "note"), false);
  assert.equal(await visible(page, "privacy"), true, "Datenschutz-Hinweis bleibt auch bei einem Fehler");
  assert.equal(await visible(page, "help"), false);
  assert.equal(await page.eval("document.activeElement.id"), "domain");
  assert.equal(await worker.eval("chrome.storage.local.get().then((all) => Object.keys(all).length)"), 0);
  await type(page, "https://Example.de/");
  assert.equal(await visible(page, "error"), false);
  assert.equal(await page.eval(`document.getElementById("guide-alias").textContent`), "buchladen-k7m2x@example.de");
});

test("Einrichtung: Fehler erscheint erst beim Speichern", async () => {
  const page = await attachTo("setup.html");
  await type(page, "ä");
  await wait(1200);
  assert.equal(await visible(page, "error"), false);
  await enter(page);
  assert.equal(await visible(page, "error"), true);
  await type(page, "example.de");
  assert.equal(await visible(page, "error"), false);
});

test("Einrichtung: Anpinnen wird erkannt, Verstanden schließt den Tab", async () => {
  const page = await attachTo("setup.html");
  await setPinned(false);
  await enter(page);
  await until(() => visible(page, "step-pin"), "Schritt 2");
  assert.equal(await worker.eval(`chrome.storage.local.get().then((all) => JSON.stringify(all))`), `{"domain":"example.de"}`);
  assert.equal(await tooltip(), "Alias kopieren");
  await wait(1200);
  assert.equal(await visible(page, "step-pin"), true);
  await setPinned(true);
  await until(() => visible(page, "step-ready"), "Schritt 3");
  await page.eval(`document.getElementById("finish").click()`).catch(() => {});
  await until(async () => !(await targets((t) => t.targetId === page.targetId)).length, "Tab geschlossen");
});

test("Einrichtung: schon angepinnt entfällt Schritt 2, sonst lässt er sich überspringen", async () => {
  const pinned = await openPage(`chrome-extension://${id}/setup.html`);
  await until(() => pinned.eval(`document.getElementById("domain").value === "example.de"`), "gespeicherte Domain steht im Feld");
  await enter(pinned);
  await until(() => visible(pinned, "step-ready"), "Schritt 3");
  await close(pinned);

  await setPinned(false);
  const page = await openPage(`chrome-extension://${id}/setup.html`);
  await until(() => page.eval(`document.getElementById("domain").value === "example.de"`), "gespeicherte Domain steht im Feld");
  await enter(page);
  await until(() => visible(page, "step-pin"), "Schritt 2");
  const back = async (step) => {
    await page.eval(`document.querySelector("#${step} .back").click()`);
    assert.equal(await visible(page, "step-domain"), true);
    assert.equal(await visible(page, step), false);
    assert.equal(await page.eval("document.activeElement.id + document.activeElement.value"), "domainexample.de");
  };
  await back("step-pin");
  await enter(page);
  await until(() => visible(page, "step-pin"), "wieder Schritt 2");
  await page.eval(`document.getElementById("skip").click()`);
  assert.equal(await visible(page, "step-ready"), true);
  await back("step-ready");
  await wait(700);
  assert.equal(await visible(page, "step-domain"), true, "bleibt nach Zurück stehen");
  await close(page);
  await setPinned(true);
});

test("Klick ohne Domain: Popup, Speichern kopiert den ersten Alias", async () => {
  reader = await openPage(`chrome-extension://${id}/offscreen.html`);
  await reader("Emulation.setFocusEmulationEnabled", { enabled: true });
  await setDomain(null);
  await until(async () => (await tooltip()) === "Chamalias einrichten", "Tooltip zurückgesetzt");
  const page = await openPage("http://www.buchladen.de/");
  await icons();
  await clickIcon(page);
  const popup = await attachTo("popup.html");
  assert.equal(await popup.eval(`document.getElementById("title").textContent`), "Gib deine Domain ein");
  assert.equal(await popup.eval("document.activeElement.id"), "domain");
  await type(popup, "quatsch");
  await enter(popup);
  assert.equal(await popup.eval(`document.getElementById("error").innerText.trim()`), "Ungültig. Beispiel: deine-domain.de");
  await type(popup, "example.de");
  await enter(popup);
  await until(() => visible(popup, "result"), "Ergebnis im Popup");
  const alias = await popup.eval(`document.getElementById("alias").textContent`);
  assert.match(alias, ALIAS);
  assert.equal(await clipboard(), alias);
  assert.equal(await popup.eval(`document.getElementById("result-title").textContent`), "In Zwischenablage kopiert");
  assert.equal(await tooltip(), `Kopiert: ${alias}`);
  await until(async () => (await worker.eval("icons.length")) === 2, "Icon wieder normal");
  assert.deepEqual(await icons(), ["icons/done16.png", "icons/icon16.png"]);
  await close(popup);
  await close(page);
});

for (const path of ["", "streng"])
  test(`Klick mit Domain: kopiert sofort, Haken für zwei Sekunden, Website unverändert (/${path})`, async () => {
    const page = await openPage(`http://www.buchladen.de/${path}`);
    await icons();
    const [old, before] = [await clipboard(), await source(page)];
    await clickIcon(page);
    await copied(1);
    assert.equal(await source(page), before);
    const alias = await clipboard();
    assert.match(alias, ALIAS);
    assert.notEqual(alias, old);
    assert.equal(await tooltip(), `Kopiert: ${alias}`);
    await copied();
    assert.equal(await source(page), before);
    const times = await worker.eval("icons.map(([, time]) => time)");
    assert.ok(Math.abs(times[1] - times[0] - 2000) < 150, `Dauer: ${times[1] - times[0]} ms`);
    assert.deepEqual(await icons(), ["icons/done16.png", "icons/icon16.png"]);
    await close(page);
  });

test("Mehrere schnelle Klicks", async () => {
  const page = await openPage("http://www.buchladen.de/");
  await icons();
  await Promise.all([1, 2, 3, 4, 5].map(() => clickIcon(page)));
  await copied(5);
  await wait(300);
  assert.equal(await tooltip(), `Kopiert: ${await clipboard()}`);
  await wait(2200);
  assert.deepEqual((await icons()).slice(4), ["icons/done16.png", "icons/icon16.png"]);
  await close(page);
});

test("Chromes eigene Seiten: kopiert ebenso", async () => {
  const page = await openPage("chrome://version/");
  await icons();
  const old = await clipboard();
  await clickIcon(page);
  await until(async () => (await worker.eval("icons.length")) === 2, "Haken im Icon");
  assert.notEqual(await clipboard(), old);
  assert.match(await clipboard(), /@example\.de$/);
  await close(page);
});

test("Alias einfügen", async () => {
  const page = await openPage("http://www.buchladen.de/");
  await page("Page.bringToFront");
  await icons();
  await clickIcon(page); // vergibt wie der Menüklick das Recht für diese Seite
  await copied();
  await icons();
  const old = await clipboard();

  for (const [field, focus, value] of [
    ["email", "email.focus()", "email.value"],
    ["textarea", "textarea.focus()", "textarea.value"],
    ["editable", "editable.focus()", "editable.textContent"],
    ["Shadow DOM", "host.shadowRoot.getElementById('inner').focus()", "host.shadowRoot.getElementById('inner').value"],
  ]) {
    await page.eval(`window.lastInput = null; ${focus}`);
    await chooseMenu("insert");
    const text = await until(() => page.eval(value), `Alias in ${field}`);
    assert.match(text, ALIAS, field);
    assert.ok(await page.eval("lastInput"), `${field} meldet die Eingabe`);
  }
  // An der Schreibmarke, nicht statt des ganzen Inhalts
  await page.eval(`textarea.value = "An: "; textarea.focus(); textarea.setSelectionRange(4, 4)`);
  await chooseMenu("insert");
  await until(() => page.eval("textarea.value.length > 4"), "Alias an der Schreibmarke");
  assert.match((await page.eval("textarea.value")).replace("An: ", ""), ALIAS);

  assert.equal(await clipboard(), old, "Einfügen lässt die Zwischenablage in Ruhe");
  assert.deepEqual(await icons(), []);

  // Rahmen: die Nummern verrät executeScript über seine Fehlermeldung
  const frames = await worker.eval(`chrome.tabs.query({ active: true, lastFocusedWindow: true }).then(async ([tab]) => {
    const found = {};
    for (let frameId = 1; frameId < 3000; frameId++) {
      await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [frameId] }, func: () => 1 }).then(
        () => (found.same = frameId),
        (error) => { if (!error.message.includes("No frame")) found.foreign = frameId; });
      if (found.same && found.foreign) break;
    }
    return found;
  })`);
  assert.ok(frames.same && frames.foreign, JSON.stringify(frames));

  await page.eval(`same.contentWindow.focus(); same.contentDocument.getElementById("field").focus()`);
  await chooseMenu("insert", frames.same);
  assert.match(await until(() => page.eval(`same.contentDocument.getElementById("field").value`), "Alias im eigenen Rahmen"), ALIAS);

  // Fremde Rahmen sind gesperrt: Ausweg ist das Kopieren
  await chooseMenu("insert", frames.foreign);
  await copied();
  assert.notEqual(await clipboard(), old);
  assert.match(await clipboard(), ALIAS);
  assert.deepEqual(await icons(), ["icons/done16.png", "icons/icon16.png"]);
  await close(page);
});

test("Domain ändern: speichert nur", async () => {
  const page = await openPage("http://www.buchladen.de/");
  const old = await clipboard();
  await chooseMenu("change");
  const popup = await attachTo("popup.html");
  assert.equal(await popup.eval(`document.getElementById("title").textContent`), "Domain ändern");
  assert.equal(await popup.eval(`document.getElementById("domain").value`), "example.de");
  await type(popup, "neu.example.org");
  await enter(popup);
  await until(() => visible(popup, "result"), "Ergebnis im Popup");
  assert.equal(await popup.eval(`document.getElementById("result").innerText.replace(/\\s+/g, " ").trim()`),
    "Domain geändert Neue Adressen enden auf @neu.example.org");
  assert.equal(await clipboard(), old);
  await close(popup);
  await setDomain("example.de");
  await close(page);
});

test("Alias einfügen ohne Domain: zuerst das Popup", async () => {
  await setDomain(null);
  const page = await openPage("http://www.buchladen.de/");
  await chooseMenu("insert");
  const popup = await attachTo("popup.html");
  assert.equal(await popup.eval(`document.getElementById("title").textContent`), "Gib deine Domain ein");
  await close(popup);
  await setDomain("example.de");
  await close(page);
});

test("Fehler beim Kopieren: rotes Icon", async () => {
  const page = await openPage("http://www.buchladen.de/");
  await icons();
  await worker.eval(`globalThis.sendMessage = chrome.runtime.sendMessage; chrome.runtime.sendMessage = async () => false; 1`);
  await clickIcon(page);
  await until(async () => (await worker.eval("icons.length")) === 2, "Icon wieder normal");
  assert.deepEqual(await icons(), ["icons/error16.png", "icons/icon16.png"]);
  assert.equal(await tooltip(), "Kopieren fehlgeschlagen, bitte noch einmal klicken");
  await worker.eval(`chrome.runtime.sendMessage = globalThis.sendMessage; 1`);
  await close(page);
});

test("Neustart des Service Workers", async () => {
  const page = await openPage("http://www.buchladen.de/");
  const old = await clipboard();
  const [target] = await targets((t) => t.type === "service_worker" && t.url.includes(id));
  await chrome.send("Target.closeTarget", { targetId: target.targetId });
  await until(async () => !(await targets((t) => t.targetId === target.targetId)).length, "Service Worker beendet");
  await clickIcon(page);
  await until(async () => (await clipboard()) !== old, "neuer Alias kopiert");
  assert.match(await clipboard(), ALIAS);
  await attachWorker();
  await close(page);
});

test("Unterwegs keine Fehler", () => assert.deepEqual(problems, []));
