import { describe, expect, it } from "vitest";
import { titleFitClass, widestWordEm } from "../../src/lib/title-fit";

describe("title fit", () => {
  it("measures the widest word, breaking compounds after a hyphen", () => {
    expect(widestWordEm("Slektsgransking")).toBeCloseTo(7.48, 1);
    expect(widestWordEm("Frosta 100-årsjubileum")).toBeCloseTo(widestWordEm("årsjubileum"), 5);
    expect(widestWordEm("")).toBe(0);
  });

  it("leaves short words alone and caps titles with wide ones", () => {
    expect(titleFitClass("Bildearkiv")).toBeUndefined();
    expect(titleFitClass("Om oss")).toBeUndefined();
    expect(titleFitClass("Slektsgransking")).toBe("fit-80");
    expect(titleFitClass("Æresmedlemmer")).toBe("fit-85");
    expect(titleFitClass("Jubileumsmarkeringen 16. mars 2024")).toBe("fit-115");
    expect(titleFitClass("A".repeat(40))).toBe("fit-120");
  });
});
