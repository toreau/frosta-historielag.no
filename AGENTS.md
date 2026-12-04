# Frosta Historielag — Astro 7 + Tailwind v4

Static site for a Norwegian local history society (founded 1924), redesigned in December 2026 («Redaksjonelt
arkiv»: paper/ink typography, framed archival photos). Deployed on Cloudflare Pages; CI also builds, attests and
scans a container image (GHCR). All UI text is Norwegian Bokmål (`<html lang="nb-NO">`).

## Commands

```bash
npm run dev          # dev server (predev copies Sveltia CMS into public/admin/); CMS at /admin/index.html
npm run build        # prebuild (copy Sveltia) → astro build → pagefind --site dist
npm run check        # astro check (OOMs on Node 26 without NODE_OPTIONS=--max-old-space-size=8192)
npm run test         # vitest: unit + content + build (build tests need dist/)
npm run test:unit    # vitest tests/unit
npm run test:content # vitest tests/content — validates every entry with the real schemas
npm run test:build   # build + vitest tests/build — invariants on dist/
npm run test:e2e     # playwright; builds unless PW_SKIP_BUILD=1, serves via scripts/serve-dist.mjs on port 4329
```

Node 24 LTS (`.nvmrc`; CI and Cloudflare Pages read it, the Dockerfile pins `node:24-alpine` — change in lockstep).
TypeScript stays on 5.9 for `@astrojs/check`.

## Architecture

- **Static only.** Never add `@astrojs/cloudflare`. The only server code is `functions/[[handler]].js` (GitHub OAuth
  proxy for the CMS), limited to `/auth` and `/callback` by `public/_routes.json`.
- **Routes and navigation:** `src/lib/routes.ts` is the single source of URLs, the six-item `NAV`, breadcrumbs and
  `RESERVED_SLUGS`. Pages and tests build links through it. All routes end with `/`.
- **Zero framework JS.** No Alpine. Mobile menu = native Popover API (autofocus on the close button; browsers without
  popover support get a link to the footer menu `#bunnmeny`); photo «lightbox» = a page per photo with
  cross-document view transitions (`@view-transition` + typed `attr()` on `[data-vt]`, no inline styles). Small
  bundled scripts only: search (`src/pages/sok.astro` + `src/lib/search.ts`; every heading with an `id` inside
  `data-pagefind-body` becomes its own hit linking to `#id`, so timeline entries carry their id on the `<h3>`), the
  upcoming-events date correction (`src/scripts/events-today.ts`), the membership thank-you banner, the mobile menu
  closing when focus leaves it (`Header.astro`) and Astro's link prefetch (`prefetch` in `astro.config.mjs`).
- **Search index text:** Pagefind joins adjacent `dt`/`dd`, links and spans without a space («TemaSjø og kai»), and
  Astro drops the newlines between them: put `{" "}` between such elements. Hidden or decorative text (empty states,
  the thank-you banner, map credits) gets `data-pagefind-ignore`.
- **Old browsers:** every theme colour is a `light-dark()` pair of a raw palette in `:root`; browsers without
  `light-dark()` get the same palette from an `@supports not (color: light-dark(#000, #fff))` block in `global.css`.
  Keep the two in step when adding a colour.
- **CSP:** Astro `security.csp` emits a hash-based `<meta>` CSP on every page (`astro.config.mjs`): no
  `unsafe-inline`/`unsafe-eval`; `'wasm-unsafe-eval'` for Pagefind; `frame-src` youtube-nocookie; `form-action`
  FormSubmit. Never use `is:inline`, `style=""`, `define:vars` or inline event handlers — they are not hashed and get
  blocked. `/admin/` has its own relaxed meta CSP in `public/admin/index.html` (`'wasm-unsafe-eval'` for the HEIC
  decoder and WebP encoder, `*.tile.openstreetmap.org` for the map field). **Never put a CSP in `_headers`**:
  Cloudflare merges matching rules and browsers AND multiple policies; every `_headers` rule for `/*` also reaches
  `/admin/` (so `Permissions-Policy` keeps `geolocation=(self)` for the map field's «use my location»).
- **Fonts:** Astro Fonts API, `local` provider over `@fontsource-variable/{newsreader,inter}` files (no network at
  build). Newsreader roman keeps the optical-size axis for the titles; the italic is the lighter weight-only file.
- **Markdown:** rendered by Astro (`render()` from `astro:content`, Sätteri processor; typed «» kept, `--` → –).
  Raw HTML in Markdown is passed through unsanitised: content tests ban `<script>`, `<iframe>`, `on*=` and
  `javascript:`, the CMS is rich-text only, and the CSP blocks injected scripts.

## Content (`src/content.config.ts`, schemas in `src/lib/content-schemas.ts`)

Every entry is a folder `src/content/<collection>/<slug>/index.md` with its images next to it (validated by
`image()`; bare filenames resolve relative to the entry). Reports are flat `src/content/reports/<slug>.md`.
Query content through `src/lib/content.ts` (`getPublished` etc.) so `published: false` hides entries everywhere.

| Collection | Folder | Routes |
|---|---|---|
| `pages` | `pages/` — `section`: `historie` (articles), `om-oss` (`kind`: `side` \| `aeresmedlem`), `landing` (editable texts for fixed pages, see `LANDING_PAGES`) | `/historie/[slug]/`, `/om-oss/[slug]/` |
| `news` | `news/` | `/aktuelt/`, `/aktuelt/[slug]/`, `/rss.xml` |
| `events` | `events/` | `/hva-skjer/`, `/hva-skjer/[slug]/`, `/hva-skjer/[slug].ics` |
| `photos` | `photos/` (year/decade/places/themes) | `/bildearkiv/`, `/bildearkiv/[slug]/`, `/bildearkiv/{tiar,tema,sted}/[key]/` |
| `places` | `places/` (map point as GeoJSON string from the CMS map field) | `/historie/steder/`, `/historie/steder/[slug]/` |
| `timeline` | `timeline/` (`source` required: no unsourced facts) | `/historie/tidslinje/` |
| `products`, `productCategories` | `products/`, `product-categories/` | `/produkter/`, `/produkter/[kategori]/` |
| `reports` | `reports/*.md` | `/arsmeldinger/`, `/arsmeldinger/[slug]/` |

`src/data/site.json` holds organisation data (contact, prices, board). `src/data/kart/frosta.json` is the map
geometry (Kartverket, CC BY 4.0), produced once by `scripts/build-map-data.mjs`.

**Wikipedia text:** places and pages may set `wikipedia:` (a no/nn.wikipedia.org article URL, optionally `#Section` for
the lead plus one section). `npm run wikipedia` (`scripts/fetch-wikipedia.mjs`) stores the plain text in
`src/data/wikipedia.json` (lead, sections without the source lists, revision, Wikidata id); commit it after reviewing
the diff. The build never calls Wikipedia, so vandalism can't reach the site unseen. `WikipediaArticle` shows the text
(lead visible, rest in `<details>`) with CC BY-SA 4.0 attribution, outside the Pagefind index; place pages add
`sameAs` (Wikipedia, Wikidata). Content tests fail if a link has no stored text or the store has unused entries.

## Design system (`src/styles/global.css`)

Tailwind v4, CSS-first. `@theme` resets the default palette to semantic tokens defined as `light-dark()` pairs —
`paper`, `paper-raised`, `paper-sunk`, `ink`, `ink-soft`, `rule`, `forest` (brand), `forest-ink`, `rust` (accent),
`sea` — so dark mode follows the OS with no `dark:` variants. Component classes: `.wrap` (`--wrap`, 78rem),
`.wrap-narrow`, `.bleed` (text in the left half, a picture to the window's right edge), `.section`, `.section-head`,
`.kicker`, `.meta`, `.lead`, `.display`, `.prose` (editorial article text; `.prose-compact` for feature boxes),
`.print` (photo on a paper mat), `.edge-photo` (photo filling a `.bleed` half), `.card` (whole card clickable via its
heading link), `.btn-primary`, `.btn-ghost`, `.link`, `.more`, `.tile` (front-page entrance: `.tile-media` +
`.tile-body`; `.fan` for covers), `.shelf` (book covers on a board),
`.cover-panel` (covers and product pictures centred in same-size 4:3 panels; `CategoryCover`), `.mosaic` (contact
sheet of photos with `.overlay-caption`), `.offer` (orderable offer). The logo is a traced SVG used as a CSS mask
(`.logo-mark`), so it takes the text colour; the footer (a forest band) shows it large.

**Use the width.** Mobile stacks; desktop must not leave half the grid empty. `PageHeader` puts the title left and
the ingress right, or text left and a `visual` slot right (`bleed` for an `.edge-photo` to the window edge); listings
use grids of equal cards, small pictures go in mosaics, panels and shelves, and long sidebars are sticky. Most scans
are under 500 px: a photo page shows the scan at up to 2× (max 1100 px, `widths` must end with the original so
`srcset` offers it), `ArchivePhoto` fills its column, and upright covers fill their panel's height; nothing else
enlarges a picture, and share images under 600 px fall back to `og-default.png`.

**Titles never split a word.** `PageHeader` gives a title whose widest word would not fit at full size a `.fit-NN`
class (`src/lib/title-fit.ts`, measured Newsreader widths): its font is capped by the width of its column (an
`@container`). Headings only break words as a last resort below 40rem, and nothing hyphenates automatically.

**Figures are read as phrases.** A key figure sits in its words, «13 bind av Frostaboka», in the same colour and
size (the number may be semibold): no big coloured number over a small label, which reads as a shout with no
context. The front page's facts are links into the content they count.

**No decorative rules.** Separate with space, size and colour (bands, `bg-paper-sunk` panels), not lines over headings,
cards or list items; thin rules are kept only between table rows, under the site header, in the mobile menu and on the
timeline.

**Section colours** come from the old farm paints of the bygd, and each hub has one — on its `PageHeader` (`tone`)
and its front-page tile: Historie `night` (spruce green), Bildearkiv `soot` (darkroom), Aktuelt and Hva skjer `fjord`
(fjord blue), Slekt `brick` (barn red), Produkter `ochre` (yellow ochre), Om oss `sunk` (no tile). The dark bands (`.band-night`,
`.band-soot`, `.band-fjord`, `.band-brick`) set `color-scheme: dark`, so every `light-dark()` token inside resolves to
its dark value and components adapt without variants; `.band-ochre` is the light counterpart (`color-scheme: light`,
darker accent, black buttons). Each band retunes `rust`/`forest` for ≥ 4.5:1 and keeps a light photo mat. Band
colours are resolved inside that island, so mode-specific band tweaks go in the `prefers-color-scheme` block in
`@layer base`, not in `light-dark()`. axe checks contrast in both modes. The front-page title takes `*word*` emphasis
from the CMS (`emphasisHtml()` in `src/lib/format.ts` escapes everything else). Images sized with `w-auto` get
`height: auto` from Astro, so reserve their space with a fixed box (`.cover-panel`, `.tile-media`) or the page jumps.

Key components: `Layout`, `Header`, `Footer`, `PageHeader` (`Breadcrumbs` + BreadcrumbList JSON-LD), `Article`,
`ArchivePhoto`, `PhotoArchive`, `FilterBar`, `PhotoTile`, `NewsCard`, `EventItem`, `ProductCard`, `Timeline`,
`FrostaMap` (build-time SVG, no tiles or JS), `MembershipBand`, `CategoryCover`. `/slekt/` is product-driven: Frostabasen,
the Frostaboka shelf and offers come from the product collections, the confirmation-list figures from `pages/samlinger`. JSON-LD always goes through `jsonLd()` (escapes `<`).

## CMS (Sveltia)

- `@sveltia/cms` is pinned in `package.json`; `scripts/copy-sveltia.mjs` copies `dist/` (bundle + `chunks/`) into
  `public/admin/` (gitignored). Lazy chunks load same-origin; language files come from unpkg (allowed in admin CSP).
- Config is generated: `src/cms/config.ts` → `/admin/config.json` (linked via `rel="cms-config-url"`). Vocabularies
  come from the content schemas; `tests/unit/cms.test.ts` catches fields the schemas don't know. Copy the schemas'
  limits (`minlength`/`maxlength`/`pattern`/`min`/`max`) into the CMS fields: a save the build rejects keeps the old
  site and blocks every later save. Sveltia ignores `step`, and writes date-like text unquoted, so free-text schema
  fields go through `text()` (a YAML timestamp becomes text again). Only offer fields the site renders.
- Saves commit straight to `main` (`publish_mode: simple`); editors need the `main-protection` ruleset bypass.
  Setup, OAuth and env vars: `docs/cms-oppsett.md`. Editor guide (Norwegian): `docs/redaktorveiledning.md`.
- The OAuth callback answers every failure with a page that posts `{ error, errorCode }` (Sveltia's codes) to the CMS.
- Don't set COOP headers (breaks the OAuth popup). Don't load the CMS from an Astro page.

## Testing

- **Vitest** — `tests/helpers/content.ts` reads entry folders with real YAML and validates them with the real
  schemas; expectations derive from content. Unit (routes, format, geo/UTM33, feeds, photos, schemas, CMS drift,
  DOM with happy-dom), content integrity (links only to published pages), and build invariants (per-page CSP token
  checks and inline hashes, no inline styles, one h1, image alt/size, JSON-LD, RSS/ICS, sitemap, Pagefind, CMS
  bundle, every internal link and `#anchor` resolves). Content is validated from YAML parsed like Astro does
  (timestamps become `Date`).
- **Playwright** — desktop, mobile and a dark-mode project (axe only). `webServer` uses `scripts/serve-dist.mjs` on
  port 4329 (applies every matching `_headers` rule and `_redirects` like Cloudflare). YouTube is stubbed via
  `stubExternal()`.
- **CI** — `.github/workflows/ci.yml`: `npm audit --audit-level=high` (blocking) → check → unit/content → build →
  build tests → e2e (`PW_SKIP_BUILD=1`). Required checks: `test` and `dependency-review` (don't rename the jobs).
  On `main`: trusted builder → image scan (pinned SHAs; change in lockstep). Nothing deploys the image any more: the
  k8s-research cluster was retired in December 2026 and its dispatch job removed.

## Deployment

- Cloudflare Pages builds `main` (`npm run build`, output `dist/`). Manual: `npx wrangler@4 pages deploy dist
  --project-name=frosta-historielag --branch=main`. Site URL is defined once in `astro.config.mjs` (`site`).
- `.github/workflows/rebuild.yml` calls a Cloudflare deploy hook every night (secret `CLOUDFLARE_DEPLOY_HOOK`), so
  date-dependent output (Månedens bilde, upcoming events, the Christmas order, ©) stays current without commits.
- `public/_headers`: security headers (incl. `X-Frame-Options` and HSTS), one Cache-Control rule per path
  (`/_astro/*` immutable, `/pagefind/*` revalidated). `public/_redirects`: moved pages.
- Container: `Dockerfile` (node:24-alpine build → nginx-unprivileged, port 8080, read-only rootfs). Must stay
  single-arch with zero HIGH/CRITICAL findings.
- Domain cutover from the old WordPress site: `docs/migrering/README.md`.

## Content rules

Never invent historical facts. Timeline entries need a `source`; uncertain coordinates get a `locationSource`.
Open questions for the society are tracked in `docs/innhold-todo.md`.
