import { expect, test } from "@playwright/test";
import { browserSession } from "./session";

test("map search is submit-only, blocks unsupported pins and saves a valid address", async ({
  page,
  context,
}) => {
  test.skip(
    process.env.TWIGGY_MAP_TEST !== "1" ||
      !process.env.DATABASE_URL?.includes("@127.0.0.1:"),
    "Requires seeded local PostgreSQL",
  );
  test.setTimeout(70000);
  await page.setViewportSize({ width: 390, height: 844 });
  const r = await page.request.post("/api/eval/token", {
    data: { city: "Bengaluru", diet: "veg", allergens: [], budget: 500 },
  });
  await browserSession(page, (await r.json()).token);
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 23.3441, longitude: 85.3096 });
  let searches = 0;
  page.on("request", (r) => {
    if (r.url().includes("/geo/search?")) searches++;
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Bengaluru" }).click();
  await page.getByText("Change address").click();
  await expect(page.getByRole("link", { name: "OpenStreetMap" })).toBeVisible();
  await page.getByText("Use my location").click();
  await expect(page.getByText("Not serviceable yet")).toBeVisible();
  await expect(page.getByText("Save preferences")).toBeDisabled();
  const search = page.getByLabel("Search area or landmark");
  await search.fill("Cubbon Park, Bengaluru");
  expect(searches).toBe(0);
  await search.press("Enter");
  await page
    .getByRole("button", { name: /Cubbon Park/ })
    .first()
    .click({ timeout: 12000 });
  expect(searches).toBe(1);
  await expect(page.getByText(/Drag or tap/)).toBeVisible();
  const marker = page.getByTitle("Delivery pin");
  await marker.scrollIntoViewIfNeeded();
  const box = await marker.boundingBox();
  if (!box) throw Error("Missing delivery pin");
  const next = page.waitForResponse((r) =>
    r.url().includes("/geo/serviceability?"),
  );
  await page.mouse.move(box.x + 15, box.y + 15);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, box.y + 30, { steps: 10 });
  await page.mouse.up();
  expect((await next).ok()).toBeTruthy();
  await page.getByLabel("Flat or building").fill("4B");
  await page.getByLabel("Landmark (optional)").fill("Park gate");
  await page.getByText("Save preferences").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: "Bengaluru" }).click();
  await expect(
    page.getByRole("dialog").getByText(/Near Park gate/),
  ).toBeVisible();
  await page.getByText("Change address").click();
  await expect(page.getByLabel("Flat or building")).toHaveValue("4B");
  await expect(page.getByLabel("Landmark (optional)")).toHaveValue("Park gate");
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
