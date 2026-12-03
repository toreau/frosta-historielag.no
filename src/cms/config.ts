/**
 * Sveltia CMS configuration, served as /admin/config.json.
 *
 * Generated from code so the vocabularies (themes, place types, sections)
 * and the site URL have a single source, and so tests can check that every
 * CMS field exists in the matching content schema (tests/unit/cms.test.ts).
 *
 * Saves are committed straight to `main` (publish_mode: simple). That needs
 * the editors' GitHub role on the `main-protection` ruleset bypass list; see
 * docs/cms-oppsett.md.
 */
import { ABOUT_KINDS, PLACE_TYPES, THEMES } from "../lib/content-schemas";
import { WIKIPEDIA_URL } from "../lib/wikipedia";

export const REPO = "toreau/frosta-historielag.no";

type Field = Record<string, unknown> & { name: string; label: string; widget: string };
export interface Collection {
  name: string;
  label: string;
  folder: string;
  fields: Field[];
  [option: string]: unknown;
}

const options = (map: Record<string, string>) => Object.entries(map).map(([value, label]) => ({ value, label }));

// ---------- Reusable fields ----------

// Limits mirror the content schemas, so the CMS stops a save the build would
// reject (a failed build keeps the old site and blocks every later save).
const title = (label = "Tittel"): Field => ({ name: "title", label, widget: "string", minlength: 2 });
const ingress = (required = false, hint?: string, limits: { minlength?: number; maxlength?: number } = {}): Field => ({
  name: "ingress",
  label: "Ingress",
  widget: "text",
  required,
  hint: hint ?? "Kort innledning som vises øverst og i lister (1–2 setninger).",
  ...limits,
});
const LOOSE_DATE = ["^\\d{4}(-\\d{2}(-\\d{2})?)?$", "Skriv året (2023), måneden (2023-12) eller datoen (2023-12-24)"];
const date = (name: string, label: string, required = true): Field => ({
  name,
  label,
  widget: "datetime",
  type: "date",
  format: "YYYY-MM-DD",
  required,
});
const published: Field = {
  name: "published",
  label: "Publisert",
  widget: "boolean",
  default: true,
  hint: "Slå av for å skjule oppføringen fra nettsiden uten å slette den.",
};
const order: Field = {
  name: "order",
  label: "Rekkefølge",
  widget: "number",
  value_type: "int",
  default: 100,
  required: false,
  hint: "Lavere tall vises først.",
};
/** A Wikipedia article whose text is shown with the entry (fetched by `npm run wikipedia`). */
const wikipedia = (hint = ""): Field => ({
  name: "wikipedia",
  label: "Wikipedia-artikkel",
  widget: "string",
  required: false,
  hint:
    "Lenke til artikkelen på norsk Wikipedia, f.eks. https://no.wikipedia.org/wiki/Logtun_kirke. " +
    "Legg til #Seksjon for bare ingressen og én seksjon (f.eks. …/wiki/Frosta#Historie). " +
    "Teksten vises når den er hentet inn og godkjent (se redaktørveiledningen)." +
    (hint ? ` ${hint}` : ""),
  pattern: [WIKIPEDIA_URL.source, "Lim inn lenken til en artikkel på no.wikipedia.org eller nn.wikipedia.org"],
});

const body = (label = "Tekst", required = false, images = true): Field => ({
  name: "body",
  label,
  widget: "markdown",
  required,
  // Rich text only: raw HTML in Markdown is not sanitised by the site.
  modes: ["rich_text"],
  buttons: ["bold", "italic", "link", "heading-two", "heading-three", "quote", "bulleted-list", "numbered-list"],
  editor_components: images ? ["image"] : [],
});
/** Image, alt text and (where the site shows them) caption and credit. */
const imageFields = ({ hint, caption = true }: { hint?: string; caption?: boolean } = {}): Field[] => [
  { name: "image", label: "Bilde", widget: "image", required: false, ...(hint && { hint }) },
  {
    name: "imageAlt",
    label: "Alternativ tekst",
    widget: "string",
    required: false,
    minlength: 3,
    hint: "Beskriv hva bildet viser, for skjermlesere. Påkrevd når det er valgt et bilde.",
  },
  ...(caption
    ? [
        { name: "imageCaption", label: "Bildetekst", widget: "string", required: false },
        { name: "imageCredit", label: "Kreditering", widget: "string", required: false, hint: "F.eks. «Foto: Ola Nordmann»." },
      ]
    : []),
];
const placeRelation = (name: string, label: string, multiple: boolean): Field => ({
  name,
  label,
  widget: "relation",
  collection: "places",
  value_field: "{{slug}}",
  search_fields: ["name"],
  display_fields: ["name"],
  multiple,
  required: false,
});
const hiddenSection = (value: string): Field => ({ name: "section", label: "Seksjon", widget: "hidden", default: value });

/** An entry collection stored as <folder>/<slug>/index.md with images next to it. */
const entries = (collection: Collection): Collection => ({
  path: "{{slug}}/index",
  media_folder: "",
  public_folder: "",
  create: true,
  ...collection,
});

// ---------- Collections ----------

export function cmsConfig(siteUrl: string) {
  return {
    backend: {
      name: "github",
      repo: REPO,
      branch: "main",
      base_url: siteUrl.replace(/\/$/, ""),
      commit_messages: {
        create: "Innhold: opprett {{collection}} «{{slug}}»",
        update: "Innhold: oppdater {{collection}} «{{slug}}»",
        delete: "Innhold: slett {{collection}} «{{slug}}»",
        uploadMedia: "Innhold: last opp «{{path}}»",
        deleteMedia: "Innhold: slett «{{path}}»",
      },
    },
    publish_mode: "simple",
    site_url: siteUrl,
    display_url: siteUrl,
    logo: { src: "/favicon.svg" },
    app_title: "Frosta Historielag – innhold",
    // Fallback only; every collection stores images next to its entries.
    media_folder: "public/uploads",
    public_folder: "/uploads",
    output: { omit_empty_optional_fields: true },
    slug: { encoding: "ascii", clean_accents: true, sanitize_replacement: "-" },
    media_libraries: {
      default: {
        config: {
          max_file_size: 20_000_000,
          slugify_filename: true,
          // Stops 10 MB phone photos and converts HEIC; Astro makes the final variants.
          transformations: { raster_image: { format: "webp", quality: 90, width: 3000, height: 3000 } },
        },
      },
    },
    collections: <Collection[]>[
      entries({
        name: "news",
        label: "Nyheter",
        label_singular: "Nyhet",
        folder: "src/content/news",
        summary: "{{date}} – {{title}}",
        sortable_fields: { fields: ["date", "title"], default: { field: "date", direction: "descending" } },
        fields: [
          title(),
          date("date", "Dato"),
          ingress(true, undefined, { minlength: 10, maxlength: 400 }),
          ...imageFields(),
          placeRelation("places", "Steder", true),
          published,
          body(),
        ],
      }),
      entries({
        name: "events",
        label: "Arrangementer",
        label_singular: "Arrangement",
        folder: "src/content/events",
        summary: "{{date}} – {{title}}",
        sortable_fields: { fields: ["date", "title"], default: { field: "date", direction: "descending" } },
        fields: [
          title(),
          date("date", "Dato"),
          date("endDate", "Sluttdato", false),
          { name: "startTime", label: "Klokkeslett (start)", widget: "string", required: false, hint: "F.eks. 18:00", pattern: ["^([01]\\d|2[0-3])[:.][0-5]\\d$", "Skriv klokkeslett som TT:MM"] },
          { name: "endTime", label: "Klokkeslett (slutt)", widget: "string", required: false, pattern: ["^([01]\\d|2[0-3])[:.][0-5]\\d$", "Skriv klokkeslett som TT:MM"] },
          { name: "location", label: "Sted (adresse eller lokale)", widget: "string", required: false },
          placeRelation("place", "Historisk sted", false),
          ingress(false, undefined, { maxlength: 400 }),
          ...imageFields(),
          published,
          body(),
        ],
      }),
      entries({
        name: "photos",
        label: "Bildearkiv",
        label_singular: "Bilde",
        folder: "src/content/photos",
        summary: "{{title}}",
        thumbnail: "image",
        sortable_fields: ["title", "year"],
        fields: [
          title("Tittel / bildetekst"),
          { name: "image", label: "Bilde", widget: "image" },
          { name: "alt", label: "Alternativ tekst", widget: "string", minlength: 3, hint: "Beskriv hva bildet viser, for skjermlesere." },
          { name: "year", label: "År", widget: "number", value_type: "int", required: false, min: 1800, max: 2100 },
          { name: "yearEnd", label: "Til år", widget: "number", value_type: "int", required: false, min: 1800, max: 2100, hint: "Bare for bilder fra en periode, f.eks. 1929–1931." },
          { name: "approx", label: "Omtrentlig år (ca.)", widget: "boolean", default: false, required: false },
          // Sveltia doesn't enforce `step`; the pattern does.
          { name: "decade", label: "Tiår", widget: "number", value_type: "int", step: 10, required: false, pattern: ["^\\d{3}0$", "Skriv tiåret som et årstall som slutter på 0, f.eks. 1950"], hint: "Bare når året er ukjent, men tiåret kjent (f.eks. 1950)." },
          { name: "dateText", label: "Datering i fritekst", widget: "string", required: false, hint: "F.eks. «før 1914» eller «tidlig 1950-tall»." },
          placeRelation("places", "Steder", true),
          { name: "themes", label: "Tema", widget: "select", multiple: true, required: false, options: options(THEMES) },
          { name: "photographer", label: "Fotograf", widget: "string", required: false },
          { name: "source", label: "Kilde / eier", widget: "string", required: false },
          { name: "featured", label: "Fremhevet", widget: "boolean", default: false, required: false, hint: "Månedens bilde på forsiden velges blant de fremhevede bildene (eller blant alle, hvis ingen er fremhevet)." },
          order,
          published,
          body("Beskrivelse"),
        ],
      }),
      entries({
        name: "places",
        label: "Steder",
        label_singular: "Sted",
        folder: "src/content/places",
        identifier_field: "name",
        summary: "{{name}}",
        sortable_fields: ["name", "order"],
        fields: [
          { name: "name", label: "Navn", widget: "string" },
          { name: "subtitle", label: "Undertittel", widget: "string", required: false },
          { name: "type", label: "Type", widget: "select", options: options(PLACE_TYPES), default: "kulturminne" },
          { name: "location", label: "Plassering på kartet", widget: "map", type: "Point", center: [10.72, 63.58], zoom: 12, decimals: 6, required: false },
          { name: "locationSource", label: "Kilde for plasseringen", widget: "string", required: false },
          { name: "showOnMap", label: "Vis på kartet over historiske steder", widget: "boolean", default: false, required: false },
          { name: "period", label: "Periode", widget: "string", required: false, hint: "F.eks. «ca. 900 – 1500-tallet»." },
          { name: "summary", label: "Kort beskrivelse", widget: "text", required: false, maxlength: 320 },
          ...imageFields(),
          wikipedia(),
          order,
          published,
          body(),
        ],
      }),
      entries({
        name: "timeline",
        label: "Tidslinje",
        label_singular: "Hendelse",
        folder: "src/content/timeline",
        summary: "{{year}} – {{title}}",
        sortable_fields: { fields: ["year", "title"], default: { field: "year", direction: "ascending" } },
        fields: [
          { name: "year", label: "År", widget: "number", value_type: "int", min: -10000, max: 2100, hint: "Bruk minus for år før Kristus, f.eks. -1500." },
          { name: "yearEnd", label: "Til år", widget: "number", value_type: "int", required: false, min: -10000, max: 2100 },
          { name: "approx", label: "Omtrentlig (ca.)", widget: "boolean", default: false, required: false },
          { name: "label", label: "Visning av årstall", widget: "string", required: false, hint: "Overstyrer årstallet, f.eks. «1500-tallet»." },
          title(),
          placeRelation("place", "Sted", false),
          { name: "link", label: "Lenke på nettstedet", widget: "string", required: false, pattern: ["^/", "Lenken må starte med /, f.eks. /historie/samlinger/"], hint: "F.eks. /historie/samlinger/" },
          { name: "source", label: "Kilde", widget: "string", minlength: 3, hint: "Hvor kommer opplysningen fra? Påkrevd." },
          // No image fields: the timeline shows no pictures.
          published,
          body("Kort tekst", false, false),
        ],
      }),
      entries({
        name: "articles",
        label: "Historieartikler",
        label_singular: "Artikkel",
        folder: "src/content/pages",
        filter: { field: "section", value: "historie" },
        fields: [
          hiddenSection("historie"),
          title(),
          ingress(),
          { name: "date", label: "Dato eller år", widget: "string", required: false, pattern: LOOSE_DATE, hint: "F.eks. 2023 eller 2023-12." },
          placeRelation("places", "Steder", true),
          {
            name: "youtube",
            label: "YouTube-video",
            widget: "object",
            required: false,
            collapsed: true,
            fields: [
              { name: "id", label: "Video-ID", widget: "string", pattern: ["^[\\w-]{11}$", "Bare de 11 tegnene etter v= i lenken"], hint: "De 11 tegnene etter v= i lenken." },
              { name: "title", label: "Videotittel", widget: "string" },
            ],
          },
          {
            name: "facts",
            label: "Nøkkeltall",
            widget: "list",
            required: false,
            fields: [
              { name: "value", label: "Verdi", widget: "string" },
              { name: "label", label: "Beskrivelse", widget: "string" },
            ],
          },
          ...imageFields(),
          wikipedia(),
          order,
          published,
          body(),
        ],
      }),
      entries({
        name: "aboutPages",
        label: "Om oss-sider",
        label_singular: "Side",
        folder: "src/content/pages",
        filter: { field: "section", value: "om-oss" },
        fields: [
          hiddenSection("om-oss"),
          title(),
          {
            name: "kind",
            label: "Type side",
            widget: "select",
            default: "side",
            options: ABOUT_KINDS.map((value) => ({ value, label: value === "aeresmedlem" ? "Æresmedlem" : "Vanlig side" })),
          },
          date("appointed", "Utnevnt (æresmedlem)", false),
          ingress(),
          { name: "date", label: "Dato eller år", widget: "string", required: false, pattern: LOOSE_DATE },
          ...imageFields(),
          order,
          published,
          body(),
        ],
      }),
      entries({
        name: "landing",
        label: "Sidetekster",
        label_singular: "Sidetekst",
        description: "Faste tekster på forsiden og seksjonssidene.",
        folder: "src/content/pages",
        filter: { field: "section", value: "landing" },
        create: false,
        delete: false,
        fields: [
          hiddenSection("landing"),
          { ...title(), hint: "På forsiden kan du utheve ett ord med *stjerner* rundt, f.eks. «Historien er *nøkkelen* …»." },
          ingress(
            false,
            "Kort innledning (1–2 setninger). For Historie, Bildearkiv, Slekt og Produkter vises første setning også på forsiden."
          ),
          ...imageFields({ hint: "Vises foreløpig bare på forsiden, Om oss og Personvern." }),
          wikipedia("Vises foreløpig bare på Historie-siden."),
          body(),
        ],
      }),
      entries({
        name: "productCategories",
        label: "Produktkategorier",
        label_singular: "Produktkategori",
        folder: "src/content/product-categories",
        delete: false,
        sortable_fields: ["order", "title"],
        fields: [
          title(),
          ingress(true, undefined, { minlength: 10 }),
          order,
          ...imageFields({ caption: false }),
          {
            name: "offers",
            label: "Tilbud",
            widget: "list",
            required: false,
            fields: [
              { name: "label", label: "Tilbud", widget: "string" },
              { name: "price", label: "Pris (kr)", widget: "number", value_type: "int", min: 1 },
            ],
          },
          { name: "orderSubject", label: "Emne i bestillings-e-post", widget: "string", required: false },
          body(),
        ],
      }),
      entries({
        name: "products",
        label: "Produkter",
        label_singular: "Produkt",
        folder: "src/content/products",
        identifier_field: "name",
        summary: "{{name}}",
        thumbnail: "image",
        sortable_fields: ["name", "order", "price"],
        fields: [
          { name: "name", label: "Navn", widget: "string" },
          {
            name: "category",
            label: "Kategori",
            widget: "relation",
            collection: "productCategories",
            value_field: "{{slug}}",
            search_fields: ["title"],
            display_fields: ["title"],
          },
          { name: "price", label: "Pris (kr)", widget: "number", value_type: "int", min: 1, required: false, hint: "La stå tom for «Pris på forespørsel»." },
          order,
          ...imageFields({ caption: false }),
          published,
          body("Beskrivelse"),
        ],
      }),
      {
        name: "reports",
        label: "Årsmeldinger",
        label_singular: "Årsmelding",
        folder: "src/content/reports",
        create: true,
        slug: "arsmelding-{{fields.year}}",
        sortable_fields: { fields: ["year"], default: { field: "year", direction: "descending" } },
        fields: [
          title(),
          { name: "year", label: "År", widget: "number", value_type: "int", min: 1924, max: 2100 },
          date("meetingDate", "Årsmøtedato", false),
          published,
          // No images: reports are flat files without a folder for them.
          body("Årsmelding", true, false),
        ],
      },
    ],
    singletons: [
      {
        name: "settings",
        label: "Innstillinger",
        file: "src/data/site.json",
        fields: [
          { name: "name", label: "Navn", widget: "string" },
          { name: "tagline", label: "Slagord", widget: "string" },
          { name: "founded", label: "Stiftelsesår", widget: "number", value_type: "int" },
          date("foundedDate", "Stiftelsesdato"),
          { name: "email", label: "E-post", widget: "string" },
          { name: "phone", label: "Telefon", widget: "string" },
          { name: "address", label: "Adresse", widget: "string" },
          { name: "postalCode", label: "Postnummer", widget: "string" },
          { name: "city", label: "Poststed", widget: "string" },
          { name: "officeHours", label: "Åpningstider", widget: "string" },
          { name: "vipps", label: "Vipps-nummer", widget: "string" },
          { name: "account", label: "Kontonummer", widget: "string" },
          {
            name: "membership",
            label: "Medlemskontingent",
            widget: "object",
            fields: [
              { name: "single", label: "Enkeltmedlem (kr)", widget: "number", value_type: "int", min: 1 },
              { name: "family", label: "Familie (kr)", widget: "number", value_type: "int", min: 1 },
            ],
          },
          { name: "boardElectedAt", label: "Styret valgt på", widget: "string", hint: "F.eks. «Årsmøtet 2026»." },
          {
            name: "board",
            label: "Styret",
            widget: "list",
            fields: [
              { name: "role", label: "Rolle", widget: "string" },
              { name: "name", label: "Navn", widget: "string" },
              { name: "phone", label: "Telefon", widget: "string" },
            ],
          },
          {
            name: "boardDeputies",
            label: "Varamedlemmer",
            widget: "list",
            fields: [
              { name: "name", label: "Navn", widget: "string" },
              { name: "phone", label: "Telefon", widget: "string" },
            ],
          },
        ],
      },
    ],
  };
}
