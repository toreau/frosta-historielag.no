/**
 * Hand-written RSS and iCalendar output (no feed library: smaller audit
 * surface, and both formats are simple enough to test exhaustively).
 */
import { parseIsoDate } from "./format";

// ---------------------------------------------------------------- RSS

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** RFC 822 date for RSS, at 12:00 UTC so the calendar day never shifts. */
export function rfc822(isoDate: string): string {
  const d = parseIsoDate(isoDate);
  d.setUTCHours(12);
  return d.toUTCString();
}

export interface FeedItem {
  title: string;
  url: string;
  date: string;
  description: string;
}

export function rssFeed(channel: { title: string; url: string; description: string; feedUrl: string }, items: FeedItem[]): string {
  const entries = items
    .map(
      (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.url)}</link>
      <guid isPermaLink="true">${escapeXml(item.url)}</guid>
      <pubDate>${rfc822(item.date)}</pubDate>
      <description>${escapeXml(item.description)}</description>
    </item>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(channel.title)}</title>
    <link>${escapeXml(channel.url)}</link>
    <description>${escapeXml(channel.description)}</description>
    <language>nb-NO</language>
    <atom:link href="${escapeXml(channel.feedUrl)}" rel="self" type="application/rss+xml" />
${entries}
  </channel>
</rss>
`;
}

// ---------------------------------------------------------- iCalendar

/** Escapes TEXT values (RFC 5545 §3.3.11). */
export function escapeIcs(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Folds content lines at 75 octets (RFC 5545 §3.1), never splitting a character. */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let limit = 75;
  for (const char of line) {
    if (encoder.encode(current + char).length > limit) {
      parts.push(current);
      current = char;
      limit = 74; // continuation lines start with a space
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** Oslo wall-clock time → UTC instant (handles summer/winter time). */
export function osloToUtc(isoDate: string, clock: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  const [hh, mm] = clock.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const offsetMinutes = (instant: number) => {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Oslo",
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(new Date(instant));
    const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
    const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
    return (asUtc - instant) / 60000;
  };
  const first = guess - offsetMinutes(guess) * 60000;
  return new Date(guess - offsetMinutes(first) * 60000);
}

const icsUtc = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsDate = (isoDate: string) => isoDate.replace(/-/g, "");

function addDays(isoDate: string, days: number): string {
  const d = parseIsoDate(isoDate);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export interface CalendarEvent {
  uid: string;
  title: string;
  date: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  description?: string;
  url: string;
}

export function icsEvent(event: CalendarEvent, now = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Frosta Historielag//Arrangementer//NB",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.uid}`,
    `DTSTAMP:${icsUtc(now)}`,
  ];
  if (event.startTime) {
    const HOUR = 60 * 60 * 1000;
    const start = osloToUtc(event.date, event.startTime);
    const lastDay = event.endDate ?? event.date;
    // Without an end time, assume two hours on the last day (a multi-day event
    // ends on its end date, not two hours after it starts).
    let end = event.endTime ? osloToUtc(lastDay, event.endTime) : new Date(osloToUtc(lastDay, event.startTime).getTime() + 2 * HOUR);
    // 19:00–01:00 on one date runs past midnight: end on the next day.
    if (end <= start) end = osloToUtc(addDays(lastDay, 1), event.endTime ?? event.startTime);
    lines.push(`DTSTART:${icsUtc(start)}`, `DTEND:${icsUtc(end)}`);
  } else {
    lines.push(
      `DTSTART;VALUE=DATE:${icsDate(event.date)}`,
      `DTEND;VALUE=DATE:${icsDate(addDays(event.endDate ?? event.date, 1))}`
    );
  }
  lines.push(`SUMMARY:${escapeIcs(event.title)}`);
  if (event.location) lines.push(`LOCATION:${escapeIcs(event.location)}`);
  if (event.description) lines.push(`DESCRIPTION:${escapeIcs(event.description)}`);
  lines.push(`URL:${event.url}`, "END:VEVENT", "END:VCALENDAR");
  return lines.map(foldIcsLine).join("\r\n") + "\r\n";
}
