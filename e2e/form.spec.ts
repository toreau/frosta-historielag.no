import { expect, test } from "@playwright/test";
import { formatPrice } from "../src/lib/format";
import { readSite } from "./utils";

test.describe("membership form", () => {
  test("has the fields, prices from site settings and a privacy link", async ({ page }) => {
    const site = readSite();
    await page.goto("/bli-medlem/");
    await expect(page.getByLabel("Navn *")).toBeVisible();
    await expect(page.getByLabel("E-post *")).toBeVisible();
    await expect(page.getByLabel("Telefon")).toBeVisible();
    const options = await page.locator("#type option").allTextContents();
    expect(options).toEqual([`Enkeltmedlem (${formatPrice(site.membership.single)})`, `Familie (${formatPrice(site.membership.family)})`]);
    await expect(page.locator('input[name="_honey"]')).toBeHidden();
    await expect(page.getByRole("link", { name: "personvern", exact: true })).toHaveAttribute("href", "/personvern/");
  });

  test("submits to FormSubmit without sending a real email", async ({ page }) => {
    const site = readSite();
    let postedTo = "";
    let body = "";
    await page.route("https://formsubmit.co/**", async (route) => {
      postedTo = route.request().url();
      body = route.request().postData() ?? "";
      await route.fulfill({ status: 200, body: "ok" });
    });
    await page.goto("/bli-medlem/");
    await page.getByLabel("Navn *").fill("Test Testesen");
    await page.getByLabel("E-post *").fill("test@example.com");
    await page.getByLabel("Medlemskapstype").selectOption("Familie");
    await page.getByRole("button", { name: "Send innmelding" }).click();
    await expect.poll(() => postedTo).toBe(`https://formsubmit.co/${site.email}`);
    expect(body).toContain("navn=Test+Testesen");
    expect(body).toContain("medlemskap=Familie");
    expect(body).toContain("_next=");
  });

  test("thanks the member after FormSubmit redirects back", async ({ page }) => {
    await page.goto("/bli-medlem/?takk=1");
    await expect(page.getByRole("status")).toContainText("Takk for din innmelding!");
  });
});
