// Zeichnet alle Icons als PNG. Start im Hauptordner: node tools/icons.mjs [Farbe] [Zielordner]
// Farben: indigo-koralle (Standard), indigo-holz, smaragd, moos
import { mkdirSync, writeFileSync } from "node:fs";
import { startChrome } from "./chrome.mjs";

// Tier, Ast, Pupille
const COLORS = {
  "indigo-koralle": ["#4666ff", "#ff8f70", "#00105c"], // Indigo, Ast koralle
  "indigo-holz": ["#4a6cff", "#b98658", "#00105c"], // Indigo, Ast Holz
  smaragd: ["#119c62", "#c98a4b", "#00291a"], // Smaragd, Ast Karamell
  moos: ["#75902b", "#c98a4b", "#1f2a00"], // Moosgrün, Ast Karamell
};
// Statt des Namens geht auch eine Kurznummer
const NUMBERS = { 147: "indigo-koralle", 152: "indigo-holz", 161: "smaragd", 163: "moos" };
const color = process.argv[2] ?? "indigo-koralle";
const [animal, branch, pupil] = COLORS[NUMBERS[color] ?? color];
const line = (d, color, width) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const svg = (size, content, box = "0 0 96 96") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${box}">${content}</svg>`;

const circle = ([x, y, r], color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;

const BODY = "M30 60C31 41 41 28 56 25C60 17 67 11 75.5 8.8Q78.6 8.1 79.4 11C82 21 90 28 94 36Q95.5 39 94 42C90 50 82 54 73 54C66 61 57 64 46 64C40 64 34 63 30 60Z";
const TAIL = "M42 57C20 56 8 63 8 75.5A11.5 11.5 0 0 0 31 75.5A5.8 5.8 0 0 0 19.5 75.5";
const chameleon = ({ branchY = 83.5, branchWidth = 8, branchFrom = 41, branchTo = 91, legs = [48, 66], legWidth = 8, tail = TAIL, tailWidth = 8.5, eye = [73, 31, 9.5], iris = [75.5, 31, 4.5], legEnd = branchY - 4.5, cap = "round" } = {}) =>
  line(`M${branchFrom} ${branchY}H${branchTo}`, branch, branchWidth) +
  line(tail, animal, tailWidth) +
  legs.map((x) => line(`M${x} 58V${legEnd}`, animal, legWidth).replace("round", cap)).join("") +
  `<path d="${BODY}" fill="${animal}"/>${circle(eye, "#fff")}${circle(iris, pupil)}`;

// Leiste: Das Tier füllt die ganze Breite, höher geht es dann nicht, weil es breiter als hoch ist.
// Ast und Beine liegen auf ganzen Pixeln, sonst wirken sie blass. px rechnet Pixel in Zeichenmaße um.
const small = (size, left, right, options) => {
  const unit = (right - left) / size;
  const top = 90 - (size - size / 16) * unit; // Unterkante des Astes bei 90
  return svg(size, chameleon(options((p) => left + p * unit, (p) => top + p * unit, unit)), `${left} ${top} ${right - left} ${right - left}`);
};
const SMALL = {
  32: small(32, 3.75, 96, (x, y, unit) => ({ branchY: y(28.5), branchWidth: 3 * unit, branchFrom: x(13.5), branchTo: x(30.5), legs: [x(15.5), x(21.5)], legWidth: 3 * unit })),
  16: small(16, 5.5, 96, (x, y, unit) => ({ branchY: y(14.5), branchWidth: unit, branchFrom: x(7), branchTo: x(15.5), legs: [x(8.5), x(11.5)], legWidth: unit, legEnd: y(14), cap: "butt",
    tail: "M40 60H23C14 60 9 66 9 74C9 82 14 87 21 87C28 87 33 82 33 74", tailWidth: 7, eye: [75, 30, 11], iris: [78, 30, 6] })),
};

const BOX = "M41 4H55C83.5 4 92 12.5 92 41V55C92 83.5 83.5 92 55 92H41C12.5 92 4 83.5 4 55V41C4 12.5 12.5 4 41 4Z";
const box = (color, sign) => `<path d="${BOX}" fill="${color}"/><g transform="translate(48 48)">${line(sign, "#fff", 10.5)}</g>`;
const DONE = box("#188038", "M-18 1l13 13L19 -12.5");
const FAILED = box("#c5221f", "M0 -19v22M0 18v.1");

const files = {
  "icon16.png": SMALL[16],
  "icon32.png": SMALL[32],
  "icon48.png": svg(48, chameleon()),
  "icon128.png": svg(128, chameleon(), "-16 -16 128 128"), // Vorgabe des Stores: 16 px Rand
  "done16.png": svg(16, DONE),
  "done32.png": svg(32, DONE),
  "error16.png": svg(16, FAILED),
  "error32.png": svg(32, FAILED),
};

const folder = process.argv[3] ?? "alias-generator/icons";
mkdirSync(folder, { recursive: true });
const chrome = await startChrome();
const page = await chrome.open("about:blank");
for (const [name, source] of Object.entries(files)) {
  const data = await page.eval(`(async () => {
    const image = new Image();
    image.src = "data:image/svg+xml," + encodeURIComponent(${JSON.stringify(source)});
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, image.height);
    canvas.getContext("2d").drawImage(image, 0, 0);
    const bytes = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
    return btoa(String.fromCharCode(...bytes));
  })()`);
  writeFileSync(`${folder}/${name}`, Buffer.from(data, "base64"));
}
await chrome.close();
console.log(`${Object.keys(files).length} Icons in ${folder}`);
