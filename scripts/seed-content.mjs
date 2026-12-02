// One-off: writes the new content that previously lived hard-coded in
// .astro pages (or did not exist): places, timeline, landing page texts,
// product categories, the samlinger article and the old WordPress posts.
//
// Every fact comes from existing site content or the old WordPress site;
// timeline entries cite their source. Run after migrate-content.mjs.
// Deleted after the migration; kept in git history for reference.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { stringify } from "yaml";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const git = (...args) => execFileSync("git", args, { cwd: root, stdio: "pipe" });

function entry(collection, slug, data, body = "", images = []) {
  const dir = join(root, "src/content", collection, slug);
  mkdirSync(dir, { recursive: true });
  for (const image of images) placeImage(image, dir);
  const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
  writeFileSync(
    join(dir, "index.md"),
    `---\n${stringify(clean, { lineWidth: 0 }).trimEnd()}\n---\n\n${body.trim()}\n`
  );
}

/** Moves an image out of public/images (first use) or copies an earlier one. */
function placeImage(file, dir) {
  const fromPublic = join(root, "public/images", file);
  const kept = join(root, ".migrated-images", file);
  const target = join(dir, file);
  if (existsSync(fromPublic)) {
    mkdirSync(join(root, ".migrated-images"), { recursive: true });
    copyFileSync(fromPublic, kept);
    git("mv", fromPublic, target);
  } else if (existsSync(kept)) {
    copyFileSync(kept, target);
  } else {
    throw new Error(`Image not found: ${file}`);
  }
}

const point = (lat, lon) => JSON.stringify({ type: "Point", coordinates: [lon, lat] });
const SSR = "Kartverket, stedsnavn (SSR)";

// ------------------------------------------------------------------ places
entry("places", "tinghaugen", {
  name: "Tinghaugen",
  subtitle: "Frostatinget",
  type: "kulturminne",
  location: point(63.56845, 10.70414),
  locationSource: SSR,
  showOnMap: true,
  period: "ca. 900 – 1500-tallet",
  summary: "Her lå Frostatinget, en av de eldste lovgivende forsamlingene i Norge. Opptil 500 utsendinger møttes her i juni hvert år.",
  image: "tinghaugen-1945.jpg",
  imageAlt: "Folkemengde med flagg samlet ved Tinghaugen 17. mai 1945",
  imageCaption: "Tinghaugen 17. mai 1945",
  order: 1,
}, `
Tinghaugen på Logtun er et av Norges viktigste historiske steder. Her lå **Frostatinget**, en av de eldste lovgivende forsamlingene i Norge. Opptil 500 utsendinger møttes her i juni hvert år.

- **I bruk:** fra ca. år 900 til 1500-tallet
- **Flyttet til:** Trondheim på 1500-tallet
- **Omfattet:** 8 trønderfylker + Namdal, Nordmøre, Romsdal og Oppdal

> «At lögum skal land vårt byggja, en eigi at ulögum øyda»
>
> Med lov skal landet vårt bygges, og ikke med ulov ødes. Innskrift på minnebautaen fra 1914.

![Tinghaugen ca. 1935](tinghaugen-1935.jpg)
`, ["tinghaugen-1945.jpg", "tinghaugen-1935.jpg"]);

entry("places", "logtun-kirke", {
  name: "Logtun kirke",
  type: "kirke",
  location: point(63.56719, 10.70182),
  locationSource: SSR,
  showOnMap: true,
  period: "Middelalderen",
  summary: "Middelalderkirke ved siden av Tinghaugen. Sognekirke for Frosta fram til 1860-tallet, restaurert og gjenåpnet i 1951.",
  image: "logtun-kirke.jpg",
  imageAlt: "Logtun kirke, hvit steinkirke med kirkegård, fotografert i 2016",
  imageCaption: "Logtun kirke i 2016",
  order: 2,
}, `
Logtun kirke er en **middelalderkirke** som ligger ved siden av Tinghaugen. Kirken var sognekirke for Frosta fram til 1860-tallet, da nye Frosta kirke ble bygget.

Etter å ha stått til forfall i mange år, ble kirken restaurert og **gjenåpnet i 1951**. I dag er Logtun kirke et vakkert kulturminne og brukes fortsatt ved spesielle anledninger.
`, ["logtun-kirke.jpg"]);

entry("places", "tautra-kloster", {
  name: "Tautra kloster",
  type: "kulturminne",
  location: point(63.57544, 10.61503),
  locationSource: `${SSR}: gården Tautra (tilnærmet plassering av klosterruinen)`,
  showOnMap: true,
  period: "1207–1537",
  summary: "Cistercienserkloster på øya Tautra, grunnlagt i 1207 og i drift fram til reformasjonen i 1537.",
  image: "tautra-kloster.jpg",
  imageAlt: "Murrester av Tautra klosterruin i gress",
  imageCaption: "Tautra klosterruin",
  order: 3,
}, `
Tautra kloster ble grunnlagt som et **cistercienserkloster i 1207**. Klosteret lå på øya Tautra i Trondheimsfjorden og var i drift fram til reformasjonen i 1537.

Ruinene av klosteret er fortsatt synlige i dag og er et populært utfartsmål. I moderne tid er det etablert et nytt cistercienserkloster like ved de gamle ruinene.
`, ["tautra-kloster.jpg"]);

entry("places", "evenhus", {
  name: "Helleristningene ved Evenhus",
  type: "kulturminne",
  location: point(63.55309, 10.676),
  locationSource: `${SSR}: gården Evenhus (tilnærmet plassering av feltet)`,
  showOnMap: true,
  period: "ca. 1500 f.Kr.",
  summary: "Det største helleristningsfeltet på Frosta, med rundt 100 figurer fra ca. 1500 f.Kr.",
  image: "evenhus-helleristninger-1.jpg",
  imageAlt: "Helleristningene ved Evenhus – hovedfeltet med båter og hvalfigurer",
  imageCaption: "Hovedfeltet med båter og sjødyr.",
  imageCredit: "Foto: Theodor Petersen, CC0, Wikimedia Commons",
  order: 4,
}, `
Ved Evenhus finner vi det **største helleristningsfeltet på Frosta** med rundt 100 figurer fra ca. 1500 f.Kr. De fleste figurene har tilknytning til fiske og fangst, og gir et fascinerende innblikk i livet for over 3 500 år siden.

![Helleristningene ved Evenhus – nisefigurer](evenhus-helleristninger-2.jpg)

Sjødyrene som er avbildet er trolig niser. Foto: Line Birgitte Moe, CC BY-SA, Wikimedia Commons.
`, ["evenhus-helleristninger-1.jpg", "evenhus-helleristninger-2.jpg"]);

entry("places", "frosta-kirke", {
  name: "Frosta kirke",
  type: "kirke",
  location: point(63.5872, 10.75395),
  locationSource: SSR,
  showOnMap: true,
  period: "1860-tallet –",
  summary: "Sognekirke for Frosta siden 1860-tallet, da den overtok etter Logtun kirke.",
  order: 5,
});

entry("places", "tun", {
  name: "Tun",
  subtitle: "Historielagets kontor",
  type: "bygning",
  location: point(63.58283, 10.75943),
  locationSource: "Kartverket, adresseregisteret (Frostavegen 1722)",
  showOnMap: true,
  summary: "Historielagets kontor i Frostavegen 1722, åpent de fleste mandager.",
  order: 6,
});

const stubs = [
  ["gullberget", "Gullberget", "natur", 63.54029, 10.65094],
  ["asholmen", "Åsholmen", "natur", 63.66977, 10.87447],
  ["smaland", "Småland", "grend", 63.59764, 10.70543],
  ["vagen", "Vågen", "gard", 63.58608, 10.80616],
  ["holmberget", "Holmberget", "kai", 63.5817, 10.67294],
  ["kvitsandvika", "Kvitsandvika", "natur", 63.58083, 10.80444],
  ["liavatnet", "Liavatnet", "natur", 63.59812, 10.78411],
  ["mostad", "Mostad", "kai", 63.56042, 10.6976],
  ["neset-skole", "Neset skole", "skole", 63.54916, 10.66777],
  ["hernes", "Hernes", "gard", 63.55132, 10.66468],
  ["skogbrynet", "Skogbrynet", "grend", 63.59338, 10.73116],
];
for (const [slug, name, type, lat, lon] of stubs) {
  entry("places", slug, { name, type, location: point(lat, lon), locationSource: SSR, showOnMap: false, order: 100 });
}

// ---------------------------------------------------------------- timeline
const HIST = "Historieside (tidligere historie.astro)";
const HUNDRE = "«Historielaget gjennom 100 år» (Om oss)";
const OMOSS = "Om oss-siden (tidligere om-oss.astro)";
const tl = (slug, data, body = "") => entry("timeline", slug, data, body);

tl("evenhus-helleristninger", { year: -1500, approx: true, title: "Helleristningene ved Evenhus", place: "evenhus", source: HIST },
  "Rundt 100 figurer, de fleste med tilknytning til fiske og fangst.");
tl("frostatinget", { year: 900, approx: true, label: "ca. 900", title: "Frostatinget samles på Tinghaugen", place: "tinghaugen", source: HIST },
  "En av de eldste lovgivende forsamlingene i Norge. Opptil 500 utsendinger møttes her i juni hvert år.");
tl("tautra-kloster", { year: 1207, title: "Tautra kloster grunnlegges", place: "tautra-kloster", source: HIST },
  "Cistercienserkloster på øya Tautra i Trondheimsfjorden.");
tl("vagnaberg-kyrkje", { year: 1530, label: "1530-årene", title: "Vagnaberg kyrkje står til 1530-årene", source: HUNDRE },
  "Historielaget reiste i 1938 en bauta ved Vangberg til minne om kirken.");
tl("reformasjonen", { year: 1537, title: "Reformasjonen: Tautra kloster legges ned", place: "tautra-kloster", source: HIST });
tl("tinget-til-trondheim", { year: 1550, label: "1500-tallet", title: "Frostatinget flyttes til Trondheim", place: "tinghaugen", source: HIST });
tl("konfirmantlister", { year: 1752, yearEnd: 1816, title: "Konfirmantlistene for Logtun kirke", link: "/historie/samlinger/", source: "Konfirmanter 1752–1816 (tidligere samlinger.astro)" },
  "Listene er digitalisert av historielaget og er en verdifull kilde for slektsgransking.");
tl("ny-frosta-kirke", { year: 1860, label: "1860-tallet", title: "Ny Frosta kirke bygges", place: "frosta-kirke", source: HIST },
  "Logtun kirke er ikke lenger sognekirke for Frosta.");
tl("bygdemuseet", { year: 1908, title: "Frosta Bygdemuseum opprettes", source: OMOSS },
  "Etter initiativ fra Hans A. Vold, som tok vare på gamle gjenstander som sto i fare for å forsvinne.");
tl("minnebautaen", { year: 1914, title: "Minnebautaen på Tinghaugen", place: "tinghaugen", source: HIST },
  "Med innskriften «At lögum skal land vårt byggja, en eigi at ulögum øyda».");
tl("frostaboka", { year: 1918, title: "Frostaboka «Frosta i gammel og ny tid»", source: HUNDRE },
  "Etter at historielaget var etablert, tok laget ansvar for boka.");
tl("historielaget-stiftes", { year: 1924, title: "Frosta Historielag stiftes 9. mars", link: "/om-oss/", source: OMOSS },
  "«Nogle faa mænd» møttes for å stifte laget. Initiativtaker og første formann (1924–1935) var Hans A. Vold.");
tl("steinene-pa-tinghaugen", { year: 1929, title: "Steinene på Tinghaugen kommer opp", place: "tinghaugen", source: HUNDRE },
  "Sommeren 1929, i samarbeid med Landbrukslaget og kommunen.");
tl("bautaen-ved-vangberg", { year: 1938, title: "Bautaen ved Vangberg reises", source: HUNDRE },
  "Reist 11. september 1938 til minne om gamle Vagnaberg kyrkje.");
tl("borgstua", { year: 1948, title: "Borgstua fra Mo prestegård berges", source: HUNDRE },
  "Stua ble flyttet og brukt til bygdemuseum på Lein, og senere flyttet til Logtun.");
tl("logtun-gjenapnes", { year: 1951, title: "Logtun kirke gjenåpnes", place: "logtun-kirke", source: HIST },
  "Etter mange år i forfall ble kirken restaurert.");
tl("kongens-fortjenstmedalje", { year: 1952, title: "Hans A. Vold får Kongens fortjenstmedalje i gull", source: OMOSS });
tl("frostaboka-bind-3", { year: 1989, title: "Frostaboka bind 3 kommer ut", source: HUNDRE }, "Generell historie om bygda.");
tl("frostatingslova", { year: 1994, title: "«Frostatingslova» gis ut", source: HUNDRE }, "I samarbeid med Det Norske Samlaget.");
tl("historisk-kalender", { year: 1999, title: "Den første historiske kalenderen", source: HUNDRE },
  "Historielaget har gitt ut kalender med historiske bilder hvert år siden.");
tl("torkhuset", { year: 2012, yearEnd: 2013, title: "Tørkhuset ved Skogtrøa restaureres", source: HUNDRE },
  "Under oppsyn av Norsk Kulturminnefond.");
tl("nye-lokaler-tun", { year: 2020, title: "Historielaget flytter til nye lokaler på Tun", place: "tun", source: HUNDRE });
tl("informasjon-tinghaugen", { year: 2023, title: "Informasjonstavler ved Tinghaugen", place: "tinghaugen", source: HUNDRE },
  "Like før jul 2023, som ledd i arbeidet med Frostating Utvalgte Kulturlandskap.");
tl("hundrearsjubileet", { year: 2024, title: "Historielagets 100-årsjubileum", link: "/om-oss/jubileumsmarkering/", source: HUNDRE },
  "Markert med et åpent arrangement i Magnushallen 16. mars 2024.");
tl("skilt-gullberget", { year: 2025, title: "Nytt skilt ved Gullberget", place: "gullberget", link: "/aktuelt/nytt-skilt-gullberget/", source: "Nyheten «Nytt skilt ved Gullberget»" });

// ----------------------------------------------------------- landing pages
const landing = (slug, data, body, images = []) =>
  entry("pages", slug, { section: "landing", ...data }, body, images);

landing("forside", {
  title: "Historien er nøkkelen til å forstå framtiden",
  ingress: "Frosta Historielag har i over 100 år tatt vare på og formidlet Frostas rike historie – fra Frostatinget til bygda i dag.",
  image: "tinghaugen-1945.jpg",
  imageAlt: "Folkemengde med flagg samlet ved Tinghaugen 17. mai 1945",
  imageCaption: "Tinghaugen 17. mai 1945",
}, `
Frosta Historielag ble stiftet 9. mars 1924. Vi gir ut bøker, arrangerer kurs og foredrag, hjelper med slektsgransking og forvalter et stort arkiv av fotografier og dokumenter.
`, ["tinghaugen-1945.jpg"]);

landing("historie", {
  title: "Historie",
  ingress: "Fra Frostatinget til i dag – steder, hendelser og kilder fra Frostas historie.",
}, `
Frosta har en lang og rik historie. Her finner du de viktigste historiske stedene, en tidslinje over Frostas historie og historielagets egne kilder og artikler.
`);

landing("bildearkiv", {
  title: "Bildearkiv",
  ingress: "Historiske fotografier fra Frosta – portretter, landskap, arbeid og dagligliv.",
}, `
Historielaget har skannet rundt 28 000 bilder. Her viser vi et utvalg. Kjenner du igjen personer eller steder, eller har du bilder du vil dele? Ta gjerne kontakt.

Historielaget har også en samling av historiske filmer fra Frosta.
`);

landing("aktuelt", {
  title: "Aktuelt",
  ingress: "Nyheter, arrangementer og aktiviteter i historielaget.",
}, `
Har du ideer til kurs eller foredrag? Vi hjelper deg gjerne med planlegging og gjennomføring.
`);

landing("slekt", {
  title: "Slektsgransking",
  ingress: "Finn dine røtter på Frosta.",
}, `
Frosta Historielag har bygget opp omfattende ressurser for deg som vil finne slektningene dine på Frosta og i Åsen. Enten du er nybegynner eller erfaren slektsgransker, har vi verktøyene du trenger.

## Frostabasen

En omfattende digital kildebase med ca. 10 000 bilder, kart, slektsdata og dokumenter. Inneholder også mye materiale fra Åsen, og lenker deg til Frostabøkene. [Les mer om Frostabasen](/produkter/frostabasen/).

## Kurs og veiledning

Historielaget arrangerer kurs i slektsgransking. Lær hvordan du bruker Digitalarkivet, Nasjonalbiblioteket og Frostabasen for å finne slektninger – også de som flyttet ut. [Se hva som skjer](/hva-skjer/).

## Historiske kilder

Vi har digitalisert konfirmantlister for Logtun kirke fra perioden 1752–1816. Dette er verdifulle primærkilder for slektsgransking. [Se konfirmantlistene](/historie/samlinger/).

## Frostabøkene

Frostas historie i 13 bind – gårder, slekter, hendelser og dagligliv. En uvurderlig kilde for alle som driver slektsgransking. [Se alle bind](/produkter/frostabokene/).

## Trenger du hjelp?

Kontakt oss på kontoret, eller kom innom en mandag – vi hjelper deg gjerne i gang med slektsgranskingen.
`);

landing("produkter", {
  title: "Produkter",
  ingress: "Bøker, kalendere, smykker og mer.",
}, `
Alle produktene kan kjøpes på kontoret vårt på Tun, eller bestilles på e-post. Vi sender gjerne det du ønsker å kjøpe!
`);

landing("om-oss", {
  title: "Om oss",
  ingress: "Frosta Historielag ble stiftet 9. mars 1924 og har i over 100 år arbeidet for å ta vare på og formidle Frostas historie.",
  image: "hans-a-vold.jpg",
  imageAlt: "Portrett av Hans A. Vold",
  imageCaption: "Hans A. Vold (1870–1962), stifter av Frosta Historielag og Frosta Bygdemuseum",
}, `
## Vår historie

Frosta Historielag ble stiftet 9. mars 1924, da «nogle faa mænd» møttes for å diskutere dannelsen av et historielag for Frosta.

Initiativtakeren var husmannen og lokalhistorikeren **Hans A. Vold** (1870–1962). Han ble også historielagets første formann – fra 1924 til 1935. Den samme Hans A. Vold tok på begynnelsen av 1900-tallet initiativ til å ta vare på gamle gjenstander som sto i fare for å forsvinne. Dette førte til opprettelsen av **Frosta Bygdemuseum** i 1908.

For sitt utrettelige arbeid som lokalhistoriker og slektsgransker fikk Hans A. Vold **Kongens fortjenstmedalje i gull** i 1952.

## Ildsjelprisen

![Ildsjelprisen](ildsjelprisen-2023.jpg)

Ildsjelprisen er tildelt Roar Lindgaard (2016), Bjørn Olav Juberg (2022) og Lilly Eriksen (2023).
`, ["hans-a-vold.jpg", "ildsjelprisen-2023.jpg"]);

landing("bli-medlem", {
  title: "Bli medlem",
  ingress: "Støtt arbeidet med å ta vare på Frostas historie.",
}, `
## Som medlem får du

- historielagets årbok tilsendt
- medlemsnytt med informasjon om arrangementer
- invitasjon til årsmøte og medlemsarrangementer
- mulighet til å delta i historielagets arbeid
`);

landing("personvern", {
  title: "Personvern",
  ingress: "Slik behandler Frosta Historielag opplysninger om deg.",
}, `
## Innmelding

Når du melder deg inn via skjemaet på [Bli medlem](/bli-medlem/), sender du oss navn, e-postadresse og eventuelt telefonnummer, medlemskapstype og en melding. Opplysningene brukes bare til å registrere og følge opp medlemskapet ditt, og deles ikke med andre.

Skjemaet sendes via tjenesten FormSubmit (formsubmit.co), som videresender innholdet som e-post til historielaget. Vi oppbevarer opplysningene så lenge du er medlem. Ønsker du innsyn, retting eller sletting, kan du kontakte oss.

## Nettstedet

Nettstedet bruker ikke informasjonskapsler (cookies) og har ingen sporing eller analyseverktøy. Nettstedet driftes hos Cloudflare, som av sikkerhetshensyn kan føre tekniske logger over besøk. Én side har en innebygd video fra YouTube; den lastes fra youtube-nocookie.com.

## Kontakt

Spørsmål om personvern kan rettes til historielaget på e-post.
`);

// ------------------------------------------------------- samlinger article
entry("pages", "samlinger", {
  title: "Konfirmanter 1752–1816",
  ingress: "Digitaliserte konfirmantlister fra kirkebøkene for Logtun kirke – en verdifull primærkilde for slektsgransking.",
  section: "historie",
  places: ["logtun-kirke"],
  facts: [
    { value: "1752–1816", label: "Periode" },
    { value: "2 500+", label: "Navngitte konfirmanter" },
    { value: "28", label: "Årskull med konfirmasjon" },
  ],
  order: 1,
}, `
Disse konfirmantlistene er digitalisert fra kirkebøkene for Logtun kirke (også kalt Loktu kirke) på Frosta. Listene dekker perioden 1752–1816.

## Om samlingen

Konfirmantlistene er hentet fra de originale kirkebøkene for Logtun kirke. Hver post inneholder navn, dato og ofte gårdsnavn – avgjørende informasjon for slektsgransking.

Listen ble ført av sognepresten og inneholder både gutter (drenge) og jenter (piger). Mange av navnene har tilknytning til kjente Frosta-gårder som Vangberg, Moxnes, Logtun, Juberg og Hernes.

Det ble ikke holdt konfirmasjon hvert år – enkelte år er det ingen oppføringer. I 1758 ble det registrert 53 konfirmanter, men navnene er dessverre ikke oppgitt i kirkeboken.

## Få tilgang til listene

De fullstendige konfirmantlistene er tilgjengelige i vårt arkiv. Kontakt oss for å få tilsendt en kopi.

## Visste du?

De tidligste listene er fra 1752. Konfirmantene var som regel mellom 14 og 20 år gamle. Mange av slektsnavnene i listene går igjen i dagens Frosta – kanskje finner du dine egne forfedre her.
`);

// ---------------------------------------------------- product categories
const cat = (slug, data, body = "", images = []) => entry("product-categories", slug, data, body, images);

cat("frostabokene", {
  title: "Frostabøkene",
  ingress: "Historielagets bokserie om Frostas historie – gårder, slekter, hendelser og dagligliv gjennom tidene.",
  order: 1,
  image: "frostaboka-bind-11.jpg",
  imageAlt: "Omslaget til Frostaboka bind XI",
  offers: [
    { label: "Frostaboka III + IV", price: 500 },
    { label: "Full serie (alle 13 bind)", price: 4000 },
  ],
}, "", ["frostaboka-bind-11.jpg"]);

cat("frostabasen", {
  title: "Frostabasen",
  ingress: "En omfattende kildebase for slektsgransking og lokalhistorisk arbeid på Frosta – og mye fra Åsen.",
  order: 2,
  image: "frostabasen.jpg",
  imageAlt: "Frostabasen",
  orderSubject: "Frostabasen",
}, `
Frostabasen versjon 3.2 er en omfattende kildebase utviklet for slektsgransking og lokalhistorisk arbeid på Frosta. Basen inneholder også svært mye materiale fra Åsen.

## Innhold

- ca. 8–10 000 historiske bilder
- kildeoversikt med referanser
- lenker til de fleste Frostabøkene
- kart og historiske dokumenter
- omfattende slektsdata

Frostabasen er et uvurderlig hjelpemiddel for alle som har interesse for slekt og lokalhistorie. Basen selges på kontoret vårt på Tun. Se også [Frostabasen.no](https://frostabasen.no) for mer informasjon og demonstrasjon.
`, ["frostabasen.jpg"]);

cat("kalender", {
  title: "Frostakalenderen",
  ingress: "Hvert år gir historielaget ut en kalender med historiske bilder fra bygda.",
  order: 3,
  image: "kalender.jpg",
  imageAlt: "Frostakalenderen",
}, `
Kalenderen inneholder gamle bilder med varierte temaer – idrett, landbruk, skole, dagligliv og mer.
`, ["kalender.jpg"]);

cat("arbok", {
  title: "Årbok",
  ingress: "Historielagets årbok med artikler om Frostas historie og kultur.",
  order: 4,
  orderSubject: "Årbok",
}, `
Historielagets årbok inneholder artikler om Frostas historie, kulturminner, slektshistorie og lokalhistoriske emner. Årboka utgis årlig og sendes til alle medlemmer.

Eldre utgaver kan kjøpes på kontoret eller bestilles på e-post.
`);

cat("smykker", {
  title: "Smykker",
  ingress: "Historiske smykker inspirert av arkeologiske funn fra Frosta, laget av anerkjente norske gullsmeder.",
  order: 5,
  image: "frostabrosje.jpg",
  imageAlt: "Frostabrosja",
}, "Hvert smykke har sin egen historie.", ["frostabrosje.jpg"]);

cat("div-boker", {
  title: "Div. bøker",
  ingress: "Andre lokalhistoriske bøker og hefter.",
  order: 6,
}, `
Frosta Historielag har mange gamle og fine bøker til salgs. Her er et lite utdrag. Stikk gjerne innom kontoret en mandag for kaffe, en god prat og for å se hva vi har.
`);

// --------------------------------------------- news from the WordPress site
entry("news", "salg-av-vare-utgivelser", {
  title: "Salg av våre utgivelser",
  date: "2023-11-30",
  ingress: "Frostakalenderen for 2024, årboka, Frostabøkene, Frostabasen og mer blir til salgs på vår stand på Coop Frosta i desember.",
}, `
Frostakalenderen for 2024, årboka, Frostabøkene, Frostabasen og en del annet blir til salgs på vår stand på Coop Frosta fra kl. 11.00 til 17.00 på følgende datoer i desember: 1., 2., 7., 8., 9., 14., 15., 16., 18., 19., 20. og 21.12.2023.

Det vil også være mulig å få tak i dette på kontoret vårt på Tun, Frostavegen 1722, eller få tilsendt det du ønsker å kjøpe. Bestill gjerne på e-post.
`);

entry("news", "foredrag-og-kurs-2023", {
  title: "Foredrag og kurs i 2023",
  date: "2023-12-07",
  ingress: "Gjennom 2023 arrangerte historielaget kurs i Frostabasen og foredrag om blant annet utvandringen fra Trøndelag.",
}, `
## Gratis kurs i Frostabasen

Kurset ble holdt i historielagets lokaler på Tun onsdag 15. mars 2023. Finn Karlsen, som har laget basen, viste mange av mulighetene i Frostabasen.

## Kåseri om utvandringen fra Trøndelag

Jostein Molde kåserte om utvandringen fra Trøndelag i Biblioteket Frosta torsdag 16. mars 2023, i samarbeid med Frosta bibliotek og Den kulturelle spaserstokken. Like i underkant av 1000 fra Frosta utvandret til Australia, Canada og ikke minst til USA i årene 1840–1930. Av disse kom rundt 100 tilbake. I 2020 ga Molde ut boka «Det bli itj nå tå før trønderan kjæm. Utvandringen fra Trøndelag 1837–1930».

## Foredrag og film med Roger Albrigtsen

Foredrag og film ved forfatter Roger Albrigtsen i Magnushallen søndag 10. september, i samarbeid med Den kulturelle spaserstokken.
`);

entry("news", "100-arsjubileum", {
  title: "100-årsjubileum",
  date: "2024-01-14",
  ingress: "Frosta Historielag starter feiringen av 100-årsjubileet 16. mars.",
}, "Følg med – programmet kommer.");

entry("news", "jubileumsmarkering-i-magnushallen", {
  title: "Jubileumsmarkering i Magnushallen",
  date: "2024-02-11",
  ingress: "Program for historielagets 100-årsmarkering i Magnushallen lørdag 16. mars 2024 – et gratis arrangement åpent for alle.",
}, `
## I kantina kl. 11.00–16.30

- kaffesalg
- salg av våre lokalhistoriske bøker til reduserte priser (ikke Frostabøkene)
- bildequiz og gjenstandsquiz

## I Magnushallen kl. 12.00–15.30

- 12.00: Velkommen ved Bjørn Olav Juberg
- 12.15: Knut Arne Rein: Foredrag om Hans Vold
- 13.15: Finn Karlsen: Frostabasen
- 14.15: Bilder fra Frosta ved Johan Ole Kjelstad og Roar Lindgaard
- 15.00: 100-årsberetning – Bjørn Olav Juberg
- 15.30: Avslutning

Det blir korte pauser mellom innslagene, med mulighet for å gå litt «inn og ut», for eksempel for å kjøpe kaffe eller bøker i kantina. Velkommen!
`);

console.log("Seeded places, timeline, landing pages, samlinger, product categories and news.");
