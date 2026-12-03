// serve-dist.mjs — zero-dependency static server for the built site (dist/).
//
// Replicates the Cloudflare Pages behaviors the E2E tests depend on, without
// the workerd runtime (which crashes under CI load in `wrangler pages dev`):
//   - applies public/_headers rules like Cloudflare: every matching rule in
//     file order, a header set by several rules is combined, `! Name`
//     detaches a header set by an earlier rule (`*` wildcards)
//   - applies public/_redirects rules (exact path matches, query kept)
//   - 308-redirects no-slash paths to their trailing-slash directory index
//   - serves dist/404.html with status 404 for unknown paths
//
// Usage: node scripts/serve-dist.mjs [--port 4329] [--dir dist]

import { createServer } from "node:http";
import { readFile, readdir, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const portArg = args.indexOf("--port");
const PORT = portArg !== -1 ? Number(args[portArg + 1]) : 4329;
const dirArg = args.indexOf("--dir");
const DIST = join(ROOT, dirArg !== -1 ? args[dirArg + 1] : "dist");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
  ".pdf": "application/pdf",
  ".map": "application/json",
};

// --- parse _headers (Cloudflare block syntax) ------------------------------

function parseHeadersFile(raw) {
  // [{ pattern, regex, set: [k, v][], unset: string[] }]
  const rules = [];
  let current = null;
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith("#")) {
      current = null;
      continue;
    }
    if (/^\s/.test(line)) {
      if (!current) continue;
      const trimmed = line.trim();
      if (trimmed.startsWith("!")) {
        current.unset.push(trimmed.slice(1).trim().toLowerCase());
        continue;
      }
      const idx = trimmed.indexOf(":");
      if (idx === -1) continue;
      const key = trimmed.slice(0, idx).trim();
      const value = trimmed.slice(idx + 1).trim();
      if (key && value) current.set.push([key, value]);
    } else {
      const pattern = line.trim();
      const regex = new RegExp(
        "^" + pattern.split("*").map(escapeRegExp).join(".*") + "$"
      );
      current = { pattern, regex, set: [], unset: [] };
      rules.push(current);
    }
  }
  return rules;
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Cloudflare Pages applies every matching rule in file order: a header set
// by several rules is combined into one comma-separated value, and `! Name`
// removes a header that an earlier rule set.
function applyHeaders(rules, pathname) {
  const headers = new Map(); // lower-case name -> [name, value]
  for (const rule of rules) {
    if (!rule.regex.test(pathname)) continue;
    for (const name of rule.unset) headers.delete(name);
    for (const [key, value] of rule.set) {
      const prev = headers.get(key.toLowerCase());
      headers.set(key.toLowerCase(), prev ? [prev[0], `${prev[1]}, ${value}`] : [key, value]);
    }
  }
  return Object.fromEntries(headers.values());
}

// --- parse _redirects --------------------------------------------------------

function parseRedirectsFile(raw) {
  // [{ from, to, status }]
  const rules = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const parts = trimmed.split(/\s+/);
    if (parts.length < 2) continue;
    rules.push({
      from: parts[0],
      to: parts[1],
      // Cloudflare's default status is 302.
      status: parts.length > 2 ? Number(parts[2]) || 302 : 302,
    });
  }
  return rules;
}

// --- file resolution ---------------------------------------------------------

async function resolveFile(pathname) {
  const rel = normalize(pathname).replace(/^([/\\])+/, "");
  const file = join(DIST, rel);
  try {
    const s = await stat(file);
    if (s.isFile()) return file;
  } catch {
    /* not a file */
  }
  return null;
}

async function resolveIndex(pathname) {
  const rel = normalize(pathname).replace(/^([/\\])+/, "");
  const file = join(DIST, rel, "index.html");
  try {
    const s = await stat(file);
    if (s.isFile()) return file;
  } catch {
    /* no index */
  }
  return null;
}

function send(res, status, headers, body, contentType) {
  res.writeHead(status, { ...headers, "Content-Type": contentType });
  res.end(body);
}

const headersRules = parseHeadersFile(await readFile(join(DIST, "_headers"), "utf8"));
const redirectRules = parseRedirectsFile(await readFile(join(DIST, "_redirects"), "utf8"));

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const pathname = decodeURIComponent(url.pathname);

    const redirect = redirectRules.find((r) => r.from === pathname);
    if (redirect) {
      // Cloudflare keeps the query string unless the target has its own.
      const location = redirect.to.includes("?") ? redirect.to : redirect.to + url.search;
      send(res, redirect.status, { Location: location }, "", "text/plain");
      return;
    }

    const headers = applyHeaders(headersRules, pathname);

    let file = await resolveFile(pathname);
    if (!file) {
      const dirIndex = await resolveIndex(pathname);
      if (dirIndex && !pathname.endsWith("/")) {
        // Cloudflare Pages: no-slash path → 308 to trailing-slash URL
        send(
          res,
          308,
          { Location: pathname + "/" + url.search, "Cache-Control": "no-store" },
          "",
          "text/plain"
        );
        return;
      }
      if (dirIndex) file = dirIndex;
    }

    if (!file) {
      const notFound = join(DIST, "404.html");
      try {
        const body = await readFile(notFound);
        res.writeHead(404, { ...headers, "Content-Type": MIME[".html"] });
        res.end(body);
      } catch {
        res.writeHead(404, headers);
        res.end("Not found");
      }
      return;
    }

    const body = req.method === "HEAD" ? null : await readFile(file);
    const type = MIME[extname(file).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, { ...headers, "Content-Type": type });
    res.end(body ?? Buffer.alloc(0));
  } catch (err) {
    console.error("[serve-dist] error:", err);
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end("Internal server error");
    } else {
      res.destroy();
    }
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`serve-dist: http://127.0.0.1:${PORT} -> ${DIST}`);
});
