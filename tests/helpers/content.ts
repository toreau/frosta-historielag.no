/**
 * Test helpers that read content the way the site does: entry folders
 * (<collection>/<slug>/index.md), real YAML parsing and the real content
 * schemas (with a stand-in for Astro's image() helper). Expectations are
 * derived from content, so editors adding entries don't break tests.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { z } from "astro/zod";
import * as schemas from "../../src/lib/content-schemas";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const CONTENT = path.join(ROOT, "src/content");
export const DIST = path.join(ROOT, "dist");

/** Collection key → folder name under src/content. */
export const FOLDERS = {
  pages: "pages",
  news: "news",
  events: "events",
  photos: "photos",
  places: "places",
  timeline: "timeline",
  products: "products",
  productCategories: "product-categories",
  reports: "reports",
} as const;
export type CollectionKey = keyof typeof FOLDERS;

export interface RawEntry {
  id: string;
  collection: CollectionKey;
  file: string;
  dir: string;
  /** Frontmatter with dates kept as strings (handy for test expectations). */
  data: Record<string, any>;
  /** The frontmatter source, for validating it the way Astro reads it. */
  frontmatter: string;
  body: string;
}

function splitFrontmatter(file: string): { data: Record<string, any>; frontmatter: string; body: string } {
  const raw = readFileSync(file, "utf8");
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) throw new Error(`Missing frontmatter: ${path.relative(ROOT, file)}`);
  return { data: parse(match[1]) ?? {}, frontmatter: match[1], body: match[2] };
}

/**
 * Frontmatter parsed like Astro does (@astrojs/internal-helpers parseYaml):
 * with the timestamp tag, an unquoted 1955-06-17 becomes a Date.
 */
export function parseFrontmatterLikeAstro(source: string): Record<string, any> {
  return parse(source, { customTags: ["timestamp"], merge: true }) ?? {};
}

/** All entries of a collection (folder entries; reports are flat files). */
export function readEntries(collection: CollectionKey): RawEntry[] {
  const base = path.join(CONTENT, FOLDERS[collection]);
  if (!existsSync(base)) return [];
  return readdirSync(base)
    .sort()
    .flatMap((name): RawEntry[] => {
      const full = path.join(base, name);
      if (collection === "reports") {
        if (!name.endsWith(".md")) return [];
        return [{ id: name.replace(/\.md$/, ""), collection, file: full, dir: base, ...splitFrontmatter(full) }];
      }
      const index = path.join(full, "index.md");
      if (!statSync(full).isDirectory() || !existsSync(index)) return [];
      return [{ id: name, collection, file: index, dir: full, ...splitFrontmatter(index) }];
    });
}

export const isPublished = (entry: RawEntry) => entry.data.published !== false;
export const readPublished = (collection: CollectionKey) => readEntries(collection).filter(isPublished);

/** Stand-in for Astro's image(): a non-empty file name (existence is tested separately). */
const imageStub = () => z.string().min(1);

/** The real schema for a collection, with the image stub. */
export function schemaFor(collection: CollectionKey): z.ZodType {
  const factory = (schemas as unknown as Record<string, (img: () => z.ZodType) => z.ZodType>)[collection];
  return collection === "reports" ? schemas.reports() : factory(imageStub);
}

export function parseEntry(entry: RawEntry) {
  return schemaFor(entry.collection).safeParse(parseFrontmatterLikeAstro(entry.frontmatter));
}

type Site = typeof import("../../src/data/site.json");

/** site.json, read from disk (works in both Vitest and Playwright's Node loader). */
export function readSite(): Site {
  return JSON.parse(readFileSync(path.join(ROOT, "src/data/site.json"), "utf8"));
}

/** Image file names referenced in frontmatter fields and Markdown bodies. */
export function imageRefs(entry: RawEntry): string[] {
  const refs: string[] = [];
  for (const key of ["image"]) if (typeof entry.data[key] === "string") refs.push(entry.data[key]);
  for (const match of entry.body.matchAll(/!\[[^\]]*\]\(([^)\s]+)/g)) refs.push(match[1]);
  return refs;
}
