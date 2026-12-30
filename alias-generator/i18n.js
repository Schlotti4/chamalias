// Füllt alle Elemente mit data-i18n aus _locales
export const message = chrome.i18n.getMessage;

export function translatePage() {
  document.documentElement.lang = message("language");
  for (const element of document.querySelectorAll("[data-i18n]")) element.textContent = message(element.dataset.i18n);
  for (const element of document.querySelectorAll("[data-i18n-label]"))
    element.setAttribute("aria-label", message(element.dataset.i18nLabel));
}
