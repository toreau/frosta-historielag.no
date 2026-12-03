# Oppsett av innholdsredigering (Sveltia CMS)

Redaktører redigerer innholdet på **`/admin/`** med [Sveltia CMS](https://sveltiacms.app). CMS-et er Git-basert:
redaktørene bruker bare nettskjemaet, men hver lagring blir en commit i GitHub-repoet `toreau/frosta-historielag.no`,
og Cloudflare Pages bygger siden på nytt (ca. 2 minutter).

- **Kode:** `public/admin/index.html` laster `/admin/sveltia-cms.js`, som `scripts/copy-sveltia.mjs` kopierer fra
  `node_modules/@sveltia/cms` ved hvert bygg (versjonen styres i `package.json` og dekkes av `npm audit`/Dependabot).
- **Konfigurasjon:** `src/cms/config.ts` → bygges til `/admin/config.json`. Felter og valglister hentes fra
  `src/lib/content-schemas.ts`, og `tests/unit/cms.test.ts` feiler hvis CMS-et har felt som skjemaene ikke kjenner.
  Lengde-, mønster- og tallgrensene i CMS-et speiler skjemaene, slik at CMS-et stopper det meste bygget ville avvist.
- **Bilder** lagres i samme mappe som oppføringen (`src/content/<samling>/<slug>/`). Store bilder skaleres ned til
  maks 3000 px og lagres som WebP i nettleseren før opplasting; HEIC fra mobil konverteres (det trenger
  WebAssembly, derfor `'wasm-unsafe-eval'` i admin-CSP-en).

## 1. GitHub OAuth-app (innlogging)

Innloggingen går via en Cloudflare Pages Function (`functions/[[handler]].js`), som bare kjører på `/auth` og
`/callback` (se `public/_routes.json`).

1. Gå til <https://github.com/settings/developers> → **OAuth Apps** → **New OAuth App**.
2. Fyll ut:
   - **Application name:** Frosta Historielag CMS
   - **Homepage URL:** `https://frosta-historielag.pages.dev`
   - **Authorization callback URL:** `https://frosta-historielag.pages.dev/callback` (eksakt treff, ingen jokertegn)
3. Lag en **client secret** og ta vare på Client ID og Client Secret.

Repoet er offentlig, så OAuth ber om scope `public_repo`.

## 2. Miljøvariabler i Cloudflare Pages

Cloudflare Dashboard → Workers & Pages → `frosta-historielag` → **Settings** → **Environment variables** (Production):

| Variabel | Verdi |
|---|---|
| `DECAP_OAUTH_ORIGIN` | `https://frosta-historielag.pages.dev` (navnet er beholdt fra Decap-tiden) |
| `GITHUB_CLIENT_ID` | Client ID fra steg 1 |
| `GITHUB_CLIENT_SECRET` | Client Secret fra steg 1 (secret) |

Deploy på nytt etter endringer. **Ikke** sett en `Cross-Origin-Opener-Policy`-header: den bryter innloggingsvinduet.

## 3. Tillat direkte lagring til `main` (rulesett)

CMS-et lagrer rett til `main` (`publish_mode: simple`). Rulesettet `main-protection` krever ellers PR og godkjenning,
så redaktørene må ha unntak:

1. GitHub → repoet → **Settings** → **Rules** → **Rulesets** → `main-protection`.
2. Under **Bypass list**: legg til rollen **Write** med modus **Always** (eller bare **Repository admin** hvis kun
   eieren skal redigere).

**Avveining:** alle med skrivetilgang kan da pushe direkte til `main` forbi PR-krav og påkrevde sjekker. Sikkerhetsnettet er:

- CI kjører fortsatt på hver push til `main`, og container-bygget venter på at testene er grønne.
- Cloudflare publiserer bare bygg som lykkes: ugyldig innhold stoppes av skjemaene, og forrige versjon blir stående.
- Innholdstestene tåler alt en redaktør kan gjøre (nye bilder, avpublisering, prisendringer).

Hold redaktørlisten kort, og krev 2FA på GitHub-kontoene.

## 4. Invitere redaktører

1. Redaktøren lager en gratis GitHub-konto og slår på 2FA.
2. GitHub → repoet → **Settings** → **Collaborators** → **Add people**.
3. Redaktøren godtar invitasjonen og logger inn på `/admin/` med **Logg inn med GitHub**.

Grensesnittet vises på norsk når nettleseren er satt til norsk (eller velges i CMS-ets innstillinger).

## 5. Nattlig bygging

Noe på nettsiden avhenger av datoen: «Månedens bilde», hvilke arrangementer som er kommende, rekkefølgen på
utgivelsene i julesesongen og ©-året. Cloudflare bygger bare når noe endres i repoet, så
`.github/workflows/rebuild.yml` ber Cloudflare bygge på nytt hver natt. Det trenger en deploy hook:

1. Cloudflare Dashboard → Workers & Pages → `frosta-historielag` → **Settings** → **Builds** → **Deploy hooks** →
   **Add deploy hook** (navn f.eks. «Nattlig», gren `main`). Kopier adressen.
2. GitHub → repoet → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**:
   navn `CLOUDFLARE_DEPLOY_HOOK`, verdi adressen fra steg 1.

Uten hemmeligheten gjør jobben ingenting. Den kan også kjøres for hånd under **Actions** → **Nightly rebuild**.

## Teste lokalt

`npm run dev`, åpne `http://localhost:4321/admin/index.html` i Chrome eller Edge og velg **Work with Local Repository**
(velg mappen med repoet). Endringene skrives da rett til filene lokalt, uten innlogging.

## Feilsøking

| Symptom | Årsak |
|---|---|
| Feilmelding om konfigurasjonen | Feil i `src/cms/config.ts`; kjør `npx vitest run tests/unit/cms.test.ts` |
| «OAuth is not configured» | `DECAP_OAUTH_ORIGIN` mangler eller er feil i miljøet Production (steg 2) |
| «GitHub ga ingen tilgangsnøkkel» (TOKEN_REQUEST_FAILED) | Feil Client ID/Secret, eller callback-URL-en i OAuth-appen stemmer ikke eksakt |
| «Innloggingen ble avbrutt» (AUTH_CODE_REQUEST_FAILED) | Redaktøren trykket Avbryt hos GitHub, eller appen ble avvist |
| «Innloggingen er utløpt» (CSRF_DETECTED) | Mer enn 10 minutter hos GitHub, eller innloggingen ble startet i en annen fane |
| Lagring feiler med 403/409 | Redaktøren mangler skrivetilgang, eller rulesettet mangler unntaket i steg 3 |
| Endringen synes ikke på nettsiden | Vent på Cloudflare-bygget; se byggeloggen hvis et bilde eller felt er ugyldig |
