import { expect, test } from "@playwright/test";
import { browserSession } from "./session";

test.beforeEach(async ({ page }) => {
  test.skip(
    process.env.TWIGGY_MENU_TEST !== "1" ||
      !process.env.DATABASE_URL?.includes("@127.0.0.1:"),
    "Requires seeded local PostgreSQL",
  );
  const r = await page.request.post("/api/eval/token", {
    data: { city: "Bengaluru", diet: "veg", allergens: [], budget: 500 },
  });
  expect(r.ok()).toBeTruthy();
  await browserSession(page, (await r.json()).token);
});
test("live restaurant filters survive a reload", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Closed", { exact: true }).first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await page.screenshot({ path: "test-results/browse-" + width + ".jpg" });
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.getByLabel("Search", { exact: true }).fill("dosa");
  await expect(page).toHaveURL(/q=dosa/);
  await page.getByRole("button", { name: "South Indian", exact: true }).click();
  await page.getByLabel("Sort restaurants").selectOption("price");
  await page.reload();
  await expect(page.getByLabel("Sort restaurants")).toHaveValue("price");
  await expect(page.getByLabel("Search", { exact: true })).toHaveValue("dosa");
  await expect(page.locator(".listing").first()).toContainText("South Indian");
  await page.getByRole("button", { name: "Clear all" }).click();
  await expect(page.getByLabel("Search", { exact: true })).toHaveValue("");
});
