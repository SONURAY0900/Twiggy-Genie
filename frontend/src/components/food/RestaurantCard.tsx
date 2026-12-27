import { Link } from "react-router-dom";
import { Star } from "lucide-react";
import type { Listing } from "@/api/restaurants";
import { Photo } from "./Photo";
export function RestaurantCard({
  item,
  search,
  photo,
  priority,
}: {
  item: Listing;
  search: string;
  photo: string;
  priority: boolean;
}) {
  return (
    <Link
      className="listing"
      to={{ pathname: "/restaurants/" + item.id, search }}
    >
      <div className="cover">
        <Photo large name={photo} priority={priority} />
        {!item.is_open && <span className="closed">Closed</span>}
      </div>
      <div className="row between">
        <h3>{item.name}</h3>
        <span className="stars">
          <Star size={12} fill="currentColor" />
          {item.rating.toFixed(1)}
        </span>
      </div>
      <div className="row between details">
        <span>
          {item.city} · {item.cuisine}
        </span>
        <strong>
          {item.eta_minutes === null
            ? "Browse only"
            : item.eta_minutes + " min" + (!item.is_open ? " when open" : "")}
        </strong>
      </div>
      <div className="muted">
        From ₹{item.min_price} · {item.matches}{" "}
        {item.matches === 1 ? "dish" : "dishes"}
      </div>
    </Link>
  );
}
