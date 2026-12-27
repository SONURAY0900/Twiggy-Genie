import { expect, test } from "@playwright/test";
import { browserSession } from "./session";

async function waitForPhotos(page: import("@playwright/test").Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images]
        .filter(
          (img) =>
            img.matches("img.photo") &&
            img.getBoundingClientRect().top < innerHeight &&
            img.getBoundingClientRect().bottom > 0,
        )
        .map((img) => img.decode().catch(() => {})),
    );
  });
}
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
  for (const width of [1440, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await waitForPhotos(page);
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

test("menu guardrails, quantity and restaurant replacement", async ({
  page,
}) => {
  await page.goto("/restaurants/R001");
  await expect(page.getByText("Outside your diet").first()).toBeVisible();
  await expect(
    page
      .locator(".dishCard")
      .filter({ hasText: "Outside your diet" })
      .first()
      .getByRole("button"),
  ).toBeDisabled();
  const photos = await page
    .locator(".dishCard")
    .evaluateAll((rows) => rows.map((row) => row.querySelector("img")?.src));
  expect(photos.filter(Boolean).length).toBeGreaterThan(0);
  expect(photos.some((src, i) => src && src === photos[i - 1])).toBe(false);
  const dosa = page
    .getByRole("article", { name: "Mysore Masala Dosa", exact: true })
    .first();
  await expect(dosa.getByRole("button")).toBeEnabled();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1440, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await waitForPhotos(page);
    await page.screenshot({ path: "test-results/menu-" + width + ".jpg" });
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await dosa.getByRole("button").click();
  await dosa.getByRole("button", { name: /Increase/ }).click();
  await expect(
    page.getByRole("button", { name: "Cart, 2 items" }),
  ).toBeVisible();
  await dosa.getByRole("button", { name: /Decrease/ }).click();
  await expect(
    page.getByRole("button", { name: "Cart, 1 items" }),
  ).toBeVisible();
  await page.goto("/restaurants/R007");
  const add = page.locator(".addDish:enabled").first();
  await add.click();
  await page.getByText("Keep my cart").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await add.click();
  await expect(page.getByRole("dialog")).toContainText("Mysore Masala Dosa");
  await page.getByRole("button", { name: /Replace cart/ }).click();
  await expect(page.locator(".stepper")).toBeVisible();
  await page.reload();
  await expect(page.locator(".stepper")).toBeVisible();
  await page.getByRole("button", { name: /Decrease/ }).click();
  await expect(
    page.getByRole("button", { name: "Cart, 0 items" }),
  ).toBeVisible();
  await page.goto("/restaurants/R013");
  await expect(page.getByText("Restaurant closed").first()).toBeVisible();
  await expect(page.locator(".addDish:enabled")).toHaveCount(0);
});

test("filtered menu and keyboard cart drawer retain the chosen dish", async ({
  page,
}) => {
  await page.goto("/restaurants/R001");
  await page.getByLabel("Search menu").fill("Mysore");
  await page.getByRole("button", { name: "Veg only" }).click();
  await expect(page.locator(".dishCard").first()).toContainText("Mysore");
  await expect(page.locator(".dishCard .nonveg")).toHaveCount(0);
  await page.locator(".addDish:enabled").first().click();
  const cart = page.getByRole("button", { name: "Cart, 1 items" });
  await cart.press("Enter");
  const drawer = page.getByRole("dialog", { name: "Your cart" });
  await expect(drawer).toContainText("Mysore");
  await page.keyboard.press("Shift+Tab");
  await expect(drawer.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(cart).toBeFocused();
});

test("cart panel syncs edits across desktop, mobile and reload", async ({
  page,
}) => {
  await page.goto("/restaurants/R001");
  await page.locator(".addDish:enabled").first().click();
  await page.getByRole("button", { name: "Cart, 1 items" }).click();
  const cart = page.getByRole("dialog", { name: "Your cart" });
  await cart.getByRole("button", { name: /Add another/ }).click();
  await expect(cart.getByText("2", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Cart, 2 items" }),
  ).toBeVisible();
  await page.goto("/");
  await page.getByRole("button", { name: "Cart, 2 items" }).click();
  await expect(cart.getByText("2", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: /2 items .*View cart/ }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: /Reduce cart/ }).click();
  await sheet.getByRole("button", { name: /Remove from cart/ }).click();
  await expect(sheet.getByText("Your cart is empty")).toBeVisible();
});

test("checkout invalidates a changed preview and places a single order", async ({
  page,
}) => {
  // Five map sizes each allow up to five seconds for external tiles.
  test.setTimeout(60000);
  const submissions: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith("/api/orders"))
      submissions.push(r.url());
  });
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto("/restaurants/R001");
  const dish = page
    .getByRole("article", { name: "Mysore Masala Dosa", exact: true })
    .first();
  await dish.getByRole("button").click();
  await page.getByRole("button", { name: "Cart, 1 items" }).click();
  await page.getByRole("dialog").getByText("Checkout").click();
  const review = page.getByRole("button", { name: "Review order" });
  await review.click();
  await expect(page.getByRole("timer")).toContainText("Expires in");
  await page.getByRole("button", { name: "Edit cart" }).click();
  await page.getByRole("button", { name: /Add another/ }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/details changed/)).toBeVisible();
  await expect(page.getByRole("timer")).toHaveCount(0);
  await page.getByRole("button", { name: "Edit cart" }).click();
  await page.getByRole("button", { name: /Reduce cart/ }).click();
  await page.keyboard.press("Escape");
  await review.click();
  await expect(page.getByText("Cash on delivery")).toBeVisible();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1440, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 940 });
    await waitForPhotos(page);
    await page.screenshot({ path: "test-results/checkout-" + width + ".jpg" });
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  expect(submissions).toHaveLength(0);
  await page.getByRole("button", { name: /Place order/ }).dblclick();
  await expect(
    page.getByRole("heading", { name: "Order placed" }),
  ).toBeVisible();
  expect(submissions).toHaveLength(1);
  await expect(
    page.getByRole("button", { name: "Cart, 0 items" }),
  ).toBeVisible();
  await page.getByText("Track order").click();
  await expect(page.getByRole("status")).toHaveText("Placed");
  await page.reload();
  await expect(page.getByTitle("Simulated rider")).toBeVisible();
  await expect(page.getByRole("timer")).toContainText("min");
  for (const width of [1440, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: width === 360 ? 1380 : 940 });
    await page
      .waitForFunction(
        () =>
          document.querySelectorAll(".deliveryMap .leaflet-tile-loaded")
            .length > 0 &&
          document.querySelectorAll(".deliveryMap .leaflet-tile").length ===
            document.querySelectorAll(".deliveryMap .leaflet-tile-loaded")
              .length,
        undefined,
        { timeout: 5000 },
      )
      .catch(() => {});
    await page.waitForTimeout(350);
    await waitForPhotos(page);
    await page.screenshot({
      fullPage: true,
      path: "test-results/track-" + width + ".jpg",
    });
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.getByText("All orders").click();
  await expect(page.getByText("Your orders")).toBeVisible();
  await expect(page.getByText("Chaat Hub 1")).toBeVisible();
  for (const width of [1440, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await waitForPhotos(page);
    await page.screenshot({ path: "test-results/orders-" + width + ".jpg" });
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  const repeat = page.getByRole("button", { name: "Reorder", exact: true });
  await repeat.click();
  await expect(page).toHaveURL(/checkout/);
  await expect(
    page.getByText("1 × Mysore Masala Dosa", { exact: true }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Orders", exact: true }).click();
  await repeat.click();
  await page.getByText("Keep my cart").click();
  await expect(page).toHaveURL(/orders/);
  await repeat.click();
  await page.getByText("Replace and review").click();
  await expect(page).toHaveURL(/checkout/);
  await review.click();
  await expect(page.getByRole("timer")).toBeVisible();
  expect(submissions).toHaveLength(1);
  await page.getByText("Cancel preview").click();
  await expect(page.getByRole("timer")).toHaveCount(0);
  await expect(review).toBeEnabled();
  await expect(
    page.getByText("1 × Mysore Masala Dosa", { exact: true }),
  ).toBeVisible();
  await review.click();
  await expect(page.getByRole("timer")).toBeVisible();
  expect(submissions).toHaveLength(1);
});

test("address book adds, switches, edits and removes a saved pin", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.goto("/profile");
  await page.getByRole("button", { name: "Add address" }).click();
  await page.getByLabel("Delivery city").selectOption("Pune");
  await page.getByLabel("Flat or building").fill("Office 5");
  await page.getByLabel("Street and area").fill("Camp");
  await page.getByText("Save address").click();
  await page.getByText("Make default").click();
  await expect(page.getByText(/Switching to Pune/)).toBeVisible();
  await page.getByText("Use this address").click();
  await expect(
    page.getByRole("button", { name: "Pune", exact: true }),
  ).toBeVisible();
  await page.reload();
  const first = page.locator(".savedPin").first();
  await expect(first).toContainText("Office 5");
  await first.getByText("Edit", { exact: true }).click();
  await page.getByLabel("Flat or building").fill("Office 6");
  await page.getByText("Save address").click();
  await expect(first).toContainText("Office 6");
  await page.getByText("Remove", { exact: true }).click();
  await page.getByRole("button", { name: "Remove address" }).click();
  await expect(page.locator(".savedPin")).toHaveCount(1);
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test("account displays a token once, copies and revokes it", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value: string) => {
          if (!value.startsWith("twg_mcp_")) throw new Error("Wrong token");
        },
      },
    }),
  );
  await page.goto("/profile");
  const create = page.getByRole("button", { name: "Generate MCP token" });
  await expect(create).toBeEnabled();
  await expect(page.getByText("Default", { exact: true })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1440, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: width === 360 ? 1460 : 960 });
    await waitForPhotos(page);
    await page.screenshot({
      path: "test-results/profile-" + width + ".jpg",
      fullPage: true,
    });
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await create.click();
  await expect(page.getByLabel("Bearer token")).toBeVisible();
  await page.getByText("Copy token").click();
  await expect(page.getByText("Token copied.")).toBeVisible();
  await page.getByText("Done", { exact: true }).click();
  await page.reload();
  await expect(page.getByLabel("Bearer token")).toHaveCount(0);
  const revoke = page.getByRole("button", { name: "Revoke token" });
  await revoke.click();
  await page.getByText("Keep token").click();
  await revoke.click();
  await page.getByText("Yes, revoke").click();
  await expect(create).toBeEnabled();
  await expect(page.getByText("Token revoked.")).toBeVisible();
});

test("explore every city and open a remote dish without moving delivery", async ({
  page,
}) => {
  await page.goto("/");
  const venues = page.getByRole("button", { name: /Restaurants 120/ });
  await expect(venues).toBeVisible();
  await expect(page.locator(".listing")).toHaveCount(120);
  await page.getByRole("button", { name: /Dishes 3,000/ }).click();
  await expect(page.locator(".listing")).toHaveCount(48);
  await page.getByLabel("Dish page", { exact: true }).selectOption("63");
  await expect(page.locator(".listing")).toHaveCount(24);
  await page.getByLabel("Browse city").selectOption("Mumbai");
  await expect(page.getByRole("button", { name: /Dishes 500/ })).toBeVisible();
  await expect(page.getByLabel("Dish page", { exact: true })).toHaveValue("1");
  await page.reload();
  await expect(page.getByLabel("Browse city")).toHaveValue("Mumbai");
  const item = page.locator(".listing").first();
  await expect(item).toContainText("Mumbai");
  await expect(item).toContainText("Outside your delivery city");
  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await waitForPhotos(page);
    await page.screenshot({ path: "test-results/dishes-" + width + ".jpg" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  const name = await item.locator("h3").innerText();
  await item.click();
  await expect(page.locator(".dishCard").first()).toContainText(name);
  await expect(page.locator(".dishCard button:enabled")).toHaveCount(0);
  await page.getByText("Back to dishes").click();
  await expect(page.getByLabel("Browse city")).toHaveValue("Mumbai");
  await page.getByRole("button", { name: /Restaurants 20/ }).click();
  await expect(page.locator(".listing")).toHaveCount(20);
  await page.getByLabel("Browse city").selectOption("all");
  await expect(venues).toBeVisible();
  await expect(page.getByRole("button", { name: "Bengaluru" })).toBeVisible();
});

test("a temporary database outage retries the cart read once", async ({
  page,
}) => {
  let reads = 0;
  await page.route("**/api/cart", async (route) => {
    reads++;
    if (reads === 1)
      return route.fulfill({
        status: 503,
        json: {
          code: "database_unavailable",
          message: "Database temporarily unavailable.",
        },
      });
    await route.continue();
  });
  const recovered = page.waitForResponse(
    (r) => r.url().endsWith("/api/cart") && r.ok(),
  );
  await page.goto("/");
  await recovered;
  expect(reads).toBe(2);
});
