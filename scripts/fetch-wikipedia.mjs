#!/usr/bin/env node
/**
 * Fetches the Wikipedia articles linked from content (`wikipedia:` in the
 * front matter of places and pages) and stores their text in
 * src/data/wikipedia.json. Run it after adding or changing a link, review the
 * diff and commit it: the build never calls Wikipedia.
 *
 *   npm run wikipedia
 *
 * An article whose revision hasn't changed keeps its stored text and date, so
 * reruns only touch what changed on Wikipedia.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { articleApiUrl, normalizeWikipediaUrl, toArticle } from "../src/lib/wikipedia.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const CONTENT = path.join(ROOT, "src/content");
const OUT = path.join(ROOT, "src/data/wikipedia.json");
// Wikimedia asks API clients to identify themselves.
const USER_AGENT = "frosta-historielag-site/1.0 (+https://frosta-historielag.pages.dev)";

function markdownFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return markdownFiles(full);
    return name.endsWith(".md") ? [full] : [];
  });
}

const links = new Map(); // normalized URL → files that link it
for (const file of markdownFiles(CONTENT)) {
  const frontMatter = readFileSync(file, "utf8").match(/^---\n([\s\S]*?)\n---/)?.[1];
  const url = frontMatter ? parse(frontMatter)?.wikipedia : undefined;
  if (!url) continue;
  const key = normalizeWikipediaUrl(url);
  links.set(key, [...(links.get(key) ?? []), path.relative(ROOT, file)]);
}

const previous = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
const today = new Date().toISOString().slice(0, 10);
const next = {};

for (const url of [...links.keys()].sort()) {
  try {
    const response = await fetch(articleApiUrl(url), { headers: { "user-agent": USER_AGENT, accept: "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const article = toArticle(url, await response.json(), today);
    const old = previous[url];
    next[url] = old && old.revision === article.revision ? old : article;
    const words = [...article.lead, ...article.sections.flatMap((s) => s.paragraphs)].join(" ").split(/\s+/).length;
    console.log(`${old?.revision === article.revision ? "=" : "✓"} ${article.title}${article.section ? ` › ${article.section}` : ""} (${words} ord)`);
  } catch (error) {
    console.error(`✗ ${url} (${links.get(url).join(", ")}): ${error.message}`);
    if (previous[url]) next[url] = previous[url];
    process.exitCode = 1;
  }
}

writeFileSync(OUT, `${JSON.stringify(next, null, 2)}\n`);
console.log(`\n${Object.keys(next).length} artikler i ${path.relative(ROOT, OUT)}`);
