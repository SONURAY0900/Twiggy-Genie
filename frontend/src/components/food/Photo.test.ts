import { readFileSync, existsSync } from "node:fs";
import { it, expect } from "vitest";
import { restaurantPhoto, menuRows, cuisines, imageFor } from "./Photo";
import gallery from "./photos.json";

it("gives every venue and every dish on its menu a distinct credited photo", () => {
  const venues: { id: string; cuisine: string }[] = JSON.parse(
    readFileSync("../dataset/restaurants.json", "utf8"),
  );
  const dishes: { id: string; name: string; restaurant_id: string }[] =
    JSON.parse(readFileSync("../dataset/dishes.json", "utf8"));
  const credits = readFileSync("../docs/IMAGE_CREDITS.md", "utf8");
  const covers = new Set(["thali", ...cuisines.map((c) => imageFor(c))]);
  for (const v of venues) {
    const cover = restaurantPhoto(v.id, v.cuisine);
    expect(covers.has(cover), v.id).toBe(false);
    covers.add(cover);
    const menu = dishes.filter((d) => d.restaurant_id === v.id);
    const rows = menuRows(v.cuisine, menu, cover);
    expect(rows.map((r) => r.dish)).toEqual(menu);
    expect(new Set([cover, ...rows.map((r) => r.photo)]).size, v.id).toBe(
      menu.length + 1,
    );
  }
  for (const photo of Object.values(gallery.photos).flat()) {
    for (const dir of ["", "small/"])
      expect(existsSync("public/food/" + dir + photo + ".webp"), photo).toBe(
        true,
      );
    expect(credits).toContain("/food/" + photo + ".webp)");
  }
});
