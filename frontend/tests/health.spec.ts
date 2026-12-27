import { test, expect } from "@playwright/test";

import { browserSession } from "./session";
test.beforeEach(async ({ page }) => {
  await page.route("**/api/restaurants?*", (r) => r.fulfill({ json: [] }));
  await browserSession(page, "demo");
  await page.route("**/api/profile", (r) =>
    r.fulfill({
      json: {
        user_id: "test",
        city: "Bengaluru",
        diet: "veg",
        budget: 500,
        allergens: [],
        lat: 12.97,
        lng: 77.59,
        address: "Test street",
      },
    }),
  );
  await page.route("**/api/cart", (r) =>
    r.fulfill({ json: { items: [], total: 0 } }),
  );
});
test("API health and profile preferences", async ({ page, request }) => {
  expect(
    (await request.get("http://127.0.0.1:5174/api/profile")).status(),
  ).toBe(401);
  await page.goto("/");
  await page.getByRole("button", { name: "Bengaluru" }).click();
  await page.route("**/api/geo/serviceability?*", (r) =>
    r.fulfill({ json: { city: "Pune" } }),
  );
  await page.getByText("Change address").click();
  await page.getByLabel("Delivery city").selectOption("Pune");
  await expect(page.getByText(/Switching to Pune/)).toBeVisible();
  await page.getByRole("button", { name: "peanut" }).click();
  await expect(page.getByRole("button", { name: "peanut" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("Genie alternatives show group totals and preserve the requested count", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const messages: string[] = [];
  const suggestions = {
    restaurant: "Test Kitchen",
    quantity: 10,
    dishes: [{ id: "d1", name: "Kadai Paneer", price: 252, eta_minutes: 28 }],
  };
  await page.route("**/api/chat", (route) => {
    messages.push(route.request().postDataJSON().message);
    const event =
      messages.length === 1
        ? "event: suggestions\ndata: " + JSON.stringify(suggestions)
        : 'event: token\ndata: {"text":"Review these items."}';
    return route.fulfill({
      contentType: "text/event-stream",
      body: event + "\n\nevent: done\ndata: {}\n\n",
    });
  });
  await page.goto("/genie");
  await page.getByLabel("Message Genie").fill("Show me paneer for ten");
  await page.getByLabel("Send message").click();
  const choice = page.getByRole("button", { name: /10 × Kadai Paneer/ });
  await expect(choice).toContainText("₹2520");
  expect(messages).toHaveLength(1);
  await choice.click();
  await expect(page.getByText("Review these items.")).toBeVisible();
  expect(messages[1]).toBe("Order 10 Kadai Paneer from Test Kitchen");
});

test("streamed preview requires approval", async ({ page }) => {
  const cart = {
    items: [{ dish_id: "D0001", quantity: 1, name: "Dosa", price: 343 }],
    version: 2,
    total: 343,
    restaurant_id: "R001",
    eta_minutes: 32,
  };
  const messages: string[] = [];
  const stream = (events: [string, unknown][]) => ({
    contentType: "text/event-stream",
    body: events
      .map(
        ([e, d]) =>
          "event: " + e + "\r\ndata: " + JSON.stringify(d) + "\r\n\r\n",
      )
      .join(""),
  });
  let id = "";
  await page.route("**/api/chat", (r) => {
    const body = r.request().postDataJSON();
    id = body.thread_id;
    messages.push(body.message);
    return r.fulfill(
      stream([
        ["thread", { thread_id: id }],
        ["tool_start", { name: "view_cart", args: {} }],
        ["tool_end", { name: "view_cart", ok: true, summary: "Total ₹343" }],
        ["cart", { cart }],
        [
          "preview",
          {
            ...cart,
            address: "Test street",
            second: false,
            confirmation_id: "handle",
            expires_at: new Date(Date.now() + 60000).toISOString(),
          },
        ],
        ["token", { text: "Place this order?" }],
        ["done", {}],
      ]),
    );
  });
  await page.route("**/api/chat/confirm", (r) => {
    const body = r.request().postDataJSON();
    expect(body).toEqual({
      thread_id: id,
      confirmation_id: "handle",
      confirm_high_value: false,
      cancel: false,
    });
    messages.push("confirmed");
    return r.fulfill(
      stream([
        ["token", { text: "Order " }],
        ["token", { text: "placed." }],
        ["done", {}],
      ]),
    );
  });
  await page.goto("/genie");
  await page.getByText("Something spicy").click();
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Order preview")).toBeVisible();
  expect(messages.length).toBe(1);
  await page.getByText("1 tool call").click();
  await expect(page.getByText("view_cart")).toBeVisible();
  await page.getByText("Yes, confirm").click();
  await expect(page.getByText("Order placed.")).toBeVisible();
  expect(messages[1]).toBe("confirmed");
});
test("browse menus on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/restaurants?*", (r) =>
    r.fulfill({
      json: [
        {
          id: "R001",
          name: "Chaat Hub 1",
          cuisine: "South Indian",
          rating: 4.7,
          min_price: 343,
          is_open: true,
          price_band: 2,
          eta_minutes: 35,
          matches: 1,
        },
      ],
    }),
  );
  await page.route("**/api/restaurants/R001/menu?*", (r) =>
    r.fulfill({
      json: {
        id: "R001",
        name: "Chaat Hub 1",
        city: "Bengaluru",
        cuisine: "South Indian",
        rating: 4.7,
        is_open: true,
        price_band: 2,
        dishes: [
          {
            id: "D0001",
            veg_type: "veg",
            rating: 4.7,
            eta_minutes: 35,
            spice_level: 2,
            name: "Mysore Masala Dosa",
            allergens: [],
            price: 343,
          },
        ],
      },
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "South Indian", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "South Indian", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByText("Chaat Hub 1").click();
  await expect(page.getByText("Mysore Masala Dosa")).toBeVisible();
});
test("checkout requires both approvals over ₹2000", async ({ page }) => {
  const cart = {
    items: [{ name: "Dosa", dish_id: "D0001", quantity: 6, price: 343 }],
    total: 2058,
    eta_minutes: 26,
    over_budget: true,
  };
  await page.route("**/api/cart", (r) => r.fulfill({ json: cart }));
  await page.route("**/api/orders/preview", (r) =>
    r.fulfill({
      json: {
        ...cart,
        confirmation_id: "cid",
        expires_at: new Date(Date.now() + 60000).toISOString(),
        requires_second_approval: true,
      },
    }),
  );
  const approvals: boolean[] = [];
  await page.route("**/api/orders", (r) => {
    const body = r.request().postDataJSON();
    approvals.push(body.second_approval);
    return r.fulfill({
      json: body.second_approval
        ? {
            status: "PLACED",
            order_id: "demo1234",
            total: 2058,
            eta_minutes: 26,
          }
        : { status: "SECOND_APPROVAL_REQUIRED" },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Cart,/ }).click();
  await page.getByRole("dialog").getByText("Checkout").click();
  await page.getByText("Review order", { exact: true }).click();
  await page.getByText("Place order · ₹2058").click();
  await expect(page.getByText(/Please confirm a second/)).toBeVisible();
  expect(approvals).toEqual([false]);
  await page.getByText("Confirm again · ₹2058").click();
  await expect(page.getByText("Order placed", { exact: true })).toBeVisible();
  expect(approvals).toEqual([false, true]);
});
test("live tracking and cancellation", async ({ page }) => {
  const order = {
    order_id: "sample",
    placed_at: new Date().toISOString(),
    total: 343,
    status: "PLACED",
  };
  await page.route("**/api/orders?*", (r) => r.fulfill({ json: [order] }));
  await page.route("**/api/orders/sample", (r) => r.fulfill({ json: order }));
  await page.route("**/api/orders/sample/stream", (r) =>
    r.fulfill({
      contentType: "text/event-stream",
      body:
        "event: order\ndata: " +
        JSON.stringify({ ...order, status: "ACCEPTED" }) +
        "\n\n",
    }),
  );
  await page.route("**/api/orders/sample/cancel", (r) =>
    r.fulfill({ json: { ...order, status: "CANCELLED" } }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Orders", exact: true }).click();
  await page.getByRole("link", { name: "Track order" }).click();
  await expect(page.getByRole("status")).toHaveText("Accepted");
  await page.getByRole("button", { name: "Cancel order" }).click();
  await page.getByRole("button", { name: "Yes, cancel" }).click();
  await expect(page.getByRole("status")).toHaveText("Cancelled");
});
test("responsive home", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Search", { exact: true }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1440, 920, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.screenshot({ path: "test-results/home-" + width + ".jpg" });
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});

test("expired and rejected previews require a fresh review", async ({
  page,
}) => {
  const cart = {
    items: [{ dish_id: "D0001", name: "Dosa", quantity: 1, price: 343 }],
    version: 1,
    total: 343,
    eta_minutes: 25,
    over_budget: false,
  };
  let count = 0;
  await page.route("**/api/cart", (r) => r.fulfill({ json: cart }));
  await page.route("**/api/orders/preview", (r) =>
    r.fulfill({
      json: {
        ...cart,
        confirmation_id: String(++count),
        expires_at: new Date(
          Date.now() + (count === 1 ? 1200 : 60000),
        ).toISOString(),
      },
    }),
  );
  await page.route("**/api/orders", (r) =>
    r.fulfill({
      status: 409,
      json: { message: "Order changed. Preview again." },
    }),
  );
  await page.goto("/checkout");
  const review = page.getByRole("button", { name: "Review order" });
  await review.click();
  await expect(page.getByText(/preview expired/i)).toBeVisible();
  await review.click();
  await page.getByRole("button", { name: /Place order/ }).click();
  await expect(page.getByText("Order changed. Preview again.")).toBeVisible();
  await review.click();
  await page.getByText("Cancel preview").click();
  await expect(review).toBeVisible();
  expect(count).toBe(3);
});

test("tracking reconnects and removes cancellation once preparing", async ({
  page,
}) => {
  const order = {
    order_id: "sample",
    placed_at: new Date().toISOString(),
    total: 343,
    status: "PLACED",
  };
  let connections = 0;
  await page.route("**/api/orders/sample", (r) => r.fulfill({ json: order }));
  await page.route("**/api/orders/sample/stream", (r) =>
    r.fulfill({
      contentType: "text/event-stream",
      body:
        "event: order\ndata: " +
        JSON.stringify({
          ...order,
          status: ++connections === 1 ? "ACCEPTED" : "PREPARING",
        }) +
        "\n\n",
    }),
  );
  await page.goto("/orders/sample");
  await expect(page.getByRole("status")).toHaveText("Accepted");
  await expect(
    page.getByRole("button", { name: "Cancel order" }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Preparing");
  await expect(page.getByRole("button", { name: "Cancel order" })).toHaveCount(
    0,
  );
  expect(connections).toBeGreaterThanOrEqual(2);
});

test("history handles refresh errors and preserves pagination after viewing a receipt", async ({
  page,
}) => {
  let fail = true;
  const orders = Array.from({ length: 11 }, (_, i) => ({
    order_id: "past" + i,
    restaurant_name: "Cafe " + i,
    placed_at: new Date().toISOString(),
    status: "DELIVERED",
    total: 200,
    item_count: 1,
  }));
  await page.route("**/api/orders?*", (r) => {
    if (fail) {
      fail = false;
      return r.fulfill({
        status: 503,
        json: { message: "History unavailable" },
      });
    }
    return r.fulfill({
      json: orders.slice(
        Number(new URL(r.request().url()).searchParams.get("offset")),
      ),
    });
  });
  await page.route("**/api/orders/past10", (r) =>
    r.fulfill({ json: orders[10] }),
  );
  await page.goto("/orders");
  await expect(page.getByText("History unavailable")).toBeVisible();
  await page.getByRole("button", { name: "Retry" }).click();
  await page.getByText("Older orders").click();
  await expect(page.getByText("Cafe 10")).toBeVisible();
  await page.getByText("View receipt").click();
  await expect(page.getByRole("status")).toHaveText("Delivered");
  await page.getByText("All orders").click();
  await expect(page).toHaveURL(/page=2/);
  await page.getByText("Newer orders").click();
  await expect(page.getByText("Cafe 0")).toBeVisible();
});

test("account validates and updates contact metadata and signs out", async ({
  page,
}) => {
  await page.route("**/api/addresses", (r) => r.fulfill({ json: [] }));
  await page.route("**/api/mcp-token", (r) =>
    r.fulfill({ body: "null", contentType: "application/json" }),
  );
  let saved;
  await page.route("**/auth/v1/user", (r) => {
    saved = r.request().postDataJSON().data;
    return r.fulfill({
      json: {
        id: "browser-test",
        email: "example@example.com",
        user_metadata: saved,
      },
    });
  });
  await page.route("**/auth/v1/logout*", (r) => r.fulfill({ status: 204 }));
  await page.goto("/");
  await page.getByRole("link", { name: "Account" }).click();
  await expect(page.getByLabel("Sign-in email")).toHaveValue(
    "example@example.com",
  );
  await page.getByLabel("Full name").fill("  Test Person  ");
  await page.getByLabel("Contact phone").fill("123");
  await page.getByText("Save details").click();
  await expect(page.getByText(/Enter 10/)).toBeVisible();
  await page.getByLabel("Contact phone").fill("+91 98765 43210");
  await page.getByText("Save details").click();
  await expect(page.getByText("Contact details saved.")).toBeVisible();
  expect(saved).toEqual({ name: "Test Person", phone: "+919876543210" });
  await page.getByRole("link", { name: "Twiggy Genie", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("link", { name: "Account" }).click();
  await expect(page.getByLabel("Full name")).toHaveValue("Test Person");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/login$/);
});

test("Genie requires two distinct approvals and never acts on plain reply text", async ({
  page,
}) => {
  const cart = {
    version: 2,
    items: [{ dish_id: "D0001", name: "Dosa", quantity: 6, price: 343 }],
    total: 2058,
    eta_minutes: 30,
    over_budget: true,
  };
  const preview = {
    ...cart,
    confirmation_id: "first",
    second: false,
    high_value: true,
    expires_at: new Date(Date.now() + 60000).toISOString(),
    address: "Test street",
  };
  const stream = (name: string, value: unknown) => ({
    contentType: "text/event-stream",
    body:
      "event: " +
      name +
      "\ndata: " +
      JSON.stringify(value) +
      "\n\nevent: done\ndata: {}\n\n",
  });
  let approvals = 0;
  await page.route("**/api/cart", (r) => r.fulfill({ json: cart }));
  await page.route("**/api/chat", (r) => r.fulfill(stream("preview", preview)));
  await page.route("**/api/chat/confirm", (r) => {
    const body = r.request().postDataJSON();
    expect(body.confirm_high_value).toBe(approvals === 1);
    expect(body.confirmation_id).toBe(approvals ? "second" : "first");
    approvals++;
    return r.fulfill(
      approvals === 1
        ? stream("preview", {
            ...preview,
            second: true,
            confirmation_id: "second",
          })
        : stream("token", { text: "Place this order?" }),
    );
  });
  await page.goto("/genie");
  await page.getByLabel("Message Genie").fill("Order six dosas");
  await page.getByLabel("Message Genie").press("Enter");
  await page.getByText("Yes, confirm").click();
  await expect(page.getByText("Confirm again", { exact: true })).toBeVisible();
  expect(approvals).toBe(1);
  await page.getByText("Confirm again", { exact: true }).click();
  await expect(
    page.getByText("Place this order?", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Yes, confirm|Confirm again/i }),
  ).toHaveCount(0);
  expect(approvals).toBe(2);
});

test("expired Genie preview can be declined without placing an order", async ({
  page,
}) => {
  const cart = {
    items: [],
    version: 1,
    total: 0,
    eta_minutes: 0,
    over_budget: false,
  };
  await page.route("**/api/chat", (r) =>
    r.fulfill({
      contentType: "text/event-stream",
      body:
        "event: preview\ndata: " +
        JSON.stringify({
          ...cart,
          confirmation_id: "stale",
          second: false,
          expires_at: new Date(0).toISOString(),
        }) +
        "\n\nevent: done\ndata: {}\n\n",
    }),
  );
  await page.route("**/api/chat/confirm", (r) => {
    expect(r.request().postDataJSON().cancel).toBe(true);
    return r.fulfill({
      contentType: "text/event-stream",
      body: 'event: token\ndata: {"text":"Stopped."}\n\nevent: done\ndata: {}\n\n',
    });
  });
  await page.goto("/genie");
  await page.getByLabel("Message Genie").fill("Review cart");
  await page.getByLabel("Message Genie").press("Enter");
  await expect(page.getByText("Refresh preview")).toBeVisible();
  await expect(page.getByText("Yes, confirm")).toHaveCount(0);
  await page.getByText("Cancel preview").click();
  await expect(page.getByText("Stopped.", { exact: true })).toBeVisible();
});
test("Genie recovers a dropped stream without replaying the request", async ({
  page,
}) => {
  let sends = 0;
  await page.route("**/api/chat", (r) => {
    sends++;
    return r.fulfill({
      contentType: "text/event-stream",
      body: 'event: token\ndata: {"text":"Checking"}\n\n',
    });
  });
  await page.route("**/api/chat/*?rich=true", (r) =>
    r.fulfill({ json: [{ role: "assistant", content: "Restored reply" }] }),
  );
  await page.goto("/genie");
  await page.getByLabel("Message Genie").fill("View cart");
  await page.getByLabel("Message Genie").press("Enter");
  await page.getByText("Reload conversation").click();
  await expect(page.getByText("Restored reply")).toBeVisible();
  await page.getByText("New chat").click();
  await expect(page.getByText("Something spicy")).toBeVisible();
  expect(sends).toBe(1);
});

test("voice recording puts a transcript in the draft for review", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext();
      const output = context.createMediaStreamDestination();
      const source = context.createOscillator();
      source.connect(output);
      source.start();
      return output.stream;
    };
  });
  let uploads = 0,
    sends = 0;
  await page.route("**/api/voice/transcribe", (r) => {
    uploads++;
    expect(r.request().headers()["authorization"]).toBe("Bearer demo");
    expect(r.request().postDataBuffer()?.toString("latin1")).toContain(
      "audio/webm",
    );
    return r.fulfill({ json: { text: "one dosa" } });
  });
  await page.route("**/api/chat", (r) => {
    sends++;
    return r.abort();
  });
  await page.goto("/genie");
  const draft = page.getByLabel("Message Genie");
  await draft.fill("Order");
  await page.getByLabel("Record voice message").click();
  await expect(page.getByLabel("Send message")).toBeDisabled();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByLabel("Record voice message").click();
  await expect(page.getByText(/Recording · Stop/)).toBeVisible();
  await page.waitForTimeout(500);
  await page.getByLabel("Stop and transcribe").click();
  await expect(draft).toHaveValue("Order one dosa");
  expect(uploads).toBe(1);
  await page.getByLabel("Record voice message").hover();
  await page.mouse.down();
  await expect(page.getByLabel("Stop and transcribe")).toBeVisible();
  await page.waitForTimeout(450);
  await page.mouse.move(10, 10);
  await page.mouse.up();
  await expect(draft).toHaveValue("Order one dosa one dosa");
  await draft.fill("Order two dosas");
  expect(uploads).toBe(2);
  expect(sends).toBe(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
test("voice denial keeps typing available", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  await page.goto("/genie");
  await page.getByLabel("Record voice message").click();
  await expect(page.getByText(/Microphone blocked/)).toBeVisible();
  await expect(page.getByLabel("Message Genie")).toBeEditable();
});

test("voice reads only new replies, falls back on rate limit and stops before mic access", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        speak: (u: SpeechSynthesisUtterance) =>
          (document.body.dataset.read = u.text),
        cancel: () => (document.body.dataset.read = "stopped"),
      },
    });
    navigator.mediaDevices.getUserMedia = async () => {
      document.body.dataset.beforeMic = document.body.dataset.read;
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  let requests = 0;
  await page.route("**/api/chat", (r) =>
    r.fulfill({
      contentType: "text/event-stream",
      body: 'event: token\ndata: {"text":"One dosa."}\n\nevent: done\ndata: {}\n\n',
    }),
  );
  await page.route("**/api/voice/speak", (r) => {
    requests++;
    expect(r.request().postDataJSON()).toEqual({ text: "One dosa." });
    return r.fulfill({ status: 429, json: { detail: "Busy" } });
  });
  await page.goto("/genie");
  const speaker = page.getByLabel("Read replies aloud");
  const field = page.getByLabel("Message Genie");
  await expect(speaker).toHaveAttribute("aria-pressed", "false");
  await field.fill("What did I order?");
  await field.press("Enter");
  await expect(page.getByText("One dosa.", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Send message")).toBeEnabled();
  expect(requests).toBe(0);
  await speaker.click();
  await field.fill("Repeat");
  await field.press("Enter");
  await expect(page.locator("body")).toHaveAttribute("data-read", "One dosa.");
  expect(requests).toBe(1);
  await page.getByLabel("Record voice message").click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-before-mic",
    "stopped",
  );
  await speaker.click();
  await expect(speaker).toHaveAttribute("aria-pressed", "false");
});

test("voice plays WAV chunks in order and stops on mute", async ({ page }) => {
  const reply = "Dosa ".repeat(39) + "and a cup of coffee.";
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = async function () {
      const count = Number(document.body.dataset.played || 0) + 1;
      document.body.dataset.played = String(count);
      if (count === 1) this.dispatchEvent(new Event("ended"));
    };
    HTMLMediaElement.prototype.pause = function () {
      document.body.dataset.paused = document.body.dataset.played;
    };
  });
  await page.route("**/api/chat", (r) =>
    r.fulfill({
      contentType: "text/event-stream",
      body:
        "event: token\ndata: " +
        JSON.stringify({ text: reply }) +
        "\n\nevent: done\ndata: {}\n\n",
    }),
  );
  const parts: string[] = [];
  await page.route("**/api/voice/speak", (r) => {
    parts.push(r.request().postDataJSON().text);
    return r.fulfill({ contentType: "audio/wav", body: "test audio" });
  });
  await page.goto("/genie");
  const speaker = page.getByLabel("Read replies aloud");
  await speaker.click();
  await page.getByLabel("Message Genie").fill("Read my order");
  await page.getByLabel("Send message").click();
  await expect(page.locator("body")).toHaveAttribute("data-played", "2");
  expect(parts.every((part) => part.length <= 200)).toBe(true);
  expect(parts.join(" ")).toBe(reply);
  await speaker.click();
  await expect(page.locator("body")).toHaveAttribute("data-paused", "2");
});

test("Home overlaps profile and menu reads and waits for profile authorization", async ({
  page,
}) => {
  let finish!: () => void;
  const gate = new Promise<void>((resolve) => {
    finish = resolve;
  });
  let requests = 0;
  await page.route("**/api/profile", async (route) => {
    await gate;
    await route.fallback();
  });
  await page.route("**/api/restaurants?*", (r) => {
    requests++;
    return r.fulfill({
      json: [
        {
          id: "R001",
          city: "Bengaluru",
          name: "Chaat Hub 1",
          cuisine: "South Indian",
          rating: 4.7,
          min_price: 228,
          is_open: true,
          price_band: 2,
          eta_minutes: 35,
          matches: 25,
        },
      ],
    });
  });
  try {
    await page.goto("/");
    await expect.poll(() => requests).toBe(1);
    await expect(page.getByText("Chaat Hub 1")).toHaveCount(0);
  } finally {
    finish();
  }
  await expect(page.getByText("Chaat Hub 1")).toBeVisible();
  expect(requests).toBe(1);
});
