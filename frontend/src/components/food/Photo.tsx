import { useState } from "react";
const gallery: Record<string, string[]> = {
  "South Indian": ["masala", "idli", "medu", "upma", "dosa", "lemon", "vada"],
  "North Indian": [
    "paneer",
    "thali",
    "chole",
    "dal",
    "paratha",
    "kadai",
    "rogan",
    "chana",
  ],
  Biryani: ["biryani", "hyderabadi", "kolkata", "pilaf"],
  Chinese: ["noodles", "kungpao", "manchurian", "friedrice"],
  "Street Food": [
    "panipuri",
    "pavbhaji",
    "bhel",
    "vadapav",
    "roll",
    "dabeli",
    "chaat",
  ],
  Healthy: ["salad", "kachumber", "paneertikka", "khichdi", "tikka"],
  Desserts: ["jamun", "brownie", "fruit", "rasmalai", "chikki"],
  Seafood: ["crab", "shrimp", "fish", "prawn", "fishcurry"],
};
export const cuisines = Object.keys(gallery);
const dishes: Record<string, string[]> = {
  dosa: ["masala", "dosa"],
  chettinad: ["chettinad"],
  upma: ["upma"],
  idli: ["idli"],
  vada: ["medu", "vada"],
  "lemon rice": ["lemon"],
  manchurian: ["manchurian"],
  "kung pao": ["kungpao"],
  "chilli paneer": ["paneertikka"],
  "fried rice": ["friedrice"],
  noodles: ["noodles"],
  "chicken biryani": ["hyderabadi", "biryani"],
  "egg biryani": ["kolkata"],
  "mutton biryani": ["biryani"],
  biryani: ["pilaf"],
  "pav bhaji": ["pavbhaji"],
  "vada pav": ["vadapav"],
  "pani puri": ["panipuri"],
  dabeli: ["dabeli"],
  bhel: ["bhel"],
  roll: ["roll"],
  chaat: ["chaat"],
  "paneer tikka": ["paneertikka"],
  khichdi: ["khichdi"],
  "chicken bowl": ["tikka"],
  salad: ["salad", "kachumber"],
  rasmalai: ["rasmalai"],
  custard: ["fruit"],
  chikki: ["chikki"],
  jamun: ["jamun"],
  brownie: ["brownie"],
  jeera: ["jeera"],
  chole: ["chole"],
  dal: ["dal"],
  paratha: ["paratha"],
  rogan: ["rogan"],
  "butter chicken": ["butterchicken"],
  "paneer butter": ["paneer"],
  kadai: ["kadai"],
  thali: ["thali"],
  fish: ["fish", "fishcurry"],
  crab: ["crab"],
  prawn: ["prawn", "shrimp"],
};
export function imageFor(cuisine: string, dish = "", variant = 0) {
  const key = Object.keys(dishes)
    .filter((k) => dish.toLowerCase().includes(k))
    .sort((a, b) => b.length - a.length)[0];
  const choices = dishes[key] ?? gallery[cuisine] ?? [];
  return choices[variant % choices.length];
}
// Move the next distinct dish forward when variants would share a photo.
// Keep the relative order of variants, including their prices and availability.
export function menuRows<T extends { name: string }>(
  cuisine: string,
  menu: T[],
) {
  const rows = menu.map((dish, i) => ({
    dish,
    photo: imageFor(cuisine, dish.name, i),
  }));
  for (let i = 1; i < rows.length; i++) {
    const previous = rows[i - 1].photo;
    if (rows[i].photo !== previous) continue;
    const next = rows.findIndex((row, j) => j > i && row.photo !== previous);
    if (next !== -1) rows.splice(i, 0, ...rows.splice(next, 1));
    else rows[i].photo = "";
  }
  return rows;
}
export function Photo({
  name,
  priority = false,
}: {
  name: string;
  priority?: boolean;
}) {
  const [failed, fail] = useState("");
  return !name || failed === name ? (
    <span className="photo" aria-hidden="true" />
  ) : (
    <img
      className="photo"
      width="640"
      height="480"
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      alt=""
      src={"/food/" + name + ".webp"}
      onError={() => fail(name)}
    />
  );
}
