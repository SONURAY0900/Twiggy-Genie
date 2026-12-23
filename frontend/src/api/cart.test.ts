import { expect, test, vi } from "vitest";
import { api } from "./client";
import { changeCart } from "./cart";

vi.mock("./client", () => ({ api: vi.fn() }));

test("cart controls distinguish adding, reducing to one and removing", () => {
  const dish = "D0001";
  changeCart({ dish, quantity: 1, add: true });
  expect(api).toHaveBeenLastCalledWith("/cart/items", "POST", {
    dish_id: dish,
  });
  changeCart({ dish, quantity: 1 });
  expect(api).toHaveBeenLastCalledWith("/cart/items/D0001", "PATCH", {
    quantity: 1,
  });
  changeCart({ dish, quantity: 0 });
  expect(api).toHaveBeenLastCalledWith(
    "/cart/items/D0001",
    "DELETE",
    undefined,
  );
});

test("switch sends the version shown during confirmation", () => {
  changeCart({ dish: "D0151", quantity: 1, replaceVersion: 7 });
  expect(api).toHaveBeenLastCalledWith("/cart/replace", "POST", {
    dish_id: "D0151",
    expected_version: 7,
  });
});
