import type { Details } from "@/api/tracking";
export function riderProgress(order: Details, now: number) {
  if (order.status === "DELIVERED") return 1;
  if (order.status !== "OUT_FOR_DELIVERY") return 0;
  const start = order.history?.find((h) => h.status === "OUT_FOR_DELIVERY");
  if (!start) return 0;
  const from = Date.parse(start.occurred_at);
  const duration = Date.parse(order.estimated_delivery) - from;
  return duration > 0 ? Math.min(1, Math.max(0, (now - from) / duration)) : 0;
}
export function etaRange(order: Details, now: number) {
  const minutes = (iso: string) =>
    Math.max(0, Math.ceil((Date.parse(iso) - now) / 60000));
  if (!order.eta_start || !order.eta_end) return "Checking arrival time…";
  const lower = minutes(order.eta_start),
    upper = minutes(order.eta_end);
  if (!upper) return "Awaiting delivery update";
  return lower ? lower + "–" + upper + " min" : "Within " + upper + " min";
}
