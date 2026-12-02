import { expect, test } from "@playwright/test";
import { NAV } from "../src/lib/routes";

test.describe("header", () => {
  test("desktop shows the full menu, search and membership", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.startsWith("mobile"), "desktop layout");
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Hovedmeny" });
    for (const item of NAV) await expect(nav.getByRole("link", { name: item.label })).toHaveAttribute("href", item.href);
    await expect(page.getByRole("link", { name: "Søk" }).first()).toHaveAttribute("href", "/sok/");
    await expect(page.getByRole("banner").getByRole("link", { name: "Bli medlem" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Meny" })).toBeHidden();
  });

  test("mobile menu is a popover that closes with Escape", async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.startsWith("mobile"), "mobile layout");
    await page.goto("/");
    const button = page.getByRole("button", { name: "Meny" });
    const menu = page.getByRole("navigation", { name: "Mobilmeny" });
    await expect(menu).toBeHidden();

    await button.click();
    await expect(menu).toBeVisible();
    for (const item of NAV) await expect(menu.getByRole("link", { name: item.label })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();

    await button.click();
    await page.getByRole("button", { name: "Lukk menyen" }).click();
    await expect(menu).toBeHidden();
  });

  test("skip link jumps to the main content", async ({ page }) => {
    await page.goto("/om-oss/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Hopp til hovedinnhold" });
    await expect(skip).toBeFocused();
    await skip.press("Enter");
    await expect(page.locator("#hovedinnhold")).toBeFocused();
  });
});
