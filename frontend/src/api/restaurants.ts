import type { components } from "./types";
import { api } from "./client";
export type Listing = components["schemas"]["RestaurantCard"];
export type Menu = components["schemas"]["RestaurantMenu"];
export type MenuDish = components["schemas"]["MenuDish"];
export function browseParams(params: URLSearchParams) {
  const query = new URLSearchParams({ browse: "true" });
  for (const key of [
    "q",
    "cuisine",
    "min_rating",
    "max_eta",
    "max_price",
    "veg",
  ]) {
    const value = params.get(key)?.trim();
    if (value) query.set(key, value);
  }
  return query.toString();
}
export function restaurants(query: string, signal: AbortSignal) {
  return api<Listing[]>("/restaurants?" + query, "GET", undefined, signal);
}
export function menu(id: string, query: string, signal: AbortSignal) {
  return api<Menu>(
    "/restaurants/" + encodeURIComponent(id) + "/menu?" + query,
    "GET",
    undefined,
    signal,
  );
}

export type DishPage = components["schemas"]["DishPage"];
export const pageSize = 48;
export function dishPage(query: string, signal: AbortSignal) {
  return api<DishPage>("/dishes?" + query, "GET", undefined, signal);
}
