import { test, expect, vi } from "vitest";
import { api } from "./client";
import {
  matchesCart,
  remaining,
  placeOrder,
  type Confirmation,
} from "./orders";
vi.mock("./client", () => ({ api: vi.fn() }));
const preview: Confirmation = {
  confirmation_id: "id",
  address: "Home",
  version: 2,
  restaurant_id: "R001",
  total: 2058,
  eta_minutes: 30,
  max_total: null,
  items: [
    { dish_id: "D0001", quantity: 6, price: 343, name: "Dosa", allergens: [] },
  ],
  over_budget: true,
  expires_at: new Date(Date.now() + 60000).toISOString(),
  requires_second_approval: true,
};
test("preview is invalid when its cart changes", () => {
  expect(matchesCart(preview, preview)).toBe(true);
  expect(matchesCart(preview, { ...preview, version: 3 })).toBe(false);
  expect(matchesCart(preview, { ...preview, items: [] })).toBe(false);
});
test("countdown rounds partial seconds up and rejects expired confirmations", () => {
  const end = Date.parse(preview.expires_at);
  expect(remaining(preview, end - 1001)).toBe(2);
  expect(remaining(preview, end)).toBe(0);
  expect(() =>
    placeOrder({ ...preview, expires_at: "invalid" }, false),
  ).toThrow(/expired/);
  expect(api).not.toHaveBeenCalled();
});
test("two explicit requests carry the same confirmation ID", () => {
  for (const second of [false, true]) {
    placeOrder(preview, second);
    expect(api).toHaveBeenLastCalledWith("/orders", "POST", {
      confirmation_id: "id",
      confirmed: true,
      accept_over_budget: true,
      second_approval: second,
    });
  }
});
