import { test, expect } from "@playwright/test";
test("API health and onboarding", async ({ page, request }) => {
  expect((await request.get("http://127.0.0.1:8010/health")).ok()).toBeTruthy();
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByText("New here? Create account").click();
  await expect(
    page.getByRole("heading", { name: "Create account" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Bengaluru" }).click();
  await page.getByLabel("Delivery city").selectOption("Pune");
  await page.getByRole("button", { name: "peanut" }).click();
  await expect(page.getByRole("button", { name: "peanut" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
