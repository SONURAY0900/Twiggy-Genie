import { api } from "./client";
import type { components } from "./types";
import type { Order, Preview, Cart } from "@/types/commerce";

export type Confirmation = Preview & { confirmation_id: string };
export function remaining(preview: Confirmation, now = Date.now()) {
  const end = Date.parse(preview.expires_at);
  return Number.isFinite(end) ? Math.max(0, Math.ceil((end - now) / 1000)) : 0;
}
export function matchesCart(p: Confirmation, c: Cart) {
  return (
    p.version === c.version &&
    p.restaurant_id === c.restaurant_id &&
    p.total === c.total &&
    p.items.length === c.items.length &&
    p.items.every(
      (item, i) =>
        item.dish_id === c.items[i].dish_id &&
        item.quantity === c.items[i].quantity &&
        item.price === c.items[i].price,
    )
  );
}
export function previewOrder() {
  return api<Confirmation>("/orders/preview", "POST");
}
export function placeOrder(preview: Confirmation, second: boolean) {
  if (!preview.confirmation_id || !remaining(preview))
    throw new Error("Preview expired. Review your cart again.");
  const body: components["schemas"]["Approval"] = {
    confirmation_id: preview.confirmation_id,
    confirmed: true,
    second_approval: second,
    accept_over_budget: preview.over_budget,
  };
  return api<
    | Order
    | {
        status: "SECOND_APPROVAL_REQUIRED";
        confirmation_id: string;
        total: number;
      }
  >("/orders", "POST", body);
}
