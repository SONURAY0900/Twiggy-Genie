import type { Cart } from "@/types/commerce";
import { api, request, check } from "./client";
import { readEvents } from "./sse";
import type { components } from "./types";
export type Details = components["schemas"]["OrderDetails"];
export type Summary = components["schemas"]["OrderSummary"];
export const path = (id: string) => "/orders/" + encodeURIComponent(id);
export const getOrder = (id: string, signal: AbortSignal) =>
  api<Details>(path(id), "GET", undefined, signal);
export const cancelOrder = (id: string) =>
  api<Details>(path(id) + "/cancel", "POST");
export const terminal = (s: string) => s === "DELIVERED" || s === "CANCELLED";
export const human = (s: string) =>
  s[0] + s.slice(1).toLowerCase().replaceAll("_", " ");
export const date = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
export async function streamOrder(
  id: string,
  signal: AbortSignal,
  receive: (order: Details) => void,
) {
  const response = await check(
    await request(path(id) + "/stream", "GET", undefined, signal),
  );
  if (!response.body) throw new Error("No stream");
  await readEvents(response.body, (event, raw) => {
    if (event !== "order" || signal.aborted) return;
    const order: Details = JSON.parse(raw);
    if (order.order_id === id) receive(order);
  });
}

export const pageSize = 10;
export function historyPage(page: number, signal: AbortSignal) {
  return api<Summary[]>(
    "/orders?limit=" + (pageSize + 1) + "&offset=" + (page - 1) * pageSize,
    "GET",
    undefined,
    signal,
  );
}

export function reorder(id: string, version: number, replace: boolean) {
  const body: components["schemas"]["Reorder"] = {
    expected_version: version,
    replace_existing: replace,
  };
  return api<Cart>(path(id) + "/reorder", "POST", body);
}
