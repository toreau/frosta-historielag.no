import { expect, test } from "@playwright/test";
import { readPublished } from "./utils";

const categories = readPublished("productCategories");
const products = readPublished("products");

test.describe("produkter", () => {
  test("the overview links every category", async ({ page }) => {
    await page.goto("/produkter/");
    for (const c of categories) {
      await expect(page.getByRole("link", { name: c.data.title, exact: true })).toHaveAttribute("href", `/produkter/${c.id}/`);
    }
  });

  for (const category of categories) {
    test(`${category.data.title} lists its published products`, async ({ page }) => {
      const own = products.filter((p) => p.data.category === category.id);
      await page.goto(`/produkter/${category.id}/`);
      await expect(page.getByRole("heading", { level: 1, name: category.data.title })).toBeVisible();
      for (const p of own) await expect(page.getByRole("heading", { level: 3, name: p.data.name, exact: true })).toBeVisible();
      await expect(page.getByText("kr 0,-")).toHaveCount(0);
      if (own.some((p) => !p.data.price)) await expect(page.getByText("Pris på forespørsel").first()).toBeVisible();
      if (own.length === 0) await expect(page.getByRole("link", { name: "Bestill på e-post" })).toBeVisible();
    });
  }

  test("order links are well-formed, encoded mailto links", async ({ page }) => {
    const product = products.find((p) => /[–()]/.test(p.data.name)) ?? products[0];
    await page.goto(`/produkter/${product.data.category}/`);
    const href = await page.getByRole("link", { name: `Bestill ${product.data.name}` }).getAttribute("href");
    expect(href).toMatch(/^mailto:[^?]+\?subject=Bestilling%3A%20/);
    expect(decodeURIComponent(href!.split("subject=")[1])).toBe(`Bestilling: ${product.data.name}`);
  });
});
