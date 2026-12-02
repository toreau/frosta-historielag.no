import type { APIRoute } from "astro";
import { cmsConfig } from "../../cms/config";

/** Sveltia CMS configuration (linked from public/admin/index.html). */
export const GET: APIRoute = ({ site }) =>
  new Response(JSON.stringify(cmsConfig(site!.href), null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
