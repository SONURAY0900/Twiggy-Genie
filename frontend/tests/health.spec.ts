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
test("streamed preview requires approval", async ({ page }) => {
  await page.route("**/api/eval/token", (r) =>
    r.fulfill({ json: { token: "demo" } }),
  );
  const messages: string[] = [];
  await page.route("**/api/chat", (r) => {
    messages.push(r.request().postDataJSON().message);
    const data = [
      ["conversation", { conversation_id: "abc" }],
      ["tool_started", { name: "view_cart" }],
      ["tool_completed", { name: "view_cart", ok: true }],
      [
        "message_delta",
        { text: messages.length === 1 ? "Place this order?" : "Order placed." },
      ],
      ["done", {}],
    ];
    return r.fulfill({
      contentType: "text/event-stream",
      body: data
        .map(
          ([e, d]) =>
            "event: " + e + "\r\ndata: " + JSON.stringify(d) + "\r\n\r\n",
        )
        .join(""),
    });
  });
  await page.goto("/");
  await page.getByText("Something spicy").click();
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Place this order?")).toBeVisible();
  expect(messages.length).toBe(1);
  await page.getByText("1 tool call").click();
  await expect(page.getByText("view_cart")).toBeVisible();
  await page.getByText("Yes, confirm").click();
  await expect(page.getByText("Order placed.")).toBeVisible();
  expect(messages[1]).toBe("yes");
});
test("browse menus on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/eval/token", (r) =>
    r.fulfill({ json: { token: "demo" } }),
  );
  await page.route("**/api/restaurants?*", (r) =>
    r.fulfill({
      json: [
        {
          id: "R001",
          name: "Chaat Hub 1",
          cuisine: "South Indian",
          rating: 4.7,
          min_price: 343,
          eta_minutes: 35,
          matches: 1,
        },
      ],
    }),
  );
  await page.route("**/api/restaurants/R001/menu?*", (r) =>
    r.fulfill({
      json: {
        dishes: [
          {
            id: "D0001",
            name: "Mysore Masala Dosa",
            allergens: [],
            price: 343,
          },
        ],
      },
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "South Indian" }).click();
  await expect(page.getByLabel("Cuisine", { exact: true })).toHaveValue(
    "South Indian",
  );
  await page.getByText("Chaat Hub 1").click();
  await expect(page.getByText("Mysore Masala Dosa")).toBeVisible();
});
