import type { Page } from "@playwright/test";
export async function browserSession(page: Page, token: string) {
  await page.addInitScript((access_token) => {
    if (location.pathname === "/login") return;
    localStorage.setItem(
      "twiggy.auth",
      JSON.stringify({
        access_token,
        refresh_token: "test-only",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: "browser-test", email: "example@example.com" },
      }),
    );
  }, token);
}
