// One-off migration of the existing content into the 2026 content model:
// flat `<slug>.md` files become `<collection>/<slug>/index.md` folders with
// their images next to them, and frontmatter moves to the new schemas
// (src/lib/content-schemas.ts). Uses `git mv` so file history is kept.
//
// Usage: node scripts/migrate-content.mjs
// Deleted after the migration; kept in git history for reference.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse, stringify } from "yaml";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const content = (...p) => join(root, "src/content", ...p);
const images = (file) => join(root, "public/images", file);
const git = (...args) => execFileSync("git", args, { cwd: root, stdio: "pipe" });

function read(file) {
  const raw = readFileSync(file, "utf8");
  const match = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) throw new Error(`No frontmatter in ${file}`);
  return { data: parse(match[1]) ?? {}, body: match[2].replace(/^\n+/, "") };
}

function write(file, data, body) {
  const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined && v !== null));
  const yaml = stringify(clean, { lineWidth: 0 }).trimEnd();
  writeFileSync(file, `---\n${yaml}\n---\n\n${body.trim()}\n`);
}

/** Moves `<from>.md` into `<to>/<slug>/index.md` (git mv keeps history). */
function moveEntry(fromCollection, slug, toCollection, newSlug = slug) {
  const from = content(fromCollection, `${slug}.md`);
  const dir = content(toCollection, newSlug);
  mkdirSync(dir, { recursive: true });
  const to = join(dir, "index.md");
  git("mv", from, to);
  return { file: to, dir, ...read(to) };
}

const movedImages = new Set();
/** Puts an image from public/images into an entry folder; returns its file name. */
function takeImage(publicPath, dir, preferFile) {
  if (!publicPath) return undefined;
  let file = preferFile ?? publicPath.replace(/^\/images\//, "");
  file = file.replace(/-upscaled(\.\w+)$/, "$1"); // always use the original scan
  if (!existsSync(images(file)) && !movedImages.has(file)) throw new Error(`Missing image ${file}`);
  const target = join(dir, file);
  if (movedImages.has(file)) {
    copyFileSync(join(root, ".migrated-images", file), target);
  } else {
    // Keep a copy for later uses of the same image, then move the original.
    mkdirSync(join(root, ".migrated-images"), { recursive: true });
    copyFileSync(images(file), join(root, ".migrated-images", file));
    git("mv", images(file), target);
    movedImages.add(file);
  }
  return file;
}

// ---------------------------------------------------------------- events
const clockFrom = (time) => time?.match(/(\d{1,2})[.:](\d{2})/)?.slice(1).map((n) => n.padStart(2, "0")).join(":");

for (const slug of ["arsmote-2026", "kurs-flyttet-ut"]) {
  const e = moveEntry("events", slug, "events");
  const image = takeImage(e.data.image, e.dir);
  write(e.file, {
    title: e.data.title.replace(/^Kurs: /, ""),
    date: String(e.data.date),
    startTime: clockFrom(e.data.time),
    location: e.data.location,
    image,
    imageAlt: image ? "Illustrasjon til kurset i slektsgransking" : undefined,
    published: true,
  }, e.body);
}

// Two former "events" are really news.
{
  const n = moveEntry("events", "nytt-skilt-gullberget", "news");
  const image = takeImage(n.data.image, n.dir);
  write(n.file, {
    title: n.data.title,
    date: String(n.data.date instanceof Date ? n.data.date.toISOString().slice(0, 10) : n.data.date),
    ingress: "Historielaget har satt opp et nytt informasjonsskilt ved Gullberget.",
    image,
    imageAlt: "Det nye informasjonsskiltet ved Gullberget",
    places: ["gullberget"],
    published: true,
  }, n.body);
}
{
  const n = moveEntry("events", "jubileum-2024", "news", "frosta-historielag-100-ar");
  write(n.file, {
    title: "Frosta Historielag 100 år",
    // The event had a placeholder date; 9 March 2024 is the 100th anniversary.
    date: "2024-03-09",
    ingress: "Frosta Historielag fylte 100 år i 2024, og jubileet ble markert med flere arrangementer gjennom året.",
    published: true,
  }, n.body);
}

// --------------------------------------------------------------- products
const CATEGORY = { bok: "frostabokene", "annen-bok": "div-boker", digitalt: "frostabasen", smykke: "smykker", kalender: "kalender" };
const ROMAN = { III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12, XIII: 13 };
const productAlt = (name, category) =>
  category === "smykker" ? `Smykket ${name}` : category === "frostabasen" ? `Frostabasen` : `Omslaget til ${name}`;

for (const file of readdirMd("products")) {
  const slug = file.replace(/\.md$/, "");
  const p = moveEntry("products", slug, "products");
  const category = CATEGORY[p.data.category];
  if (!category) throw new Error(`Unknown category ${p.data.category} in ${slug}`);
  const image = takeImage(p.data.image, p.dir);
  const bind = p.data.name.match(/bind ([IVX]+)$/)?.[1];
  write(p.file, {
    name: p.data.name.replace(" — ", " – "),
    category,
    price: p.data.price > 0 ? p.data.price : undefined,
    order: bind ? ROMAN[bind] : undefined,
    image,
    imageAlt: image ? productAlt(p.data.name, category) : undefined,
    published: p.data.published !== false,
  }, p.body);
}

// ----------------------------------------------------------------- photos
// Dating, places and themes only where the caption or file name says so.
const PHOTO = {
  aeresmedlemmer: { themes: ["historielaget"] },
  "anna-margrete-remmasve-1867": { themes: ["portretter"] },
  "anna-margrethe-remmasve": { themes: ["portretter"] },
  "asholmen-1914": { dateText: "før 1914", places: ["asholmen"], themes: ["landskap"] },
  "aungrenda-sykkel": { themes: ["fritid"] },
  "bat-ny-smaland": { places: ["smaland"], themes: ["sjo-og-kai"] },
  "bernt-krog": { themes: ["portretter"] },
  "biskop-peder-krog": { themes: ["portretter"] },
  "boj-kristian-pris": { themes: ["historielaget"] },
  "bygdemuseet-2011": { year: 2011, themes: ["bygninger"] },
  "epleblomstring-vagen": { places: ["vagen"], themes: ["landskap"] },
  "familie-hest": { themes: ["fritid"] },
  "frosta-kirke-for-og-na": { places: ["frosta-kirke"], themes: ["kirke"] },
  "frostakameratene-1958": { year: 1958, approx: true, themes: ["grupper-og-lag"] },
  "herredsstyret-1929": { year: 1929, yearEnd: 1931, themes: ["grupper-og-lag"] },
  "holmberget-kai": { places: ["holmberget"], themes: ["sjo-og-kai"] },
  "johan-petter-helga-krog": { themes: ["portretter"] },
  "kirka-baeri": { themes: ["kirke"] },
  "klang-1955": { year: 1955, approx: true, themes: ["grupper-og-lag"] },
  "klang-1985": { year: 1985, themes: ["grupper-og-lag"] },
  "kvinnelaget-logtun": { places: ["logtun-kirke"], themes: ["grupper-og-lag", "kirke"] },
  "kvitsandvik-1960": { year: 1960, approx: true, places: ["kvitsandvika"], themes: ["landskap"] },
  "liavatnet-1950": { year: 1950, approx: true, places: ["liavatnet"], themes: ["landskap"] },
  "logtun-kirke-kirkegard": { places: ["logtun-kirke"], themes: ["kirke"] },
  "lorents-bergitte-krog": { themes: ["portretter"] },
  "lorents-didrich-krog": { themes: ["portretter"] },
  "mostad-kai-1949": { year: 1949, places: ["mostad"], themes: ["sjo-og-kai"] },
  "neset-skole": { decade: 1950, dateText: "tidlig 1950-tall", places: ["neset-skole"], themes: ["skole"] },
  "ovre-hernes-besok": { places: ["hernes"] },
  "oyanmoen-1923": { year: 1923 },
  "paul-asbjorn-lenvik-1942": { year: 1942, themes: ["portretter"] },
  skogbrynet: { places: ["skogbrynet"], themes: ["gardsliv-og-arbeid"] },
  "smaaland-1958": { year: 1958, places: ["smaland"] },
  "varonn-1946": { year: 1946, themes: ["gardsliv-og-arbeid"] },
  vintersoldater: { themes: ["krigen"] },
};

for (const file of readdirMd("gallery")) {
  const slug = file.replace(/\.md$/, "");
  const meta = PHOTO[slug];
  if (!meta) throw new Error(`No photo metadata for ${slug}`);
  const g = moveEntry("gallery", slug, "photos");
  const image = takeImage(g.data.src, g.dir);
  const title = (g.data.caption || g.data.alt).replace(" — ", " – ");
  // Alt text: the old alt when it says more than nothing; otherwise the title.
  const alt = g.data.alt && g.data.alt.length > 12 ? g.data.alt : title;
  write(g.file, { title, image, alt, ...meta, published: true }, g.body);
}

// ------------------------------------------------------------------ pages
const HONORARY = ["arnt-stavset", "bjorn-olav-juberg", "finn-karlsen", "kristian-risan", "peder-ohlen", "roar-lindgaard"];
for (const slug of HONORARY) {
  const p = moveEntry("pages", slug, "pages");
  const body = p.body.replace(/^Begrunnelse for æresmedlemskapet\s*\n/, "## Begrunnelse for æresmedlemskapet\n\n");
  write(p.file, {
    title: p.data.title.replace(/^Æresmedlem:\s*/, ""),
    section: "om-oss",
    kind: "aeresmedlem",
    appointed: "2024-03-16",
    published: true,
  }, body);
}

{
  const p = moveEntry("pages", "amund", "pages");
  const body = p.body.replace(/\n*<div[\s\S]*<\/div>\s*$/, "");
  write(p.file, {
    title: "Amund Nilssen på årsmøtet 2021",
    ingress: "Amund Nilssen holdt et innlegg på årsmøtet i Frosta Historielag i 2021, med refleksjoner og historier fra Frosta.",
    section: "historie",
    date: "2021",
    youtube: { id: "-ND4lBDfmyU", title: "Innlegg Amund Nilssen årsmøte Frosta Historielag 2021" },
    published: true,
  }, body.replace(/^Amund Nilssen holdt et innlegg[^\n]*\n*/, ""));
}

{
  const p = moveEntry("pages", "juleminner", "pages");
  write(p.file, { title: p.data.title, section: "historie", date: String(p.data.date), published: true }, p.body);
}

for (const [slug, newSlug, title] of [
  ["heder-og-aere", "heder-og-aere", "Heder og ære"],
  ["informasjon", "historielaget-100-ar", "Historielaget gjennom 100 år"],
  ["jubileumsmarkering", "jubileumsmarkering", "Jubileumsmarkeringen 16. mars 2024"],
  ["ordforerens-tale", "ordforerens-tale", "Ordførerens tale til jubilanten"],
]) {
  const p = moveEntry("pages", slug, "pages", newSlug);
  write(p.file, { title, section: "om-oss", date: String(p.data.date), published: true }, p.body);
}

console.log(`Migrated. Images moved: ${movedImages.size}. Remove .migrated-images/ after checking.`);

function readdirMd(collection) {
  return execFileSync("ls", [content(collection)], { encoding: "utf8" })
    .split("\n")
    .filter((f) => f.endsWith(".md"));
}
