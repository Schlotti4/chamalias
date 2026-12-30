// Baut aus der Adresse einer Website einen Alias, z. B. netflix-k7m2x@deine-domain.de

const RANDOM_LENGTH = 5;

// 32 Zeichen ohne l, o, 0 und 1: nichts wird verwechselt, und b % 32 bleibt gleichverteilt
const CHARS = "abcdefghijkmnpqrstuvwxyz23456789";

// Zweiteilige Länderendungen wie .co.uk, bei denen der Name eine Stelle weiter links steht
const SECOND_LEVEL = new Set("ac co com edu gob gouv gov gub gv mil net org".split(" "));
const SECOND_LEVEL_BY_COUNTRY = {
  at: "or",
  cr: "fi go or sa",
  es: "nom",
  fr: "asso nom",
  id: "biz desa go my or sch web",
  il: "idf k12 muni",
  in: "firm gen ind nic res",
  jp: "ad ed go gr lg ne or",
  ke: "go ne or",
  kr: "go ne or pe re",
  nz: "geek gen govt iwi kiwi maori school",
  th: "go in mi or",
  tr: "bel biz gen info k12 name pol web",
  tw: "idv",
  uk: "ltd me nhs plc police sch",
  za: "law nom school web",
};

// Dienste, bei denen jede Subdomain eine eigene Website ist
const PLATFORMS = new Set([
  "azurewebsites.net", "blogspot.com", "cloudfront.net", "firebaseapp.com", "fly.dev", "github.io",
  "gitlab.io", "herokuapp.com", "lovable.app", "myfritz.net", "myshopify.com", "netlify.app",
  "ngrok-free.app", "onrender.com", "pages.dev", "replit.app", "streamlit.app", "synology.me",
  "trycloudflare.com", "vercel.app", "web.app", "webflow.io", "wixsite.com", "workers.dev",
]);

function hasTwoPartEnding(second, last) {
  if (PLATFORMS.has(`${second}.${last}`)) return true;
  if (last.length !== 2) return false;
  return SECOND_LEVEL.has(second) || (SECOND_LEVEL_BY_COUNTRY[last] ?? "").split(" ").includes(second);
}

// Umlautdomains stehen in der Adresse als Punycode (RFC 3492): xn--mller-kva -> müller
function decodePunycode(label) {
  if (!label.startsWith("xn--")) return label;
  const input = label.slice(4);
  const split = input.lastIndexOf("-");
  const output = split > 0 ? [...input.slice(0, split)] : [];
  let n = 128;
  let i = 0;
  let bias = 72;
  for (let pos = split > 0 ? split + 1 : 0; pos < input.length; ) {
    const start = i;
    for (let weight = 1, k = 36; ; k += 36) {
      const code = input.charCodeAt(pos++);
      const digit = code >= 97 ? code - 97 : code - 22; // a-z = 0-25, 0-9 = 26-35
      if (!(digit >= 0 && digit < 36)) return ""; // beschädigt
      i += digit * weight;
      const threshold = Math.min(Math.max(k - bias, 1), 26);
      if (digit < threshold) break;
      weight *= 36 - threshold;
    }
    const length = output.length + 1;
    let delta = start === 0 ? Math.floor((i - start) / 700) : (i - start) >> 1;
    delta += Math.floor(delta / length);
    let k = 0;
    for (; delta > 455; k += 36) delta = Math.floor(delta / 35);
    bias = k + Math.floor((36 * delta) / (delta + 38));
    n += Math.floor(i / length);
    i %= length;
    if (n > 0x10ffff) return "";
    output.splice(i++, 0, String.fromCodePoint(n));
  }
  return output.join("");
}

// Vor dem @ sind nur a-z, 0-9 und Bindestriche überall erlaubt
function toAscii(text) {
  return text
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[^a-z0-9-]/g, "");
}

// https://www.netflix.com/login -> netflix
export function siteName(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return "alias"; // Auf internen Chrome-Seiten ist keine Adresse bekannt
  }
  if (!/^https?:$/.test(parsed.protocol)) return "alias";

  const host = parsed.hostname;
  if (host.startsWith("[") || /^[\d.]+$/.test(host)) return "alias"; // IP-Adresse

  const parts = host.split(".").filter(Boolean);
  if (parts.length > 1 && parts[0] === "www") parts.shift();
  const ending = parts.length > 2 && hasTwoPartEnding(parts.at(-2), parts.at(-1)) ? 2 : 1;
  const name = parts[Math.max(parts.length - 1 - ending, 0)] ?? "";

  return toAscii(decodePunycode(name)).slice(0, 40).replace(/^-+|-+$/g, "") || "alias";
}

function randomPart() {
  const bytes = crypto.getRandomValues(new Uint8Array(RANDOM_LENGTH));
  return Array.from(bytes, (b) => CHARS[b % CHARS.length]).join("");
}

export function createAlias(url, domain) {
  return `${siteName(url)}-${randomPart()}@${domain}`;
}

// Macht aus einer Eingabe wie "https://www.Deine-Domain.de/" die reine Domain.
// Ungültige Eingaben ergeben "".
export function normalizeDomain(input) {
  const text = input
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, "")
    .replace(/[/?#].*$/, "")
    .replace(/^.*@/, "");
  let host;
  try {
    host = new URL(`http://${text}`).hostname.replace(/\.$/, "").replace(/^www\.(?=.*\.)/, "");
  } catch {
    return "";
  }
  const label = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
  const valid = new RegExp(`^(?:${label}\\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$`);
  return host.length <= 190 && valid.test(host) ? host : "";
}
