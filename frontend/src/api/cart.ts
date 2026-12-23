import { api } from "./client";
import type { Cart } from "@/types/commerce";
export const fetchCart = (signal: AbortSignal) =>
  api<Cart>("/cart", "GET", undefined, signal);
type Change = {
  dish: string;
  quantity: number;
  add?: boolean;
  replaceVersion?: number;
};
export function changeCart({ dish, quantity, add, replaceVersion }: Change) {
  if (replaceVersion !== undefined)
    return api<Cart>("/cart/replace", "POST", {
      dish_id: dish,
      expected_version: replaceVersion,
    });
  if (add) return api<Cart>("/cart/items", "POST", { dish_id: dish });
  return setQuantity(dish, quantity);
}
export function setQuantity(id: string, quantity: number) {
  return api<Cart>(
    "/cart/items/" + encodeURIComponent(id),
    quantity ? "PATCH" : "DELETE",
    quantity ? { quantity } : undefined,
  );
}
