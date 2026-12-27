import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, Star } from "lucide-react";
import { restaurants } from "@/api/restaurants";
import { useProfile } from "@/hooks/useProfile";
import { Photo, restaurantPhoto } from "../food/Photo";
import { Skeleton } from "../ui/Controls";

export function Nearby() {
  const { profile } = useProfile();
  const query = "max_price=" + profile.budget;
  const { data, error, refetch } = useQuery({
    queryKey: ["restaurants", profile, query],
    queryFn: ({ signal }) => restaurants(query, signal),
  });
  const open = data?.filter((r) => r.is_open) ?? [];
  const featured = open.filter(
    (r, i) => open.findIndex((other) => other.cuisine === r.cuisine) === i,
  );
  const picks = [
    ...featured,
    ...open.filter((r) => !featured.includes(r)),
  ].slice(0, 4);
  return (
    <aside className="nearby" aria-label="Nearby restaurants">
      <h2>Explore {profile.city}</h2>
      <p>Open menus with items up to ₹{profile.budget}</p>
      <div className="nearbyList">
        {error ? (
          <button className="textlink" onClick={() => void refetch()}>
            Reload restaurants
          </button>
        ) : !data ? (
          <Skeleton className="h-24" />
        ) : !picks.length ? (
          <p>No open menus match your profile.</p>
        ) : (
          picks.map((r) => (
            <Link key={r.id} to={"/restaurants/" + r.id + "?" + query}>
              <Photo priority name={restaurantPhoto(r.id, r.cuisine)} />
              <div>
                <strong>{r.name}</strong>
                <small>
                  {r.cuisine} · {r.eta_minutes} min
                </small>
                <div className="row">
                  <span className="row">
                    <Star size={12} fill="currentColor" />
                    {r.rating.toFixed(1)}
                  </span>{" "}
                  From ₹{r.min_price}
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
      <Link className="row textlink" to="/">
        Browse all restaurants <ArrowRight size={16} />
      </Link>
    </aside>
  );
}
