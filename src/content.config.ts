import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import * as schema from "./lib/content-schemas";

/**
 * Every entry is a folder: src/content/<collection>/<slug>/index.md with its
 * images next to it (Sveltia CMS stores uploads there). The glob loader
 * strips the trailing /index, so the entry id is the folder name.
 */
const entries = (folder: string) => glob({ pattern: "*/index.md", base: `./src/content/${folder}` });

export const collections = {
  pages: defineCollection({ loader: entries("pages"), schema: ({ image }) => schema.pages(image) }),
  news: defineCollection({ loader: entries("news"), schema: ({ image }) => schema.news(image) }),
  events: defineCollection({ loader: entries("events"), schema: ({ image }) => schema.events(image) }),
  photos: defineCollection({ loader: entries("photos"), schema: ({ image }) => schema.photos(image) }),
  places: defineCollection({ loader: entries("places"), schema: ({ image }) => schema.places(image) }),
  timeline: defineCollection({ loader: entries("timeline"), schema: ({ image }) => schema.timeline(image) }),
  products: defineCollection({ loader: entries("products"), schema: ({ image }) => schema.products(image) }),
  productCategories: defineCollection({
    loader: entries("product-categories"),
    schema: ({ image }) => schema.productCategories(image),
  }),
  reports: defineCollection({
    loader: glob({ pattern: "*.md", base: "./src/content/reports" }),
    schema: schema.reports(),
  }),
};
