import { describe, expect, it } from "vitest";
import {
  decadeLabel,
  decadeOf,
  emphasisHtml,
  excerpt,
  firstSentence,
  formatDate,
  formatDayMonth,
  formatLooseDate,
  formatPrice,
  formatWeekday,
  meetingLabel,
  osloToday,
  parseIsoDate,
  romanToInt,
  stripEmphasis,
  timelineLabel,
  yearLabel,
} from "../../src/lib/format";

const NBSP = "\u00a0";

describe("format", () => {
  it("formats prices the Norwegian way", () => {
    expect(formatPrice(150)).toBe(`kr${NBSP}150,-`);
    // nb-NO groups thousands with a narrow no-break space or no-break space.
    expect(formatPrice(4000)).toMatch(/^kr\u00a04[\u00a0\u202f]000,-$/);
  });

  it("formats dates without timezone drift", () => {
    expect(formatDate("2026-02-26")).toBe("26. februar 2026");
    expect(formatDayMonth("2024-03-16")).toBe("16. mars");
    expect(formatWeekday("2026-02-26")).toBe("torsdag");
    expect(parseIsoDate("2024-01-01").toISOString()).toBe("2024-01-01T00:00:00.000Z");
  });

  it("finds today's date in Norway", () => {
    // 23:30 UTC on 31 Dec is already 1 Jan in Oslo (UTC+1).
    expect(osloToday(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
    // 21:30 UTC in June is 23:30 in Oslo (UTC+2): same day.
    expect(osloToday(new Date("2026-06-15T21:30:00Z"))).toBe("2026-06-15");
  });

  it("handles decades and years before Christ", () => {
    expect(decadeOf(1914)).toBe(1910);
    expect(decadeLabel(1950)).toBe("1950-tallet");
    expect(yearLabel(1207)).toBe("1207");
    expect(yearLabel(-1500, true)).toBe("ca. 1500 f.Kr.");
    expect(yearLabel(900, true)).toBe("ca. 900");
  });

  it("turns *stars* into emphasis and escapes everything else", () => {
    expect(emphasisHtml("Historien er *nøkkelen* til å forstå framtiden")).toBe(
      "Historien er <em>nøkkelen</em> til å forstå framtiden"
    );
    expect(emphasisHtml('<img src=x onerror="alert(1)"> & *ord*')).toBe(
      "&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; <em>ord</em>"
    );
    expect(emphasisHtml("Ingen stjerner, bare 2 * 3")).toBe("Ingen stjerner, bare 2 * 3");
    expect(stripEmphasis("Historien er *nøkkelen*")).toBe("Historien er nøkkelen");
  });
});

describe("loose dates and timeline labels", () => {
  it("formats a year, a month or a full date", () => {
    expect(formatLooseDate("2023")).toBe("2023");
    expect(formatLooseDate("2023-12")).toBe("desember 2023");
    expect(formatLooseDate("2024-03-09")).toBe("9. mars 2024");
  });

  it("labels a timeline entry with its own label, its year or its span", () => {
    expect(timelineLabel({ year: 1924 })).toBe("1924");
    expect(timelineLabel({ year: 2012, yearEnd: 2013 })).toBe("2012–2013");
    expect(timelineLabel({ year: -500, yearEnd: -400, approx: true })).toBe("ca. 500 f.Kr.–400 f.Kr.");
    expect(timelineLabel({ year: 900, label: "ca. 900" })).toBe("ca. 900");
    expect(timelineLabel({ year: 1951, yearEnd: 1951 })).toBe("1951");
  });
});

describe("first sentence", () => {
  it("does not stop at ordinals and abbreviations", () => {
    expect(firstSentence("Historielaget ble stiftet 9. mars 1924 på Frosta. Siden har det vokst.")).toBe(
      "Historielaget ble stiftet 9. mars 1924 på Frosta."
    );
    expect(firstSentence("Over 28 000 bilder fra ca. 1880 til i dag. Se dem her.")).toBe("Over 28 000 bilder fra ca. 1880 til i dag.");
    expect(firstSentence("Finn dine røtter på Frosta og i Åsen. Vi hjelper deg.")).toBe("Finn dine røtter på Frosta og i Åsen.");
    expect(firstSentence("")).toBe("");
  });
});

describe("excerpt", () => {
  it("turns Markdown into a short plain description", () => {
    const md = "## Innhold\n\nLaget ble **stiftet** i 1924 av [Hans A. Vold](/om-oss/).\n\n![Bilde](bilde.jpg)\n\n- Bygdemuseum";
    expect(excerpt(md)).toBe("Laget ble stiftet i 1924 av Hans A. Vold. Bygdemuseum");
  });

  it("cuts long text at a word boundary", () => {
    const text = excerpt("ord ".repeat(100), 40);
    expect(text.length).toBeLessThanOrEqual(40);
    expect(text.endsWith("…")).toBe(true);
    expect(text).not.toMatch(/\s…$/);
  });
});

describe("roman numerals", () => {
  it("reads volume numbers", () => {
    expect(romanToInt("XIII")).toBe(13);
    expect(romanToInt("iv")).toBe(4);
    expect(romanToInt("IX")).toBe(9);
    expect(romanToInt("bind")).toBe(0);
  });
});

describe("annual meeting label", () => {
  it("uses the meeting date when there is one", () => {
    expect(meetingLabel({ year: 2025, meetingDate: "2026-02-26" }, "2026-12-03")).toBe("Lagt fram på årsmøtet 26. februar 2026");
    expect(meetingLabel({ year: 2026, meetingDate: "2027-02-25" }, "2026-12-03")).toBe("Legges fram på årsmøtet 25. februar 2027");
  });

  it("otherwise refers to the next year's meeting", () => {
    expect(meetingLabel({ year: 2023 }, "2026-12-03")).toBe("Lagt fram på årsmøtet 2024");
    expect(meetingLabel({ year: 2025 }, "2026-12-03")).toBe("Årsmøtet 2026");
    expect(meetingLabel({ year: 2026 }, "2026-12-03")).toBe("Legges fram på årsmøtet 2027");
  });
});
