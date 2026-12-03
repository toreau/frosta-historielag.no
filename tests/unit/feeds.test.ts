import { describe, expect, it } from "vitest";
import { escapeIcs, escapeXml, foldIcsLine, icsEvent, osloToUtc, rfc822, rssFeed } from "../../src/lib/feeds";

describe("RSS", () => {
  it("escapes XML", () => {
    expect(escapeXml(`<a href="x">Tom & Jerry's</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&apos;s&lt;/a&gt;");
  });

  it("uses RFC 822 dates on the right calendar day", () => {
    expect(rfc822("2025-11-01")).toBe("Sat, 01 Nov 2025 12:00:00 GMT");
  });

  it("builds a feed with escaped items", () => {
    const xml = rssFeed(
      { title: "Nyheter", url: "https://example.org/aktuelt/", description: "Test", feedUrl: "https://example.org/rss.xml" },
      [{ title: "Bøker & kalender", url: "https://example.org/aktuelt/a/", date: "2024-01-14", description: "<b>Hei</b>" }]
    );
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain("<title>Bøker &amp; kalender</title>");
    expect(xml).toContain("&lt;b&gt;Hei&lt;/b&gt;");
    expect(xml).toContain('rel="self"');
  });
});

describe("iCalendar", () => {
  it("converts Oslo wall-clock time to UTC in winter and summer", () => {
    expect(osloToUtc("2026-02-26", "18:00").toISOString()).toBe("2026-02-26T17:00:00.000Z");
    expect(osloToUtc("2026-07-01", "18:00").toISOString()).toBe("2026-07-01T16:00:00.000Z");
  });

  it("escapes text values", () => {
    expect(escapeIcs("Kurs; slekt, Frosta\nLinje 2")).toBe("Kurs\\; slekt\\, Frosta\\nLinje 2");
  });

  it("folds long lines at 75 octets without splitting characters", () => {
    const folded = foldIcsLine(`DESCRIPTION:${"æøå ".repeat(40)}`);
    for (const line of folded.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, "")).toBe(`DESCRIPTION:${"æøå ".repeat(40)}`);
  });

  it("creates a timed event with CRLF line endings", () => {
    const ics = icsEvent(
      { uid: "a@b", title: "Årsmøte", date: "2026-02-26", startTime: "18:00", location: "Frosta skole", url: "https://example.org/x/" },
      new Date("2026-01-01T00:00:00Z")
    );
    expect(ics).toContain("DTSTART:20260226T170000Z\r\n");
    expect(ics).toContain("DTEND:20260226T190000Z\r\n");
    expect(ics).toContain("SUMMARY:Årsmøte\r\n");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toContain("\n");
  });

  it("creates an all-day event when there is no time", () => {
    const ics = icsEvent({ uid: "a@b", title: "Jubileum", date: "2024-03-16", url: "https://example.org/" });
    expect(ics).toContain("DTSTART;VALUE=DATE:20240316");
    expect(ics).toContain("DTEND;VALUE=DATE:20240317");
  });

  it("ends a multi-day event on its end date", () => {
    const ics = icsEvent({ uid: "a@b", title: "Utstilling", date: "2027-06-12", endDate: "2027-06-14", startTime: "10:00", url: "https://example.org/" });
    expect(ics).toContain("DTSTART:20270612T080000Z");
    expect(ics).toContain("DTEND:20270614T100000Z");
  });

  it("lets an event past midnight end the next day", () => {
    const ics = icsEvent({ uid: "a@b", title: "Julebord", date: "2026-12-05", startTime: "19:00", endTime: "01:00", url: "https://example.org/" });
    expect(ics).toContain("DTSTART:20261205T180000Z");
    expect(ics).toContain("DTEND:20261206T000000Z");
  });
});
