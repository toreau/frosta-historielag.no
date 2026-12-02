// Copies the pinned Sveltia CMS browser bundle (sveltia-cms.js + lazy
// chunks/) from node_modules into public/admin/, so /admin/ runs a
// same-origin, npm-audited copy instead of a floating CDN build.
// Source maps are skipped (13 MB each). Runs via `predev`/`prebuild`.
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules/@sveltia/cms/dist");
const dest = join(root, "public/admin");

rmSync(join(dest, "chunks"), { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
cpSync(join(src, "sveltia-cms.js"), join(dest, "sveltia-cms.js"));
cpSync(join(src, "chunks"), join(dest, "chunks"), {
  recursive: true,
  filter: (path) => !path.endsWith(".map"),
});
console.log("Sveltia CMS copied to public/admin/");
