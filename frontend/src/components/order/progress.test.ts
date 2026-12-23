import { expect, test } from "vitest";
import { etaRange, riderProgress } from "./progress";
import type { Details } from "@/api/tracking";
const time = (min: number) => new Date(min * 60000).toISOString();
const order = {
  status: "OUT_FOR_DELIVERY",
  estimated_delivery: time(30),
  eta_start: time(27),
  eta_end: time(33),
  history: [{ status: "OUT_FOR_DELIVERY", occurred_at: time(20) }],
} as Details;
test("rider starts at pickup, interpolates and stops at home", () => {
  expect(riderProgress(order, 0)).toBe(0);
  expect(riderProgress(order, 25 * 60000)).toBe(0.5);
  expect(riderProgress(order, 40 * 60000)).toBe(1);
  expect(riderProgress({ ...order, status: "PREPARING" }, 25 * 60000)).toBe(0);
});
test("arrival countdown stays within server bounds", () => {
  expect(etaRange(order, 20 * 60000)).toBe("7–13 min");
  expect(etaRange(order, 31 * 60000)).toBe("Within 2 min");
  expect(etaRange(order, 34 * 60000)).toBe("Awaiting delivery update");
});
