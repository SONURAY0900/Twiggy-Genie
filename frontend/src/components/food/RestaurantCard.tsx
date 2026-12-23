import { Link } from "react-router-dom";
import {
  Star,
  Clock3,
  Soup,
  CookingPot,
  Salad,
  Fish,
  Utensils as Rice,
  IceCreamBowl,
  Sandwich,
  Drumstick,
} from "lucide-react";
import type { Listing } from "@/api/restaurants";
const styles = {
  "South Indian": [Soup, "#ffdf88", "#ffa95f", "#863615"],
  "North Indian": [CookingPot, "#ffba95", "#fa8769", "#75251e"],
  Biryani: [Drumstick, "#ffda83", "#f69951", "#853717"],
  Chinese: [Rice, "#ffc7ae", "#fc8e81", "#862a29"],
  "Street Food": [Sandwich, "#ffd38e", "#fab582", "#854120"],
  Healthy: [Salad, "#dfedab", "#91cc91", "#225737"],
  Desserts: [IceCreamBowl, "#f9cedc", "#df9fca", "#80335e"],
  Seafood: [Fish, "#b7eae9", "#83c8df", "#164e68"],
} as const;
export const cuisines = Object.keys(styles);
export function CuisineArt({ name }: { name: string }) {
  const [Icon, a, b, color] =
    styles[name as keyof typeof styles] ?? styles["South Indian"];
  return (
    <span
      aria-hidden="true"
      className="cuisineArt"
      style={{
        background: "linear-gradient(125deg," + a + "," + b + ")",
        color,
      }}
    >
      <Icon strokeWidth={1.6} />
    </span>
  );
}
export function RestaurantCard({
  item,
  search,
}: {
  item: Listing;
  search: string;
}) {
  return (
    <Link
      className="listing"
      to={{ pathname: "/restaurants/" + item.id, search }}
    >
      <CuisineArt name={item.cuisine} />
      <span className="availability">
        {!item.is_open ? (
          "Closed"
        ) : (
          <>
            <Clock3 size={14} />
            {item.eta_minutes} min
          </>
        )}
      </span>
      <span className="block p-4">
        <span className="row between">
          <strong>{item.name}</strong>
          <span className="stars">
            <Star size={13} fill="currentColor" />
            {item.rating.toFixed(1)}
          </span>
        </span>
        <span className="muted block mt-1">
          {item.cuisine} · {"₹".repeat(item.price_band)} · From ₹
          {item.min_price}
        </span>
        {!item.is_open && <small>{item.eta_minutes} min when open</small>}
      </span>
    </Link>
  );
}
