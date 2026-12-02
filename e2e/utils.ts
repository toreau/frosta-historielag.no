import type { Page } from "@playwright/test";

export { readEntries, readPublished, readSite } from "../tests/helpers/content";

/** Collects console errors (CSP violations are logged as errors too). */
export function collectConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(String(err)));
  return errors;
}

/** Tracks failed (>= 400) requests for images, fonts, scripts and styles. */
export function collectFailedRequests(page: Page) {
  const failures: { url: string; status: number }[] = [];
  page.on("response", (res) => {
    const type = res.request().resourceType();
    if (["image", "font", "script", "stylesheet"].includes(type) && res.status() >= 400) {
      failures.push({ url: res.url(), status: res.status() });
    }
  });
  return failures;
}

/** Records securitypolicyviolation events; read them with `cspViolations(page)`. */
export async function watchCsp(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener("securitypolicyviolation", (e) => {
      (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective}: ${e.blockedURI || e.sample}`);
    });
  });
}

export const cspViolations = (page: Page) =>
  page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []);

/** Keeps tests off the network: YouTube embeds are answered locally. */
export async function stubExternal(page: Page) {
  await page.route("https://www.youtube-nocookie.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>video</title>" })
  );
}
