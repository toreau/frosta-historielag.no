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

/** 1914 → 1910 */
export function decadeOf(year: number): number {
  return Math.floor(year / 10) * 10;
}

/** 1910 → «1910-tallet» */
export function decadeLabel(decade: number): string {
  return `${decade}-tallet`;
}

/** Year label for the timeline: negative years are «f.Kr.». */
export function yearLabel(year: number, approx = false): string {
  const base = year < 0 ? `${Math.abs(year)} f.Kr.` : String(year);
  return approx ? `ca. ${base}` : base;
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
