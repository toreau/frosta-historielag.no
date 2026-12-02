// One-off generator for the logo asset, favicon set and default share image.
//
// Usage: node scripts/make-icons.mjs [path/to/traced-logo.svg]
//
// - With a traced logo (potrace output, fill="currentColor"), it writes the
//   minified src/assets/logo.svg used as a CSS mask in the header.
// - It always (re)writes public/favicon.svg, favicon.ico, apple-touch-icon.png,
//   icon-192.png, icon-512.png, icon-maskable-512.png and og-default.png.
//
// The outputs are committed; nothing here runs during the build.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pub = (file) => join(root, "public", file);

const FOREST = "#2f402a";
const PAPER = "#f4efe6";
const INK = "#1e1b17";

// Three standing stones on a ground line — the motif from the logo drawing,
// simplified so it still reads at 16 px.
const stones = (fill) => `
  <path fill="${fill}" d="M14 50C14 40 15 31 19 27c3-2 6 1 6 7l1 16z"/>
  <path fill="${fill}" d="M28 50c0-14 1-30 5-38 3-3 6 1 6 10l1 28z"/>
  <path fill="${fill}" d="M43 50c0-8 2-14 5-15s4 3 4 8v7z"/>
  <rect fill="${fill}" x="10" y="50" width="44" height="3" rx="1.5"/>`;

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${FOREST}"/>${stones(PAPER)}</svg>\n`;
// Full-bleed square (iOS and maskable icons apply their own rounding).
const square = (scale) => {
  const offset = (64 - 64 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${FOREST}"/><g transform="translate(${offset} ${offset}) scale(${scale})">${stones(PAPER)}</g></svg>`;
};

const png = (svg, size) => sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();

// Minimal ICO container holding one PNG image.
function ico(pngBuffer, size) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // image count
  const entry = Buffer.alloc(16);
  entry.writeUInt8(size >= 256 ? 0 : size, 0);
  entry.writeUInt8(size >= 256 ? 0 : size, 1);
  entry.writeUInt8(0, 2); // palette
  entry.writeUInt8(0, 3); // reserved
  entry.writeUInt16LE(1, 4); // colour planes
  entry.writeUInt16LE(32, 6); // bits per pixel
  entry.writeUInt32LE(pngBuffer.length, 8);
  entry.writeUInt32LE(header.length + entry.length, 12);
  return Buffer.concat([header, entry, pngBuffer]);
}

const traced = process.argv[2];
let logo = null;
if (traced) {
  logo = readFileSync(traced, "utf8")
    .replace(/-?\d+\.\d+/g, (n) => String(Math.round(parseFloat(n) * 10) / 10))
    .replace(/,\s+/g, ",")
    .replace(/\s+([MCLZ])/g, "$1")
    .replace(/([MCLZ])\s+/g, "$1")
    .replace(/\s{2,}/g, " ")
    .replace(/>\s+</g, "><")
    .replace(/ version="1.1"/, "");
  writeFileSync(join(root, "src/assets/logo.svg"), logo + "\n");
  console.log(`src/assets/logo.svg: ${logo.length} bytes`);
} else {
  logo = readFileSync(join(root, "src/assets/logo.svg"), "utf8");
}

writeFileSync(pub("favicon.svg"), favicon);
writeFileSync(pub("favicon.ico"), ico(await png(favicon, 48), 48));
writeFileSync(pub("apple-touch-icon.png"), await png(square(0.86), 180));
writeFileSync(pub("icon-192.png"), await png(square(0.86), 192));
writeFileSync(pub("icon-512.png"), await png(square(0.86), 512));
// Maskable: keep the mark inside the 80 % safe zone.
writeFileSync(pub("icon-maskable-512.png"), await png(square(0.66), 512));

// Default share image (1200×630): the logo in ink on paper.
const logoInk = logo.replace(/currentColor/g, INK);
const logoPng = await sharp(Buffer.from(logoInk)).resize(860).png().toBuffer();
const og = await sharp({
  create: { width: 1200, height: 630, channels: 3, background: PAPER },
})
  .composite([
    { input: logoPng, top: 150, left: 170 },
    {
      input: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect x="170" y="470" width="860" height="2" fill="${INK}" opacity="0.25"/><rect x="0" y="600" width="1200" height="30" fill="${FOREST}"/></svg>`
      ),
      top: 0,
      left: 0,
    },
  ])
  .png({ compressionLevel: 9 })
  .toBuffer();
writeFileSync(pub("og-default.png"), og);

console.log("Wrote favicon.svg/.ico, apple-touch-icon, icon-192/512, maskable, og-default.png");
