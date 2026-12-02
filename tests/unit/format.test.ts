import { describe, expect, it } from "vitest";
import {
  decadeLabel,
  decadeOf,
  emphasisHtml,
  formatDate,
  formatDayMonth,
  formatPrice,
  formatWeekday,
  osloToday,
  parseIsoDate,
  stripEmphasis,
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
