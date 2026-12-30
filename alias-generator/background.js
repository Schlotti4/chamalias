import { createAlias } from "./alias.js";

const message = chrome.i18n.getMessage;
const icon = (name) => ({ 16: `icons/${name}16.png`, 32: `icons/${name}32.png` });

const getDomain = async () => (await chrome.storage.local.get("domain")).domain;

// ---------- Zwischenablage ----------

// Ein Service Worker hat keinen Zugriff auf die Zwischenablage,
// deshalb kopiert eine unsichtbare Hilfsseite.
let creating = null;
async function copy(text) {
  if (!(await chrome.offscreen.hasDocument())) {
    creating ??= chrome.offscreen
      .createDocument({
        url: "offscreen.html",
        reasons: ["CLIPBOARD"],
        justification: "Alias in die Zwischenablage kopieren",
      })
      .finally(() => (creating = null));
    await creating;
  }
  const ok = await chrome.runtime.sendMessage({ type: "copy", text });
  if (!ok) throw new Error("Kopieren fehlgeschlagen");
}

// ---------- Rückmeldung ----------

// Zeigt zwei Sekunden lang einen Kasten mit Haken oder Ausrufezeichen statt des Logos
let resetTimer;
async function showStatus(name, title) {
  clearTimeout(resetTimer);
  await Promise.all([chrome.action.setTitle({ title }), chrome.action.setIcon({ path: icon(name) })]);
  clearTimeout(resetTimer);
  resetTimer = setTimeout(() => chrome.action.setIcon({ path: icon("icon") }), 2000);
}

// ---------- Aktionen ----------

async function copyAlias(alias) {
  try {
    await copy(alias);
  } catch (error) {
    console.error(error);
    await showStatus("error", message("copyFailed"));
    return false;
  }
  await showStatus("done", message("tooltipCopied", alias));
  return true;
}

// Das Popup hängt nur für diesen Moment am Icon, sonst würde jeder Klick es öffnen statt zu kopieren
async function openPopup(tab) {
  await chrome.action.setPopup({ popup: "popup.html" });
  try {
    await chrome.action.openPopup({ windowId: tab.windowId });
  } catch {
    // Chrome meldet auch dann einen Fehler, wenn das Popup nur sofort wieder geschlossen wird
  } finally {
    await chrome.action.setPopup({ popup: "" });
  }
}

chrome.action.onClicked.addListener(async (tab) => {
  const domain = await getDomain();
  if (!domain) return openPopup(tab);
  await copyAlias(createAlias(tab.url, domain));
});

// Läuft in der Website und fügt wie beim normalen Einfügen an der Schreibmarke ein
function insertText(text) {
  return document.execCommand("insertText", false, text);
}

async function insertAlias(info, tab, domain) {
  const alias = createAlias(tab.url, domain);
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id, frameIds: [info.frameId] },
      func: insertText,
      args: [alias],
    });
    if (result) return;
  } catch {
    // Fremde Rahmen in der Seite sind gesperrt
  }
  // Ausweg: kopieren, dann lässt sich der Alias von Hand einfügen
  await copyAlias(alias);
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const domain = await getDomain();
  if (info.menuItemId === "insert" && domain) await insertAlias(info, tab, domain);
  else await openPopup(tab);
});

chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.type !== "first-alias") return;
  (async () => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    const alias = createAlias(tab?.url, await getDomain());
    sendResponse((await copyAlias(alias)) ? alias : null);
  })();
  return true; // Antwort folgt später
});

// ---------- Einrichtung ----------

async function updateTooltip() {
  await chrome.action.setTitle({ title: message((await getDomain()) ? "tooltipReady" : "tooltipSetup") });
}

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: "change", title: message("changeTitle"), contexts: ["action"] });
    chrome.contextMenus.create({
      id: "insert",
      title: message("menuInsert"),
      contexts: ["editable"],
      documentUrlPatterns: ["http://*/*", "https://*/*"],
    });
  });
  await updateTooltip();
  if (reason === "install") await chrome.tabs.create({ url: "setup.html" });
});
chrome.runtime.onStartup.addListener(updateTooltip);
chrome.storage.local.onChanged.addListener(updateTooltip);
