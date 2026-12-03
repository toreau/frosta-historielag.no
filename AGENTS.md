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
npm run test:e2e     # playwright; builds unless PW_SKIP_BUILD=1, serves via scripts/serve-dist.mjs
```

Node 24 LTS (`.nvmrc`; CI, Docker and Cloudflare Pages read it). TypeScript stays on 5.9 for `@astrojs/check`.

## Architecture

- **Static only.** Never add `@astrojs/cloudflare`. The only server code is `functions/[[handler]].js` (GitHub OAuth
  proxy for the CMS), limited to `/auth` and `/callback` by `public/_routes.json`.
- **Routes and navigation:** `src/lib/routes.ts` is the single source of URLs, the six-item `NAV`, breadcrumbs and
  `RESERVED_SLUGS`. Pages and tests build links through it. All routes end with `/`.
- **Zero framework JS.** No Alpine. Mobile menu = native Popover API; photo «lightbox» = a page per photo with
  cross-document view transitions (`@view-transition` + typed `attr()` on `[data-vt]`, no inline styles). Small
  bundled scripts only: search (`src/pages/sok.astro` + `src/lib/search.ts`; every heading with an `id` inside
  `data-pagefind-body` becomes its own hit linking to `#id`, so timeline entries carry their id on the `<h3>`), the
  upcoming-events date correction (`src/scripts/events-today.ts`), the membership thank-you banner.
- **CSP:** Astro `security.csp` emits a hash-based `<meta>` CSP on every page (`astro.config.mjs`): no
  `unsafe-inline`/`unsafe-eval`; `'wasm-unsafe-eval'` for Pagefind; `frame-src` youtube-nocookie; `form-action`
  FormSubmit. Never use `is:inline`, `style=""`, `define:vars` or inline event handlers — they are not hashed and get
  blocked. `/admin/` has its own relaxed meta CSP in `public/admin/index.html`. **Never put a CSP in `_headers`**:
  Cloudflare merges matching rules and browsers AND multiple policies.
- **Fonts:** Astro Fonts API, `local` provider over `@fontsource-variable/{newsreader,inter}` files (no network at build).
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
`.tile-body`; `.fan` for covers), `.stat-value`/`.stat-label` (big figures), `.shelf` (book covers on a board),
`.cover-panel` (covers and product pictures centred in same-size 4:3 panels; `CategoryCover`), `.mosaic` (contact
sheet of photos with `.overlay-caption`), `.offer` (orderable offer). The logo is a traced SVG used as a CSS mask
(`.logo-mark`), so it takes the text colour; the footer (a forest band) shows it large.

**Use the width.** Mobile stacks; desktop must not leave half the grid empty. `PageHeader` puts the title left and
the ingress right, or text left and a `visual` slot right (`bleed` for an `.edge-photo` to the window edge); listings
use grids of equal cards, small pictures go in mosaics, panels and shelves (most scans are under 500 px and are never
upscaled), and long sidebars are sticky.

**No decorative rules.** Separate with space, size and colour (bands, `bg-paper-sunk` panels), not lines over headings,
cards or list items; thin rules are kept only between table rows, in the mobile menu and on the timeline.

**Section colours** come from the old farm paints of the bygd, and each hub has one — on its `PageHeader` (`tone`)
and its front-page tile: Historie `night` (spruce green), Bildearkiv `soot` (darkroom), Aktuelt `fjord` (fjord blue),
Slekt `brick` (barn red), Produkter `ochre` (yellow ochre), Om oss `sunk`. The dark bands (`.band-night`,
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
  come from the content schemas; `tests/unit/cms.test.ts` catches drift.
- Saves commit straight to `main` (`publish_mode: simple`); editors need the `main-protection` ruleset bypass.
  Setup, OAuth and env vars: `docs/cms-oppsett.md`. Editor guide (Norwegian): `docs/redaktorveiledning.md`.
- Don't set COOP headers (breaks the OAuth popup). Don't load the CMS from an Astro page.

## Testing

- **Vitest** — `tests/helpers/content.ts` reads entry folders with real YAML and validates them with the real
  schemas; expectations derive from content. Unit (routes, format, geo/UTM33, feeds, photos, schemas, CMS drift,
  DOM with happy-dom), content integrity, and build invariants (per-page CSP token checks and inline hashes, no
  inline styles, one h1, image alt/size, JSON-LD, RSS/ICS, sitemap, Pagefind, CMS bundle).
- **Playwright** — desktop, mobile and a dark-mode project (axe only). `webServer` uses `scripts/serve-dist.mjs`
  (applies `_headers`/`_redirects` like Cloudflare). YouTube is stubbed via `stubExternal()`.
- **CI** — `.github/workflows/ci.yml`: `npm audit --audit-level=high` (blocking) → check → unit/content → build →
  build tests → e2e (`PW_SKIP_BUILD=1`). Required checks: `test` and `dependency-review` (don't rename the jobs).
  On `main`: trusted builder → image scan (pinned SHAs; change in lockstep). Nothing deploys the image any more: the
  k8s-research cluster was retired in December 2026 and its dispatch job removed.

## Deployment

- Cloudflare Pages builds `main` (`npm run build`, output `dist/`). Manual: `npx wrangler@4 pages deploy dist
  --project-name=frosta-historielag --branch=main`. Site URL is defined once in `astro.config.mjs` (`site`).
- `public/_headers`: security headers (incl. `X-Frame-Options`), one Cache-Control rule per path (`/_astro/*`
  immutable, `/pagefind/*` revalidated). `public/_redirects`: moved pages.
- Container: `Dockerfile` (node:24-alpine build → nginx-unprivileged, port 8080, read-only rootfs). Must stay
  single-arch with zero HIGH/CRITICAL findings.
- Domain cutover from the old WordPress site: `docs/migrering/README.md`.

## Content rules

Never invent historical facts. Timeline entries need a `source`; uncertain coordinates get a `locationSource`.
Open questions for the society are tracked in `docs/innhold-todo.md`.
