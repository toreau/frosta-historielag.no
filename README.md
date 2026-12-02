# Frosta Historielag

Nettsted for Frosta Historielag, stiftet 9. mars 1924: lokalhistorie, historiske steder og tidslinje, bildearkiv,
slektsgransking, Frostabøkene og Frostabasen, nyheter og arrangementer.

**Nettsted:** [frosta-historielag.pages.dev](https://frosta-historielag.pages.dev)

---

## Teknisk

- Statisk nettsted bygget med [Astro 7](https://astro.build) og [Tailwind CSS v4](https://tailwindcss.com), med
  søk fra [Pagefind](https://pagefind.app). Ingen JavaScript-rammeverk; streng innholdssikkerhetspolicy (CSP).
- Designet «Redaksjonelt arkiv» følger operativsystemets lyse eller mørke modus.
- Distribuert på [Cloudflare Pages](https://pages.cloudflare.com) – automatisk deploy ved push til `main`.
- Node 24 LTS (se `.nvmrc`). Teknisk beskrivelse for utviklere: [AGENTS.md](AGENTS.md).

## Kommandoer

| Kommando | Beskrivelse |
|---|---|
| `npm run dev` | Lokal utviklingsserver (CMS på `/admin/index.html`) |
| `npm run build` | Bygg statisk side til `dist/` |
| `npm run check` | Typesjekk |
| `npm run test` | Enhets-, innholds- og byggtester |
| `npm run test:e2e` | Ende-til-ende-tester i nettleser (Playwright) |

## Innholdsredigering

Redaktører redigerer innholdet med [Sveltia CMS](https://sveltiacms.app) på `/admin/` og logger inn med GitHub.
Hver lagring blir en endring i repoet, og Cloudflare bygger siden på nytt i løpet av et par minutter.

- Brukerveiledning: [docs/redaktorveiledning.md](docs/redaktorveiledning.md)
- Oppsett (innlogging, rettigheter): [docs/cms-oppsett.md](docs/cms-oppsett.md)
- Innhold som trenger lagets vurdering: [docs/innhold-todo.md](docs/innhold-todo.md)

## Innhold og bilder

Alt innhold ligger i `src/content/<samling>/<navn>/index.md`, med bildene i samme mappe. Astro lager optimaliserte
bildeversjoner ved bygg; originalene committes bare én gang. Kartet over historiske steder bygger på kartdata fra
Kartverket (CC BY 4.0).

## Klynge-kopi

Statisk kopi deployes også til det lokale k8s-research-clusteret (kind + Skiperator +
ArgoCD) som **referanseapp** for den sky-drevne GitOps-løypen: CI tester og invokerer den
sentrale trusted reusable builder (`container-build-attest.yml`), som bygger ett arm64-bilde
(`ghcr.io/toreau/frosta-historielag.no`, `main-<sha>`), genererer SLSA-provenance + SPDX-SBOM,
og returnerer digesten. CI dispatcher `app-image-pushed` til k8s-research → promotion
(sterk provenance-gate) → bump-PR → review → merge → ArgoCD auto-synker. Cluster-kopien er
admission-enforced som valgt referanseapp: Sigstore Policy Controller krever attestasjon
signert av trusted central `container-build-attest`-workflowen ved en godtatt
builder-revisjon for referanse-image-scope (`ghcr.io/toreau/frosta-historielag.no**`) i
namespace `frosta-historielag`. Produksjonen (Cloudflare) er uendret; Cloudflare-`functions/`
er ikke med i cluster-kopien (statisk kun, Decap-admin uten innlogging).
