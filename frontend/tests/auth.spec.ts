import { test, expect } from "@playwright/test";

test("signup validates identity, normalizes phone and waits for verification", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveURL(/login$/);
  await page.getByRole("link", { name: "Create account" }).click();
  const submit = page.getByRole("button", { name: "Create account" });
  await submit.click();
  await expect(page.getByText(/Enter 10/)).toBeVisible();
  await page.getByLabel("Full name").fill(" Test Person ");
  await page.getByLabel("Phone number").fill("+91 98765 43210");
  await page.getByLabel("Email").fill("signup@example.org");
  await page.getByLabel("Password", { exact: true }).fill("test-only");
  await page.route("**/api/auth/signup", (r) => {
    expect(r.request().postDataJSON()).toEqual({
      name: "Test Person",
      phone: "+919876543210",
      email: "signup@example.org",
      password: "test-only",
    });
    return r.fulfill({ json: { confirmation_required: true } });
  });
  await submit.click();
  await expect(page.getByText("Check your email")).toBeVisible();
  await page.getByRole("link", { name: "Back to sign in" }).click();
  await expect(page).toHaveURL(/login$/);
});

test("login shows API errors, restores a session, requires profile, logs out on 401", async ({
  page,
}) => {
  const encode = (data: unknown) =>
    Buffer.from(JSON.stringify(data)).toString("base64url");
  const token =
    encode({ alg: "HS256", typ: "JWT" }) +
    "." +
    encode({ sub: "abc", exp: Math.floor(Date.now() / 1000) + 3600 }) +
    ".dGVzdA";
  let attempts = 0;
  await page.route("**/api/auth/login", (r) =>
    ++attempts === 1
      ? r.fulfill({
          status: 401,
          json: { code: "invalid", message: "Incorrect login" },
        })
      : r.fulfill({
          json: { access_token: token, refresh_token: "test-only" },
        }),
  );
  await page.route("**/auth/v1/user", (r) =>
    r.fulfill({ json: { id: "abc", email: "test@example.org" } }),
  );
  await page.route("**/auth/v1/logout*", (r) => r.fulfill({ status: 204 }));
  let status = 409;
  await page.route("**/api/profile", (r) => {
    expect(r.request().headers().authorization).toBe("Bearer " + token);
    return r.fulfill({
      status,
      json: { detail: "Complete your delivery profile first" },
    });
  });
  await page.goto("/login");
  await page.getByLabel("Email").fill("test@example.org");
  await page.getByLabel("Password", { exact: true }).fill("test-only");
  await page.getByLabel("Show password").click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
    "type",
    "text",
  );
  const submit = page.getByRole("button", { name: "Sign in", exact: true });
  await submit.click();
  await expect(page.getByRole("alert")).toHaveText("Incorrect login");
  await submit.click();
  await expect(page.getByText("Set up your profile")).toBeVisible();
  await expect(page.getByLabel("Message Genie")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Set up your profile")).toBeVisible();
  status = 401;
  await page.reload();
  await expect(page).toHaveURL(/login$/);
  await expect(page.getByText(/Your session expired/)).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("twiggy.auth")))
    .toBeNull();
});

test("responsive auth and theme preference", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("heading", { name: "Sign in" }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page
    .locator(".poster img")
    .evaluate((img: HTMLImageElement) => img.decode());
  await page.screenshot({ path: "test-results/login.png" });
  await page.getByLabel("Use dark theme").click();
  await page.setViewportSize({ width: 1917, height: 1022 });
  await page.goto("/signup");
  await page.getByLabel("Use light theme").waitFor();
  const photo = page.locator(".poster img");
  await photo.evaluate((img: HTMLImageElement) => img.decode());
  expect(
    await photo.evaluate(
      (img: HTMLImageElement) => new URL(img.currentSrc).pathname,
    ),
  ).toMatch(/^\/pav-(1440|2560)\.webp$/);
  await page.screenshot({
    path: "test-results/signup-desktop.jpg",
    quality: 94,
  });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/signup");
  await page.getByLabel("Use light theme").waitFor();
  await page.screenshot({ path: "test-results/signup.png", fullPage: true });
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360);
});
