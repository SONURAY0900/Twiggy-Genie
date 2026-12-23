import { expect, test } from "@playwright/test";
import { browserSession } from "./session";

test("new users must complete diet, budget and serviceable delivery before ordering", async ({
  page,
}) => {
  await browserSession(page, "demo");
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition: (_: unknown, deny: () => void) => deny() },
    }),
  );
  let saved = false;
  let cartRequests = 0;
  await page.route("**/api/cart", (r) => {
    cartRequests++;
    return r.fulfill({ json: { items: [], total: 0 } });
  });
  await page.route("**/api/profile", (r) => {
    if (r.request().method() === "GET" && !saved)
      return r.fulfill({
        status: 409,
        json: { detail: "Complete your delivery profile first" },
      });
    const expected = {
      address: "Work\n4B\nPark Avenue\nNear North gate",
      lat: 12.9716,
      lng: 77.5946,
      city: "Bengaluru",
      diet: "jain",
      allergens: ["peanut", "soy"],
      budget: 300,
    };
    if (r.request().method() === "PUT") {
      expect(r.request().postDataJSON()).toEqual(expected);
      saved = true;
    }
    return r.fulfill({ json: { ...expected, user_id: "test" } });
  });
  await page.route("**/api/geo/serviceability?*", (r) =>
    r.fulfill({ json: { city: "Bengaluru" } }),
  );
  await page.route("**/api/restaurants?*", (r) => r.fulfill({ json: [] }));
  await page.goto("/");
  await expect(page).toHaveURL(/onboarding$/);
  const next = page.getByRole("button", { name: "Continue" });
  await next.click();
  await expect(page.getByRole("alert")).toContainText("Choose a diet");
  await page.getByRole("radio", { name: /Jain/ }).check();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "test-results/diet.png", fullPage: true });
  await next.click();
  await page.getByLabel("Peanut").check();
  await page.getByLabel("Soy").check();
  await page.getByRole("spinbutton").fill("0");
  await next.click();
  await expect(page.getByRole("alert")).toContainText("at least");
  await page.getByRole("button", { name: "₹300" }).click();
  await page.getByText("Back", { exact: true }).click();
  await expect(page.getByRole("radio", { name: /Jain/ })).toBeChecked();
  await next.click();
  await expect(page.getByLabel("Soy")).toBeChecked();
  await expect(page.getByRole("spinbutton")).toHaveValue("300");
  await page.screenshot({
    path: "test-results/preferences.png",
    fullPage: true,
  });
  await next.click();
  const finish = page.getByRole("button", { name: "Finish setup" });
  await expect(finish).toBeDisabled();
  await page.getByText("Use my location").click();
  await expect(page.getByText(/Location unavailable/)).toBeVisible();
  await expect(page.getByLabel("Delivery city")).toHaveValue("Bengaluru");
  await page.getByRole("combobox", { name: "Label" }).selectOption("Work");
  await page.getByLabel("Flat or building").fill("4B");
  await page.getByLabel("Street and area").fill("Park Avenue");
  await page.getByLabel("Landmark (optional)").fill("North gate");
  await expect(finish).toBeEnabled();
  expect(cartRequests).toBe(0);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360);
  if (process.env.TWIGGY_MAP_TEST === "1") {
    await expect(page.locator(".leaflet-tile-loaded").first()).toBeVisible({
      timeout: 12000,
    });
    await page.waitForFunction(
      () =>
        Array.from(
          document.querySelectorAll<HTMLImageElement>(".leaflet-tile"),
        ).every(
          (tile) =>
            tile.naturalWidth > 0 &&
            Number(getComputedStyle(tile).opacity) === 1,
        ),
      undefined,
      { timeout: 12000 },
    );
    await page.getByRole("heading").focus();
    await page.screenshot({ path: "test-results/address.png", fullPage: true });
  }
  await finish.click();
  await expect(page.getByLabel("Search", { exact: true })).toBeVisible();
  expect(saved).toBe(true);
  await page.reload();
  await expect(page.getByLabel("Search", { exact: true })).toBeVisible();
});
