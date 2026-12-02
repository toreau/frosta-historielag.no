import { describe, expect, it } from "vitest";
import { readSite } from "../helpers/content";

describe("site.json", () => {
  const site = readSite();

  it("has identity and contact fields", () => {
    expect(site.name).toBeTruthy();
    expect(site.tagline).toBeTruthy();
    expect(Number.isInteger(site.founded)).toBe(true);
    expect(site.foundedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(site.foundedDate.startsWith(String(site.founded))).toBe(true);
    expect(site.email).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]+$/);
    expect(site.phone).toBeTruthy();
  });

  it("splits the postal address for structured data", () => {
    expect(site.address).toBeTruthy();
    expect(site.postalCode).toMatch(/^\d{4}$/);
    expect(site.city).toBeTruthy();
  });

  it("has valid membership prices", () => {
    expect(Number.isInteger(site.membership.single)).toBe(true);
    expect(Number.isInteger(site.membership.family)).toBe(true);
    expect(site.membership.single).toBeGreaterThan(0);
    expect(site.membership.family).toBeGreaterThan(site.membership.single);
  });

  it("has board members with role, name and phone", () => {
    expect(site.boardElectedAt).toBeTruthy();
    expect(site.board.length).toBeGreaterThanOrEqual(3);
    for (const m of site.board) {
      expect(m.role).toBeTruthy();
      expect(m.name).toBeTruthy();
      expect(m.phone).toBeTruthy();
    }
    for (const d of site.boardDeputies) {
      expect(d.name).toBeTruthy();
      expect(d.phone).toBeTruthy();
    }
  });

  it("has payment details", () => {
    expect(String(site.vipps)).toMatch(/^\d+$/);
    expect(site.account).toMatch(/^\d{4} \d{2} \d{5}$/);
  });
});
