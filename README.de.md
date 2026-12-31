<img src="docs/header.png" alt="Chamalias: fünf bunte Chamäleons, vier davon verkleidet, neben dem Namen" width="100%">

# Chamalias

[English](README.md) · Deutsch

Chamalias ist eine Chrome-Erweiterung, die dir für jede Website eine eigene E-Mail-Adresse mit deiner Domain gibt.

**[Chamalias im Chrome Web Store holen](https://chromewebstore.google.com/detail/pkiidigpnhpbmhdoimmmglidfeagahfo)** · [Website](https://chamalias.schloti.com/de)

## Wozu das gut ist

- **Ein Klick genügt:** Die Adresse liegt in deiner Zwischenablage, zum Beispiel `buchladen-k7m2x@deine-domain.de`.
- **Du siehst, woher Post kommt:** Schreiben dir Fremde an die Adresse aus dem Buchladen, weißt du, woher sie stammt.
- **Eine Adresse kann weg, der Rest bleibt:** Bekommt eine Adresse zu viel Spam, kannst du nur diese bei deinem Mail-Anbieter sperren.

<img src="docs/screenshot-de.png" alt="Schritt 1: Icon anklicken. Schritt 2: Adresse in das E-Mail-Feld einfügen." width="640">

## Das brauchst du

- eine eigene Domain
- einen aktiven Catch-all bei deinem Mail-Anbieter. Damit landet alles, was an deine Domain geht, in deinem Postfach, auch an Adressen, die du nie angelegt hast. [Diese Anleitung zeigt dir, wie du ihn einrichtest.](https://chamalias.schloti.com/de/catch-all)
- Chrome ab Version 127

## Installation

1. Öffne Chamalias im [Chrome Web Store](https://chromewebstore.google.com/detail/pkiidigpnhpbmhdoimmmglidfeagahfo) und füge es zu Chrome hinzu.
2. Eine Seite zum Einrichten öffnet sich. Gib deine Domain ein und klicke auf „Speichern“.
3. Falls Chamalias dich bittet, es anzupinnen, klicke in Chrome auf das Puzzleteil und dann auf die Nadel neben Chamalias.
4. Geh auf eine Website und klicke auf das Icon von Chamalias. Es zeigt kurz einen grünen Haken.
5. Füge die Adresse in das E-Mail-Feld ein. Fertig.

Du kannst auch mit der rechten Maustaste in ein Textfeld klicken und „Alias einfügen“ wählen. Um deine Domain zu ändern, klicke mit der rechten Maustaste auf das Icon und wähle „Domain ändern“.

## Datenschutz

Chamalias arbeitet offline auf deinem Gerät. Du brauchst kein Konto, und die Erweiterung enthält kein Tracking. Sie speichert nur deine Domain, nicht die erzeugten Adressen.

<details>
<summary>Wofür die Berechtigungen da sind</summary>

| Berechtigung | Wofür |
| --- | --- |
| `activeTab` | Liest die Adresse der aktuellen Website, wenn du das Icon oder den Menüeintrag anklickst |
| `clipboardWrite` | Kopiert die neue Adresse in deine Zwischenablage |
| `contextMenus` | Ergänzt „Alias einfügen“ und „Domain ändern“ im Rechtsklick-Menü |
| `offscreen` | Öffnet eine unsichtbare Hilfsseite zum Kopieren, weil das Hintergrundskript nicht auf die Zwischenablage zugreifen kann |
| `scripting` | Fügt die Adresse in das angeklickte Textfeld ein |
| `storage` | Speichert deine Domain in deinem Browser |

</details>

## Fragen und Fehler

Eröffne bitte ein [Issue auf GitHub](https://github.com/Schlotti4/chamalias/issues).

<details>
<summary>Für Entwickler</summary>

- **Starten:** Öffne `chrome://extensions`, schalte den Entwicklermodus ein, klicke auf „Entpackte Erweiterung laden“ und wähle den Ordner `alias-generator`. Es gibt keinen Build-Schritt und keine Abhängigkeiten.
- **Testen:** Führe im Hauptordner `node --test` aus. Das braucht macOS und ein installiertes Google Chrome und ist mit Node 26 geprüft.
- **Icons neu zeichnen:** Führe `node tools/icons.mjs` aus.

</details>

## Lizenz

Der Code steht unter der [MIT-Lizenz](LICENSE), mit zwei Ausnahmen:

- Die Schriftart Google Sans steht unter der [SIL Open Font License](alias-generator/fonts/OFL.txt).
- Einige Symbole in `setup.html` stammen aus den Google Material Icons und stehen unter der [Apache License 2.0](alias-generator/icons/LICENSE-material-icons.txt).
