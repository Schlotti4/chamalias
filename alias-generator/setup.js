import { normalizeDomain } from "./alias.js";
import { message, translatePage } from "./i18n.js";

const $ = (id) => document.getElementById(id);
const input = $("domain");
let pinTimer;
let typingTimer;
const example = `${message("exampleSite")}-k7m2x@`;

translatePage();
document.title = message("tooltipSetup");
input.placeholder = message("domainPlaceholder");
input.setAttribute("aria-label", message("domainLabel"));
$("example").textContent = example;
$("paste-key").textContent = navigator.platform.startsWith("Mac") ? "⌘" : message("guidePaste");

// Die Anleitung zeigt schon beim Tippen die eigene Domain
function showExample() {
  $("guide-alias").textContent = example + (normalizeDomain(input.value) || message("domainPlaceholder"));
}

function showError(visible) {
  $("error").hidden = !visible;
  $("note").hidden = visible;
  input.parentElement.classList.toggle("invalid", visible);
  input.setAttribute("aria-invalid", visible);
  if (visible) showHelp(false);
}

function showHelp(visible) {
  $("help").hidden = !visible;
  $("help-button").setAttribute("aria-expanded", visible);
}

function showStep(name) {
  for (const section of document.querySelectorAll("section")) section.hidden = section.id !== `step-${name}`;
  $(`step-${name}`).querySelector("h1").focus();
}

// Zurück zur Eingabe, die gespeicherte Domain steht noch im Feld
function goBack() {
  clearInterval(pinTimer);
  showStep("domain");
  input.focus();
}

const isPinned = async () => (await chrome.action.getUserSettings()).isOnToolbar;

async function waitForPin() {
  if (await isPinned()) return showStep("ready");
  showStep("pin");
  clearInterval(pinTimer);
  pinTimer = setInterval(async () => {
    const pinned = await isPinned();
    if ($("step-pin").hidden) clearInterval(pinTimer);
    else if (pinned) {
      clearInterval(pinTimer);
      showStep("ready");
    }
  }, 500);
}

input.addEventListener("input", () => {
  showError(false);
  showExample();
  // Nach einer kurzen Tipppause gleich melden, wenn die Domain so nicht stimmt
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => showError(input.value.trim() !== "" && !normalizeDomain(input.value)), 800);
});
$("help-button").addEventListener("click", () => showHelp($("help").hidden));
$("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  clearTimeout(typingTimer);
  const domain = normalizeDomain(input.value);
  if (!domain) {
    showError(true);
    input.focus();
    return;
  }
  await chrome.storage.local.set({ domain });
  await waitForPin();
});
for (const button of document.querySelectorAll(".back")) button.addEventListener("click", goBack);
$("skip").addEventListener("click", () => showStep("ready"));
$("finish").addEventListener("click", async () => chrome.tabs.remove((await chrome.tabs.getCurrent()).id));

input.value = (await chrome.storage.local.get("domain")).domain ?? "";
showExample();
input.focus();
