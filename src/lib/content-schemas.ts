/**
 * Content schemas, shared by src/content.config.ts, the CMS config and the
 * test suite. No `astro:content` import here: Astro passes in its `image()`
 * helper, and tests pass a stub, so the same rules run everywhere.
 */
import { z } from "astro/zod";
import { WIKIPEDIA_URL } from "./wikipedia";

/** Astro's `image()` helper (or a stand-in that accepts a file name). */
export type ImageHelper = () => z.ZodType;

// The CMS can save empty optional fields as "" or null; treat both as absent.
const blank = (value: unknown) => (value === "" || value === null ? undefined : value);
const opt = <T extends z.ZodType>(schema: T) => z.preprocess(blank, schema.optional());
const list = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" || value === null ? [] : value), z.array(schema).default([]));

/**
 * Free text. Sveltia writes strings without quotes, so a field typed as
 * 1955-06-17 reaches Astro as a YAML timestamp (a Date); give back the text.
 */
export function asText(value: unknown): unknown {
  if (!(value instanceof Date)) return value;
  const iso = value.toISOString();
  return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : iso.slice(0, 19).replace("T", " ");
}
const text = (schema: z.ZodString = z.string()) => z.preprocess(asText, schema);

/** YAML dates arrive as Date objects or strings; store them as `YYYY-MM-DD`. */
export const isoDate = z
  .union([z.date(), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Dato må ha formen ÅÅÅÅ-MM-DD")])
  .transform((value) => (typeof value === "string" ? value : value.toISOString().slice(0, 10)));

/** «18:00» (also accepts «18.00»). */
const clock = z
  .string()
  .regex(/^([01]\d|2[0-3])[:.][0-5]\d$/, "Klokkeslett må ha formen TT:MM")
  .transform((value) => value.replace(".", ":"));

/** Entry ids used for cross-references (lowercase ASCII, hyphens). */
export const slugId = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Ugyldig id");

const published = z.boolean().default(true);
/** A Wikipedia article whose text is shown with the entry (fetched by `npm run wikipedia`). */
const wikipedia = opt(
  z.string().trim().regex(WIKIPEDIA_URL, "Lim inn lenken til en artikkel på no.wikipedia.org eller nn.wikipedia.org")
);
const order = z.number().int().default(100);

/** Frosta's bounding box, generously: catches swapped or mistyped coordinates. */
const FROSTA = { minLat: 63.45, maxLat: 63.75, minLon: 10.4, maxLon: 11.1 };

/** A map point as saved by the CMS map field: a GeoJSON Point string. */
const point = z.string().transform((value, ctx) => {
  try {
    const geo = JSON.parse(value);
    const [lon, lat] = geo?.coordinates ?? [];
    if (geo?.type === "Point" && typeof lat === "number" && typeof lon === "number") {
      if (lat < FROSTA.minLat || lat > FROSTA.maxLat || lon < FROSTA.minLon || lon > FROSTA.maxLon) {
        ctx.addIssue({ code: "custom", message: "Kartpunktet ligger utenfor Frosta" });
        return z.NEVER;
      }
      return { lat, lon };
    }
  } catch {
    // fall through
  }
  ctx.addIssue({ code: "custom", message: "Ugyldig kartpunkt (forventet GeoJSON Point)" });
  return z.NEVER;
});

// ---------- Vocabularies ----------

export const SECTIONS = ["historie", "om-oss", "landing"] as const;
export const ABOUT_KINDS = ["side", "aeresmedlem"] as const;

/** Fixed pages whose text lives in the `pages` collection (section: landing). */
export const LANDING_PAGES = [
  "forside",
  "historie",
  "bildearkiv",
  "aktuelt",
  "slekt",
  "produkter",
  "om-oss",
  "bli-medlem",
  "personvern",
] as const;

export const THEMES = {
  portretter: "Portretter",
  "grupper-og-lag": "Grupper og lag",
  "gardsliv-og-arbeid": "Gårdsliv og arbeid",
  "sjo-og-kai": "Sjø og kai",
  landskap: "Landskap",
  kirke: "Kirke",
  skole: "Skole",
  bygninger: "Bygninger",
  fritid: "Fritid",
  krigen: "Krigen",
  historielaget: "Historielaget",
} as const;
export type ThemeId = keyof typeof THEMES;
const THEME_IDS = Object.keys(THEMES) as [ThemeId, ...ThemeId[]];

export const PLACE_TYPES = {
  kulturminne: "Kulturminne",
  kirke: "Kirke",
  gard: "Gård",
  grend: "Grend",
  kai: "Kai og havn",
  skole: "Skole",
  natur: "Natur",
  bygning: "Bygning",
  annet: "Annet",
} as const;
const PLACE_TYPE_IDS = Object.keys(PLACE_TYPES) as [keyof typeof PLACE_TYPES, ...(keyof typeof PLACE_TYPES)[]];

// ---------- Shared field groups ----------

const media = <I extends ImageHelper>(image: I) => ({
  image: opt(image() as ReturnType<I>),
  imageAlt: opt(text(z.string().min(3))),
  imageCaption: opt(text()),
  imageCredit: opt(text()),
});

/** An image needs a text alternative for screen readers. */
function requireAlt(data: { image?: unknown; imageAlt?: string }, ctx: z.RefinementCtx) {
  if (data.image && !data.imageAlt) {
    ctx.addIssue({
      code: "custom",
      path: ["imageAlt"],
      message: "Bildet mangler alternativ tekst (imageAlt)",
    });
  }
}

// ---------- Collections ----------

export const pages = <I extends ImageHelper>(image: I) =>
  z
    .object({
      title: text(z.string().min(2)),
      ingress: opt(text()),
      section: z.enum(SECTIONS),
      kind: z.enum(ABOUT_KINDS).default("side"),
      /** Date an honorary member was appointed. */
      appointed: opt(isoDate),
      /** Loose date for articles: «2021», «2023-12» or a full date. */
      date: opt(z.union([isoDate, z.string().regex(/^\d{4}(-\d{2})?$/)])),
      order,
      ...media(image),
      youtube: opt(z.object({ id: z.string().regex(/^[\w-]{11}$/), title: text() })),
      facts: list(z.object({ value: text(), label: text() })),
      places: list(slugId),
      wikipedia,
      published,
    })
    .superRefine(requireAlt);

export const news = <I extends ImageHelper>(image: I) =>
  z
    .object({
      title: text(z.string().min(2)),
      date: isoDate,
      ingress: text(z.string().min(10).max(400)),
      ...media(image),
      places: list(slugId),
      published,
    })
    .superRefine(requireAlt);

export const events = <I extends ImageHelper>(image: I) =>
  z
    .object({
      title: text(z.string().min(2)),
      date: isoDate,
      endDate: opt(isoDate),
      startTime: opt(clock),
      endTime: opt(clock),
      location: opt(text()),
      place: opt(slugId),
      ingress: opt(text(z.string().max(400))),
      ...media(image),
      published,
    })
    .superRefine(requireAlt)
    .superRefine((data, ctx) => {
      // An end date before the start would also file the event as past at once.
      if (data.endDate && data.endDate < data.date) {
        ctx.addIssue({ code: "custom", path: ["endDate"], message: "Sluttdatoen kan ikke være før startdatoen" });
      }
    });

export const photos = <I extends ImageHelper>(image: I) =>
  z
    .object({
      title: text(z.string().min(2)),
      image: image() as ReturnType<I>,
      alt: text(z.string().min(3)),
      year: opt(z.number().int().min(1800).max(2100)),
      yearEnd: opt(z.number().int().min(1800).max(2100)),
      approx: z.boolean().default(false),
      /** Set when only the decade is known (otherwise derived from `year`). */
      decade: opt(z.number().int().multipleOf(10)),
      /** Free-text dating shown as is, e.g. «før 1914», «tidlig 1950-tall». */
      dateText: opt(text()),
      places: list(slugId),
      themes: list(z.enum(THEME_IDS)),
      photographer: opt(text()),
      source: opt(text()),
      /** Candidates for «Månedens bilde» on the front page. */
      featured: z.boolean().default(false),
      order,
      published,
    })
    .transform((data) => ({
      ...data,
      decade: data.decade ?? (data.year ? Math.floor(data.year / 10) * 10 : undefined),
    }));

export const places = <I extends ImageHelper>(image: I) =>
  z
    .object({
      name: text(z.string().min(2)),
      subtitle: opt(text()),
      type: z.enum(PLACE_TYPE_IDS),
      location: opt(point),
      /** Where the coordinate comes from (e.g. Kartverket stedsnavn). */
      locationSource: opt(text()),
      showOnMap: z.boolean().default(false),
      period: opt(text()),
      summary: opt(text(z.string().max(320))),
      ...media(image),
      wikipedia,
      order,
      published,
    })
    .superRefine(requireAlt)
    .superRefine((data, ctx) => {
      if (data.showOnMap && !data.location) {
        ctx.addIssue({ code: "custom", path: ["location"], message: "Steder som vises på kartet må ha et kartpunkt" });
      }
    });

export const timeline = <I extends ImageHelper>(image: I) =>
  z
    .object({
      /** Negative years are before Christ. */
      year: z.number().int().min(-10000).max(2100),
      yearEnd: opt(z.number().int().min(-10000).max(2100)),
      approx: z.boolean().default(false),
      /** Overrides the generated year label, e.g. «1500-tallet». */
      label: opt(text()),
      title: text(z.string().min(2)),
      place: opt(slugId),
      link: opt(z.string().regex(/^\//, "Lenken må starte med /")),
      /** Every fact cites where it comes from. */
      source: text(z.string().min(3)),
      ...media(image),
      published,
    })
    .superRefine(requireAlt);

export const productCategories = <I extends ImageHelper>(image: I) =>
  z
    .object({
      title: text(z.string().min(2)),
      ingress: text(z.string().min(10)),
      order,
      ...media(image),
      offers: list(z.object({ label: text(), price: z.number().int().positive() })),
      orderSubject: opt(text()),
    })
    .superRefine(requireAlt);

export const products = <I extends ImageHelper>(image: I) =>
  z
    .object({
      name: text(z.string().min(2)),
      category: slugId,
      /** Whole kroner; leave out for «Pris på forespørsel». */
      price: opt(z.number().int().positive()),
      order,
      ...media(image),
      published,
    })
    .superRefine(requireAlt);

export const reports = () =>
  z.object({
    title: text(z.string().min(2)),
    year: z.number().int().min(1924).max(2100),
    meetingDate: opt(isoDate),
    published,
  });
