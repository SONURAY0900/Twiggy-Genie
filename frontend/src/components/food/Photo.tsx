import { useState } from "react";
import catalogue from "./photos.json";

const chips: Record<string, string> = catalogue.chips;
const covers: Record<string, string> = catalogue.covers;
const groups: Record<string, string> = catalogue.group;
const photos: Record<string, string[]> = catalogue.photos;
export const cuisines = Object.keys(chips);

export function restaurantPhoto(id: string, cuisine: string) {
  return covers[id] ?? chips[cuisine] ?? "thali";
}

function choices(name: string) {
  // The supplied menu appends portion variants in parentheses.
  const base = name.toLowerCase().split(" (")[0].trim();
  return photos[groups[base]] ?? [];
}

export function imageFor(cuisine: string, name = "") {
  return choices(name)[0] ?? chips[cuisine] ?? "thali";
}

// Preserve the API sort. For long single-dish searches, cycle through all
// matching photographs before reusing the least recently displayed one.
export function menuRows<T extends { name: string; id: string }>(
  cuisine: string,
  menu: T[],
  cover = "",
) {
  const last = new Map<string, number>();
  return menu.map((dish, index) => {
    const options = choices(dish.name).filter((photo) => photo !== cover);
    const start = Number(dish.id.replace(/\D/g, "")) % options.length || 0;
    const rotated = options.slice(start).concat(options.slice(0, start));
    const photo = rotated.reduce(
      (best, candidate) =>
        (last.get(candidate) ?? -1) < (last.get(best) ?? -1) ? candidate : best,
      rotated[0] ?? imageFor(cuisine, dish.name),
    );
    last.set(photo, index);
    return { dish, photo };
  });
}
export function Photo({
  name,
  priority = false,
  large = false,
}: {
  name: string;
  priority?: boolean;
  large?: boolean;
}) {
  const [failed, fail] = useState("");
  return !name || failed === name ? (
    <span className="photo" aria-hidden="true" />
  ) : (
    <img
      className="photo"
      width="960"
      height="720"
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      alt=""
      src={"/food/small/" + name + ".webp"}
      srcSet={
        "/food/small/" + name + ".webp 480w, /food/" + name + ".webp 960w"
      }
      sizes={
        large
          ? "(min-width: 1280px) 300px, (min-width: 960px) 25vw, (min-width: 700px) 33vw, 50vw"
          : "160px"
      }
      onError={() => fail(name)}
    />
  );
}
