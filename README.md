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

## Container-bilde

CI bygger på `main` også et container-bilde via den sentrale trusted reusable builderen
(`container-build-attest.yml`): ett arm64-bilde (`ghcr.io/toreau/frosta-historielag.no`, `main-<sha>`) med
SLSA-provenance og SPDX-SBOM, som deretter skannes for HIGH/CRITICAL-sårbarheter. Bildet ble tidligere deployet til
k8s-research-klyngen; den er lagt ned (desember 2026), og dispatch-steget er fjernet. Produksjonen er Cloudflare Pages.
