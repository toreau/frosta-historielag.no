# Når frosta-historielag.no skal flyttes hit

Nettstedet kjører på `frosta-historielag.pages.dev`. Når domenet `frosta-historielag.no` flyttes fra WordPress, må de
gamle adressene videresendes (301) så lenker og søkemotorer ikke brytes.

## Sjekkliste

1. Endre `site` i `astro.config.mjs` til `https://frosta-historielag.no` (alle absolutte adresser følger av den).
2. Endre callback-URL i GitHub OAuth-appen og `DECAP_OAUTH_ORIGIN` i Cloudflare (se `docs/cms-oppsett.md`).
3. Legg inn tabellen under i `public/_redirects`, og videresend `pages.dev` til det nye domenet.
4. Legg til domenet i Cloudflare Pages (Custom domains) og flytt DNS.

Godt å vite: `public/_headers` sender allerede HSTS (`Strict-Transport-Security`), så det nye domenet får det med en
gang. RSS-elementenes `guid` og kalenderfilenes `UID` inneholder domenet og endres ved flyttingen; abonnenter kan da
se nyhetene og arrangementene én gang til. Byggtestene leser adressen fra `site`, så de følger med.

## Gamle WordPress-adresser

Hentet fra `wp-sitemap.xml` i desember 2026.

| Gammel adresse | Ny adresse |
|---|---|
| `/om-oss` | `/om-oss/` |
| `/arsmelding-2025`, `/arsmelding-2024`, `/arsmelding-2023` | `/arsmeldinger/arsmelding-2025/` osv. |
| `/arsmote-2023` (årsmelding 2022) | `/arsmeldinger/arsmelding-2022/` |
| `/hva-skjer`, `/aktivitet-i-2024` | `/hva-skjer/` |
| `/salg` | `/produkter/` |
| `/frostabokene`, `/frostabasen`, `/info-frostabasen`, `/arbok`, `/div-boker`, `/smykker` | `/produkter/<samme navn>/` (`info-frostabasen` → `frostabasen`) |
| `/frostakalenderen` | `/produkter/kalender/` |
| `/fotogalleri`, `/fot0galleriet`, `/nyere-bilder`, `/filmer` | `/bildearkiv/` |
| `/historie` | `/historie/` |
| `/samlinger` | `/historie/samlinger/` |
| `/medlem`, `/medlemsnytt` | `/bli-medlem/`, `/aktuelt/` |
| `/heder-og-aere`, `/jubileumsmarkering` | `/om-oss/heder-og-aere/`, `/om-oss/jubileumsmarkering/` |
| `/ordforerens-tale-til-jubilanten` | `/om-oss/ordforerens-tale/` |
| `/informasjon` | `/om-oss/historielaget-100-ar/` |
| `/ohlen`, `/juberg`, `/lindgaard`, `/karlsen`, `/stavset`, `/risan` | `/om-oss/peder-ohlen/`, `/om-oss/bjorn-olav-juberg/`, `/om-oss/roar-lindgaard/`, `/om-oss/finn-karlsen/`, `/om-oss/arnt-stavset/`, `/om-oss/kristian-risan/` |
| `/amund`, `/juleminner` | `/historie/amund/`, `/historie/juleminner/` |
| `/salg-av-vare-utgivelser` | `/aktuelt/salg-av-vare-utgivelser/` |
| `/100-arsjubileum`, `/jubileumsmarkering-i-magnushallen-frosta` | `/aktuelt/100-arsjubileum/`, `/aktuelt/jubileumsmarkering-i-magnushallen/` |
| `/433-2`, `/484-2` | `/aktuelt/` |
| `/wp-admin/` | `/admin/` |

`wordpress-bilder.txt` er koblingen mellom gamle bildeadresser (`/wp-content/uploads/…`) og filnavnene som ble lastet ned.
