import { expect, test } from "@playwright/test";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { once } from "node:events";

test.describe.configure({ mode: "serial" });
for (const width of [360, 1440]) {
  test(
    "signup through tracking and reorder at " + width + "px",
    async ({ page }) => {
      const production = process.env.TWIGGY_PRODUCTION_TEST === "1";
      const local = process.env.DATABASE_URL?.includes("@127.0.0.1:");
      if (production && !local) throw Error("Use a disposable local database");
      test.skip(
        !production && (process.env.TWIGGY_MENU_TEST !== "1" || !local),
        "Requires seeded local PostgreSQL",
      );
      test.setTimeout(60000);
      // Only the external identity provider is simulated. All /api routes use FastAPI.
      const user = {
        id: randomUUID(),
        email: "journey@example.org",
        user_metadata: {},
      };
      const encode = (data: unknown) =>
        Buffer.from(JSON.stringify(data)).toString("base64url");
      const token = [
        encode({ alg: "HS256", typ: "JWT" }),
        encode({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 }),
        "dGVzdA",
      ].join(".");
      let registered = false;
      const provider = createServer(async (req, res) => {
        res.setHeader("Content-Type", "application/json");
        if (req.url === "/auth/v1/signup" && req.method === "POST") {
          let body = "";
          for await (const chunk of req) body += chunk;
          const account = JSON.parse(body);
          registered =
            account.email === user.email &&
            account.data?.name === "Journey Test" &&
            account.data.phone === "+919876543210";
          if (registered) user.user_metadata = account.data;
          if (registered)
            return res.end(
              JSON.stringify({
                access_token: token,
                refresh_token: "test-only",
                expires_in: 3600,
              }),
            );
        }
        if (
          registered &&
          req.url === "/auth/v1/user" &&
          req.headers.authorization === "Bearer " + token
        )
          return res.end(JSON.stringify(user));
        res.writeHead(401).end("{}");
      });
      provider.listen(8011, "127.0.0.1");
      await once(provider, "listening");
      try {
        await page.route("**/auth/v1/user", (r) => r.fulfill({ json: user }));
        await page.setViewportSize({ width, height: 920 });
        await page.goto("/signup");
        await page.getByLabel("Full name").fill("Journey Test");
        await page.getByLabel("Phone number").fill("+91 98765 43210");
        await page.getByLabel("Email").fill(user.email);
        await page
          .getByLabel("Password", { exact: true })
          .fill("Test-only-427");
        const signup = page.waitForResponse(
          (r) =>
            r.url().endsWith("/api/auth/signup") &&
            r.request().method() === "POST",
        );
        await page.getByRole("button", { name: "Create account" }).click();
        const response = await signup;
        expect(response.ok()).toBeTruthy();
        if (production)
          expect(new URL(response.url()).origin).toBe("http://127.0.0.1:8010");
        await expect(page).toHaveURL(/onboarding$/);
        expect(registered).toBe(true);
        await page.getByRole("radio", { name: /^Vegetarian/ }).check();
        const next = page.getByRole("button", { name: "Continue" });
        await next.click();
        await page.getByRole("spinbutton").fill("500");
        await next.click();
        await page
          .getByRole("button", { name: "Use this pin in Bengaluru" })
          .click();
        await page.getByLabel("Flat or building").fill("4B");
        await page.getByLabel("Street and area").fill("Park Avenue");
        const finish = page.getByRole("button", { name: "Finish setup" });
        await expect(finish).toBeEnabled();
        await finish.click();
        await expect(page.getByLabel("Search", { exact: true })).toBeVisible();
        await page.getByRole("link", { name: "Account", exact: true }).click();
        const details = page.getByRole("group", { name: "Account details" });
        await expect(details).toContainText("Journey Test");
        await expect(details).toContainText(user.email);
        await expect(details).toContainText("+919876543210");
        await page.reload();
        await expect(page.getByLabel("Full name")).toHaveValue("Journey Test");
        await expect(page.getByLabel("Sign-in email")).toHaveValue(user.email);
        await expect(page.getByLabel("Contact phone")).toHaveValue(
          "+919876543210",
        );
        await expect(page.getByText("Default", { exact: true })).toBeVisible();
        await page.screenshot({
          path: "test-results/account-" + width + ".jpg",
          fullPage: true,
        });
        await page
          .getByRole("link", { name: "Twiggy Genie", exact: true })
          .click();
        await page.getByLabel("Search", { exact: true }).fill("Chaat Hub 1");
        await expect(page).toHaveURL(/q=Chaat/);
        await page.getByText("Chaat Hub 1", { exact: true }).click();
        await expect(page).toHaveURL(/restaurants\/R001/);
        await page
          .getByRole("article", { name: "Mysore Masala Dosa", exact: true })
          .first()
          .getByRole("button")
          .click();
        await page.getByRole("button", { name: "Cart, 1 items" }).click();
        await page.getByRole("dialog").getByText("Checkout").click();
        await page.getByRole("button", { name: "Review order" }).click();
        await expect(page.getByText(/Park Avenue/).first()).toBeVisible();
        await page.getByRole("button", { name: /Place order/ }).click();
        await page.getByText("Track order").click();
        await expect(page.getByRole("status")).toHaveText("Placed");
        await page.reload();
        await page.getByRole("button", { name: "Cancel order" }).click();
        await page.getByRole("button", { name: "Yes, cancel" }).click();
        await expect(page.getByRole("status")).toHaveText("Cancelled");
        await page.getByText("All orders").click();
        await page
          .getByRole("button", { name: "Reorder", exact: true })
          .click();
        await expect(page).toHaveURL(/checkout/);
        await expect(
          page.getByText("1 × Mysore Masala Dosa", { exact: true }).first(),
        ).toBeVisible();
        await page.getByRole("button", { name: "Review order" }).click();
        await expect(
          page.getByRole("button", { name: /Place order/ }),
        ).toBeEnabled();
        await page.getByRole("button", { name: "Cancel preview" }).click();
        await expect(
          page.getByRole("button", { name: "Review order" }),
        ).toBeEnabled();
      } finally {
        provider.close();
      }
    },
  );
}
