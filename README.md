# Chamalias

Chrome-Erweiterung, die für jede Website eine eigene E-Mail-Adresse erzeugt.

- Ein Klick auf das Icon kopiert eine neue Adresse für die aktuelle Website, zum Beispiel `buchladen-k7m2x@deine-domain.de`.
- Ein Rechtsklick in ein Textfeld und „Alias einfügen“ fügt sie direkt ein.

Voraussetzung ist eine eigene Domain mit aktivem Catch-all. Damit landen alle Mails an diese Domain in einem Postfach, auch an Adressen, die nie angelegt wurden. Einschalten lässt sich das beim Mail-Anbieter, [hier Schritt für Schritt](https://chamalias.schloti.com/catch-all).

Die Erweiterung arbeitet lokal im Browser, ohne Konto und ohne Tracking. Gespeichert wird nur die eigene Domain. Erzeugte Adressen speichert sie nicht.

## Installieren

Benötigt Chrome ab Version 127.

1. Dieses Repository herunterladen.
2. In Chrome `chrome://extensions` öffnen.
3. Oben rechts den Entwicklermodus einschalten.
4. „Entpackte Erweiterung laden“ anklicken und den Ordner `alias-generator` auswählen.

## Berechtigungen

| Berechtigung | Wofür |
| --- | --- |
| `activeTab` | Adresse der aktuellen Website lesen, wenn das Icon oder der Menüeintrag angeklickt wird |
| `clipboardWrite` | Adresse in die Zwischenablage kopieren |
| `contextMenus` | Einträge „Alias einfügen“ und „Domain ändern“ im Rechtsklick-Menü |
| `offscreen` | Unsichtbare Hilfsseite zum Kopieren, weil der Service Worker keinen Zugriff auf die Zwischenablage hat |
| `scripting` | Adresse in das angeklickte Textfeld einfügen |
| `storage` | Eigene Domain lokal speichern |

## Tests

Benötigt Node.js und Google Chrome auf macOS. Im Hauptordner starten:

```
node --test
```

## Lizenz

Der Code steht unter der [MIT-Lizenz](LICENSE).

Ausgenommen ist die mitgelieferte Schriftart Google Sans. Sie steht unter der SIL Open Font License, siehe [`alias-generator/fonts/OFL.txt`](alias-generator/fonts/OFL.txt).
