<img src="docs/header.png" alt="Chamalias: five colorful chameleons, four of them in disguise, next to the name" width="100%">

# Chamalias

English · [Deutsch](README.de.md)

Chamalias is a Chrome extension that gives you a separate email address for every website, on your own domain.

**[Get Chamalias from the Chrome Web Store](https://chromewebstore.google.com/detail/pkiidigpnhpbmhdoimmmglidfeagahfo)** · [Website](https://chamalias.schloti.com/en)

## Why

- **One click:** The address is on your clipboard, for example `bookshop-k7m2x@your-domain.com`.
- **You see where mail comes from:** If strangers write to the address you gave the bookshop, you know where they got it.
- **One address can go, the rest stay:** If an address gets too much spam, you can block just that one with your email provider.

<img src="docs/screenshot-en.png" alt="Step 1: Click the icon. Step 2: Paste the address into the email field." width="640">

## What you need

- your own domain
- an active catch-all with your email provider. It delivers everything sent to your domain to your inbox, even to addresses you never created. [This guide shows you how to set it up.](https://chamalias.schloti.com/en/catch-all)
- Chrome 127 or newer

## Installation

1. Open Chamalias in the [Chrome Web Store](https://chromewebstore.google.com/detail/pkiidigpnhpbmhdoimmmglidfeagahfo) and add it to Chrome.
2. A setup page opens. Enter your domain and click "Save".
3. If Chamalias asks you to pin it, click the puzzle piece in Chrome, then the pin next to Chamalias.
4. Go to any website and click the Chamalias icon. It briefly shows a green check mark.
5. Paste the address into the email field. Done.

You can also right-click a text field and choose "Insert alias". To change your domain, right-click the icon and choose "Change domain".

## Privacy

Chamalias works offline on your device. You need no account, and the extension contains no tracking. It stores only your domain, not the addresses you create.

<details>
<summary>What the permissions are for</summary>

| Permission | What it is for |
| --- | --- |
| `activeTab` | Reads the address of the current website when you click the icon or the menu entry |
| `clipboardWrite` | Copies the new address to your clipboard |
| `contextMenus` | Adds "Insert alias" and "Change domain" to the right-click menu |
| `offscreen` | Opens an invisible helper page for copying, because the background script cannot access the clipboard |
| `scripting` | Inserts the address into the text field you clicked |
| `storage` | Stores your domain in your browser |

</details>

## Questions and bugs

Please open an [issue on GitHub](https://github.com/Schlotti4/chamalias/issues).

<details>
<summary>For developers</summary>

- **Run it:** Open `chrome://extensions`, turn on developer mode, click "Load unpacked" and select the folder `alias-generator`. There is no build step and there are no dependencies.
- **Test it:** Run `node --test` in the main folder. This needs macOS and an installed Google Chrome, and is verified with Node 26.
- **Redraw the icons:** Run `node tools/icons.mjs`.

</details>

## License

The code is available under the [MIT License](LICENSE), with two exceptions:

- The font Google Sans is under the [SIL Open Font License](alias-generator/fonts/OFL.txt).
- Some symbols in `setup.html` come from Google Material Icons and are under the [Apache License 2.0](alias-generator/icons/LICENSE-material-icons.txt).
