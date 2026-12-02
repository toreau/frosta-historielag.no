/**
 * The CMS config is generated from code; these tests catch drift between
 * what editors can enter and what the site's content schemas accept.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "astro/zod";
import { cmsConfig, REPO } from "../../src/cms/config";
import * as schemas from "../../src/lib/content-schemas";
import { ROOT } from "../helpers/content";

const config = cmsConfig("https://frosta-historielag.pages.dev/");
const image = () => z.string();

/** Top-level keys a content schema accepts (unwrapping refinements and transforms). */
function schemaKeys(schema: z.ZodType): string[] {
  let current: any = schema;
  while (current && !current.shape) current = current.in ?? current.def?.in ?? current.def?.innerType ?? current.def?.schema;
  return Object.keys(current?.shape ?? {});
}

const SCHEMA_FOR: Record<string, z.ZodType> = {
  news: schemas.news(image),
  events: schemas.events(image),
  photos: schemas.photos(image),
  places: schemas.places(image),
  timeline: schemas.timeline(image),
  articles: schemas.pages(image),
  aboutPages: schemas.pages(image),
  landing: schemas.pages(image),
  productCategories: schemas.productCategories(image),
  products: schemas.products(image),
  reports: schemas.reports(),
};

describe("Sveltia CMS config", () => {
  it("commits straight to main on this repository", () => {
    expect(config.backend.repo).toBe(REPO);
    expect(config.backend.branch).toBe("main");
    expect(config.publish_mode).toBe("simple");
    expect(config.backend.base_url).toBe("https://frosta-historielag.pages.dev");
    expect(config.backend).not.toHaveProperty("auth_endpoint");
  });

  it("has a collection for every content collection", () => {
    expect(config.collections.map((c) => c.name).sort()).toEqual(Object.keys(SCHEMA_FOR).sort());
  });

  for (const collection of config.collections) {
    describe(collection.name, () => {
      it("points at an existing folder", () => {
        expect(existsSync(path.join(ROOT, String(collection.folder)))).toBe(true);
      });

      it("only has fields the content schema accepts", () => {
        const accepted = schemaKeys(SCHEMA_FOR[collection.name]);
        const fields = (collection.fields as { name: string }[]).map((f) => f.name).filter((n) => n !== "body");
        expect(fields.filter((name) => !accepted.includes(name))).toEqual([]);
      });

      if (collection.name !== "reports") {
        it("stores images next to each entry", () => {
          expect(collection.path).toBe("{{slug}}/index");
          expect(collection.media_folder).toBe("");
          expect(collection.public_folder).toBe("");
        });
      }
    });
  }

  it("uses the content vocabularies for select options", () => {
    const photos = config.collections.find((c) => c.name === "photos")!;
    const themes = (photos.fields as any[]).find((f) => f.name === "themes");
    expect(themes.options.map((o: { value: string }) => o.value)).toEqual(Object.keys(schemas.THEMES));
    const places = config.collections.find((c) => c.name === "places")!;
    const type = (places.fields as any[]).find((f) => f.name === "type");
    expect(type.options.map((o: { value: string }) => o.value)).toEqual(Object.keys(schemas.PLACE_TYPES));
  });

  it("only relates to collections that exist", () => {
    const names = new Set(config.collections.map((c) => c.name));
    const relations = config.collections.flatMap((c) => (c.fields as any[]).filter((f) => f.widget === "relation"));
    expect(relations.length).toBeGreaterThan(0);
    for (const relation of relations) expect(names.has(relation.collection)).toBe(true);
  });

  it("filters the shared pages folder by section", () => {
    for (const [name, section] of [["articles", "historie"], ["aboutPages", "om-oss"], ["landing", "landing"]]) {
      const collection = config.collections.find((c) => c.name === name)!;
      expect(collection.filter).toEqual({ field: "section", value: section });
      expect((collection.fields as any[]).find((f) => f.name === "section").default).toBe(section);
    }
  });

  it("edits site.json as a singleton with every key", async () => {
    const site = (await import("../../src/data/site.json")).default;
    const settings = config.singletons[0];
    expect(settings.file).toBe("src/data/site.json");
    expect(settings.fields.map((f) => f.name).sort()).toEqual(Object.keys(site).sort());
  });
});
