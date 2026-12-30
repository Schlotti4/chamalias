import { normalizeDomain } from "./alias.js";
import { message, translatePage } from "./i18n.js";

const $ = (id) => document.getElementById(id);
const input = $("domain");
const { domain: savedDomain } = await chrome.storage.local.get("domain");
const firstStart = !savedDomain;

translatePage();
$("title").textContent = message(firstStart ? "setupTitle" : "changeTitle");
$("text").textContent = message(firstStart ? "popupText" : "changeText");
input.placeholder = message("domainPlaceholder");
input.setAttribute("aria-label", message("domainLabel"));
input.value = savedDomain ?? "";
input.select();
input.focus();

function showError(text) {
  $("error").textContent = text;
  $("error").hidden = !text;
  const invalid = text === message("invalidDomain");
  input.parentElement.classList.toggle("invalid", invalid);
  input.setAttribute("aria-invalid", invalid);
}

function showResult(title, text, alias = "") {
  $("form").hidden = true;
  $("result-title").textContent = title;
  $("result-text").textContent = text;
  $("alias").textContent = alias;
  $("alias").hidden = !alias;
  $("result").hidden = false;
}

input.addEventListener("input", () => showError(""));
$("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const domain = normalizeDomain(input.value);
  if (!domain) {
    showError(message("invalidDomain"));
    input.focus();
    return;
  }
  await chrome.storage.local.set({ domain });
  if (!firstStart) return showResult(message("changedTitle"), message("changedText", domain));

  // Beim ersten Mal gleich den ersten Alias kopieren
  const alias = await chrome.runtime.sendMessage({ type: "first-alias" });
  if (alias) showResult(message("copied"), message("copiedText"), alias);
  else showError(message("copyFailed"));
});
