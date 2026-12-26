import { browserSession } from "./session";
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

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
  await expect(
    page
      .getByRole("complementary", { name: "Nearby restaurants" })
      .getByRole("link")
      .first(),
  ).toBeVisible();
  await page.getByLabel("Dark theme").click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator(".nearbyList img").first()).toBeVisible();
  await page.evaluate(async () => {
    await Promise.all([...document.images].map((im) => im.decode()));
  });
  await page.screenshot({ path: "test-results/discover.jpg" });
  const sample = process.env.TWIGGY_VOICE_SAMPLE;
  const field = page.getByLabel("Message Genie");
  if (sample) {
    // Route a synthetic WAV through the real browser recorder and Whisper.
    await page.evaluate((encoded) => {
      navigator.mediaDevices.getUserMedia = async () => {
        const ctx = new AudioContext();
        await ctx.resume();
        const destination = ctx.createMediaStreamDestination();
        const source = ctx.createBufferSource();
        source.buffer = await ctx.decodeAudioData(
          Uint8Array.from(atob(encoded), (ch) => ch.charCodeAt(0)).buffer,
        );
        source.connect(destination);
        source.onended = () => {
          document.body.dataset.sampleDone = "true";
        };
        source.start(ctx.currentTime + 0.25);
        return destination.stream;
      };
    }, readFileSync(sample).toString("base64"));
    await page.setViewportSize({ width: 360, height: 800 });
    await page.getByLabel("Record voice message").hover();
    await page.mouse.down();
    await expect(page.locator("body")).toHaveAttribute(
      "data-sample-done",
      "true",
      { timeout: 15000 },
    );
    await expect(page.getByLabel("Stop and transcribe")).toBeVisible();
    await page.mouse.up();
    await expect(field).toHaveValue(/dosa/i, { timeout: 40000 });
    await expect(page.getByText("Order preview", { exact: true })).toHaveCount(
      0,
    );
    await page.screenshot({ path: "test-results/voice-360.jpg" });
    // Specify the exact dish in the draft without adding a second request.
    const draft = await field.inputValue();
    await field.fill(
      draft
        .replace(/masala dosa/i, "Mysore Masala Dosa under ₹500")
        .replace(/^I would like/i, "Order"),
    );
  } else await field.fill("Order one Mysore Masala Dosa under ₹500");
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
