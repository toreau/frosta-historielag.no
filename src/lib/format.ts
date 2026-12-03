/** Norwegian formatting helpers (nb-NO). */

const NBSP = "\u00a0";

/** «kr 150,-» — whole kroner, Norwegian style with a non-breaking space. */
export function formatPrice(kroner: number): string {
  const grouped = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 0 }).format(kroner);
  return `kr${NBSP}${grouped},-`;
}

const fullDate = new Intl.DateTimeFormat("nb-NO", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const dayMonth = new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "long", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("nb-NO", { weekday: "long", timeZone: "UTC" });

/** Parses a plain `YYYY-MM-DD` date as a UTC calendar date (no timezone drift). */
export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
}

/** «26. februar 2026» */
export function formatDate(iso: string): string {
  return fullDate.format(parseIsoDate(iso));
}

/** «26. februar» */
export function formatDayMonth(iso: string): string {
  return dayMonth.format(parseIsoDate(iso));
}

/** «torsdag» */
export function formatWeekday(iso: string): string {
  return weekday.format(parseIsoDate(iso));
}

/** Today's date in Norway as `YYYY-MM-DD` (build-time default for upcoming/past). */
export function osloToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Oslo" }).format(now);
}

/**
 * When an annual report meets the members: «Lagt fram på årsmøtet 26. februar
 * 2026» once the meeting is past, «Legges fram …» before it. Without a meeting
 * date the report goes to the next year's meeting.
 */
export function meetingLabel(report: { year: number; meetingDate?: string }, today = osloToday()): string {
  if (report.meetingDate) {
    return `${report.meetingDate <= today ? "Lagt fram" : "Legges fram"} på årsmøtet ${formatDate(report.meetingDate)}`;
  }
  const meetingYear = report.year + 1;
  const thisYear = Number(today.slice(0, 4));
  if (meetingYear < thisYear) return `Lagt fram på årsmøtet ${meetingYear}`;
  return meetingYear > thisYear ? `Legges fram på årsmøtet ${meetingYear}` : `Årsmøtet ${meetingYear}`;
}

const ROMAN: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };

/** «XIII» → 13 (case-insensitive; 0 for anything that isn't a Roman numeral). */
export function romanToInt(numeral: string): number {
  const digits = [...numeral.toUpperCase()].map((c) => ROMAN[c]);
  if (digits.length === 0 || digits.some((d) => d === undefined)) return 0;
  return digits.reduce((sum, d, i) => (d < (digits[i + 1] ?? 0) ? sum - d : sum + d), 0);
}

/** 1914 → 1910 */
export function decadeOf(year: number): number {
  return Math.floor(year / 10) * 10;
}

/** 1910 → «1910-tallet» */
export function decadeLabel(decade: number): string {
  return `${decade}-tallet`;
}

const monthYear = new Intl.DateTimeFormat("nb-NO", { month: "long", year: "numeric", timeZone: "UTC" });

/** A loose date from the CMS: «2023» → «2023», «2023-12» → «desember 2023», «2024-03-09» → «9. mars 2024». */
export function formatLooseDate(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDate(value);
  if (/^\d{4}-\d{2}$/.test(value)) return monthYear.format(parseIsoDate(`${value}-01`));
  return value;
}

/** Year label for the timeline: negative years are «f.Kr.». */
export function yearLabel(year: number, approx = false): string {
  const base = year < 0 ? `${Math.abs(year)} f.Kr.` : String(year);
  return approx ? `ca. ${base}` : base;
}

/** The label of a timeline entry everywhere it is shown: its own label, or the year (span). */
export function timelineLabel(entry: { label?: string; year: number; yearEnd?: number; approx?: boolean }): string {
  if (entry.label) return entry.label;
  const start = yearLabel(entry.year, entry.approx);
  return entry.yearEnd !== undefined && entry.yearEnd !== entry.year ? `${start}–${yearLabel(entry.yearEnd)}` : start;
}

const sentences = new Intl.Segmenter("nb", { granularity: "sentence" });

/**
 * The first sentence of a text. Uses the locale's sentence rules, so ordinals
 * and abbreviations («17. mai», «ca. 1880», «bl.a.») don't end it.
 */
export function firstSentence(text = ""): string {
  const first = sentences.segment(text.trim())[Symbol.iterator]().next().value;
  return first ? first.segment.trim() : "";
}

/** Plain-text excerpt of Markdown for meta descriptions (no headings, links or markup). */
export function excerpt(markdown = "", max = 160): string {
  const text = markdown
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .split("\n")
    .filter((line) => !/^\s*(#{1,6}\s|\||-{3,}|\*{3,})/.test(line))
    .map((line) => line.replace(/^\s*(>|[-*+]|\d+\.)\s+/, ""))
    .join(" ")
    .replace(/[*_`]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max / 2)).replace(/[\s,.;:–-]+$/, "")}…`;
}

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/**
 * Escapes text for HTML and turns *word* into <em>word</em>, so editors can
 * stress a word in a display title from the CMS. Nothing else becomes markup.
 */
export function emphasisHtml(text: string): string {
  const escaped = text.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
  return escaped.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
}

/** The same text without the emphasis stars (for titles and meta tags). */
export function stripEmphasis(text: string): string {
  return text.replace(/\*([^*\n]+)\*/g, "$1");
}
