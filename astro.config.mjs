// @ts-check
import { defineConfig, fontProviders } from "astro/config";
import { satteri } from "@astrojs/markdown-satteri";
import tailwindcss from "@tailwindcss/vite";
import sitemap from "@astrojs/sitemap";

/** Self-hosted variable fonts from @fontsource-variable (no network at build). */
const fontFile = (pkg, file) => `@fontsource-variable/${pkg}/files/${file}`;

export default defineConfig({
  // The only place the site URL is defined; everything else uses Astro.site.
  site: "https://frosta-historielag.pages.dev",

  integrations: [
    sitemap({
      filter: (page) => !page.includes("/sok/") && !page.includes("/admin/"),
    }),
  ],

  prefetch: { prefetchAll: true, defaultStrategy: "hover" },

  image: {
    // No upscaled files: most archival scans are under 800 px wide, and srcset
    // never goes past the original (a photo page lists its widths explicitly).
    layout: "constrained",
    responsiveStyles: true,
    breakpoints: [320, 480, 640, 800, 1000, 1280],
  },

  fonts: [
    {
      name: "Newsreader",
      cssVariable: "--font-newsreader",
      provider: fontProviders.local(),
      display: "swap",
      fallbacks: ["Georgia", "serif"],
      options: {
        // Roman keeps the optical-size axis (132 KB) for the large titles; the
        // italic (captions, the footer tagline, emphasis) is the weight-only
        // file (65 KB instead of 147 KB), since every page loads it.
        variants: [
          { src: [fontFile("newsreader", "newsreader-latin-standard-normal.woff2")], weight: "200 800", style: "normal" },
          { src: [fontFile("newsreader", "newsreader-latin-wght-italic.woff2")], weight: "200 800", style: "italic" },
        ],
      },
    },
    {
      name: "Inter",
      cssVariable: "--font-inter",
      provider: fontProviders.local(),
      display: "swap",
      fallbacks: ["system-ui", "sans-serif"],
      options: {
        variants: [
          { src: [fontFile("inter", "inter-latin-wght-normal.woff2")], weight: "100 900", style: "normal" },
          { src: [fontFile("inter", "inter-latin-wght-italic.woff2")], weight: "100 900", style: "italic" },
        ],
      },
    },
  ],

  security: {
    // Hash-based CSP, emitted by Astro as a <meta> tag on every page.
    // No 'unsafe-inline'/'unsafe-eval'; Pagefind needs 'wasm-unsafe-eval'.
    csp: {
      algorithm: "SHA-256",
      directives: [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "form-action 'self' https://formsubmit.co",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        "worker-src 'self' blob:",
        "manifest-src 'self'",
        "frame-src https://www.youtube-nocookie.com",
      ],
      scriptDirective: { resources: ["'self'", "'wasm-unsafe-eval'"] },
      styleDirective: { resources: ["'self'"] },
    },
  },

  markdown: {
    // No code in the content; Shiki's inline styles would clash with the CSP.
    syntaxHighlight: false,
    // Norwegian text uses «» — keep typed quotes, but convert -- to – and ... to …
    processor: satteri({
      features: { smartPunctuation: { quotes: false, dashes: true, ellipses: true } },
    }),
  },

  vite: {
    plugins: [tailwindcss()],
    build: {
      rollupOptions: {
        // Pagefind is generated into dist/ after the Astro build.
        external: /^\/pagefind\//,
      },
    },
  },
});
