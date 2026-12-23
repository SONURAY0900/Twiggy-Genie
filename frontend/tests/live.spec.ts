import { browserSession } from "./session";
import { test, expect } from "@playwright/test";

test("real guest order through Groq, MCP, tracking and cancellation", async ({
  page,
}) => {
  test.skip(
    process.env.TWIGGY_LIVE_TEST !== "1" ||
      !process.env.DATABASE_URL?.includes("@127.0.0.1:"),
    "Requires a disposable local database and a Groq key",
  );
  test.setTimeout(120000);
  const response = await page.request.post("/api/eval/token", {
    data: { city: "Bengaluru", diet: "veg", allergens: [], budget: 500 },
  });
  expect(response.ok()).toBeTruthy();
  await browserSession(page, (await response.json()).token);
  await page.goto("/genie");
  await page.getByRole("button", { name: "Bengaluru" }).click();
  await page.getByRole("button", { name: "peanut", exact: true }).click();
  await page.getByText("Save preferences").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByLabel("Message Genie")
    .fill("Order one Mysore Masala Dosa under ₹500");
  await page.getByLabel("Send message").click();
  await expect(page.getByText("Order preview", { exact: true })).toBeVisible({
    timeout: 60000,
  });
  await expect(page.getByText(/Mysore Masala Dosa/).first()).toBeVisible();
  const basket = page.getByRole("button", { name: /View cart · ₹/ });
  await expect(basket).toContainText("Mysore Masala Dosa");
  await page.reload();
  await expect(page.getByText("Order preview", { exact: true })).toBeVisible();
  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: width === 360 ? 1060 : 960 });
    await page.screenshot({ path: "test-results/genie-" + width + ".jpg" });
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.getByText("Yes, confirm").click();
  await expect(page.getByText(/placed for/)).toBeVisible({ timeout: 15000 });
  await expect(basket).toHaveCount(0);
  await page.getByRole("button", { name: "Orders", exact: true }).click();
  await page.getByRole("link", { name: "Track order" }).first().click();
  await page.getByRole("button", { name: "Cancel order" }).click();
  await page.getByRole("button", { name: "Yes, cancel" }).click();
  await expect(page.getByRole("status")).toHaveText("Cancelled");
});
