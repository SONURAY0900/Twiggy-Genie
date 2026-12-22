import { test, expect } from "@playwright/test";

test("React can reach FastAPI", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("API connected");
});
