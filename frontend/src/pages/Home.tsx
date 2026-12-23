import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { restaurants, browseParams, type Listing } from "@/api/restaurants";
import { useProfile } from "@/hooks/useProfile";
import { diets } from "@/api/profile";
import { RestaurantCard } from "@/components/food/RestaurantCard";
import { ResultsState } from "@/components/food/ResultsState";
import { Filters } from "@/components/food/Filters";
import { Menu } from "@/components/restaurant/Explore";
export function Home({ preferences }: { preferences: () => void }) {
  const { profile } = useProfile();
  const [current, show] = useState<Listing>();
  const [params, reset] = useSearchParams();
  const query = browseParams(params);
  const { data, error, refetch } = useQuery({
    queryKey: ["restaurants", profile, query],
    queryFn: ({ signal }) => restaurants(query, signal),
  });
  const sort = params.get("sort");
  const list = data
    ?.slice()
    .sort(
      (a, b) =>
        Number(b.is_open) - Number(a.is_open) ||
        (sort === "price"
          ? a.min_price - b.min_price
          : sort === "eta"
            ? a.eta_minutes - b.eta_minutes
            : sort === "rating"
              ? b.rating - a.rating
              : b.matches - a.matches),
    );
  return (
    <section className="market">
      <Filters budget={profile.budget} />
      <div className="wrap between mb-5">
        <h2>Restaurants in {profile.city}</h2>
        <button className="textlink" onClick={preferences}>
          {diets[profile.diet]} · Edit preferences
        </button>
      </div>
      {error || !list ? (
        <ResultsState error={error} retry={() => void refetch()} />
      ) : !list.length ? (
        <div className="text-center py-8">
          <h3>No matches for these preferences</h3>
          <p className="muted">Try another dish or change your filters.</p>
          {params.size > 0 && (
            <button className="cta mt-4" onClick={() => reset({})}>
              Reset search
            </button>
          )}
        </div>
      ) : (
        <div className="listings">
          {list.map((item) => (
            <RestaurantCard
              key={item.id}
              item={item}
              select={() => show(item)}
            />
          ))}
        </div>
      )}
      {current && (
        <Menu
          restaurant={current}
          params={query.replace("browse=true", "browse=false")}
          close={() => show(undefined)}
        />
      )}
    </section>
  );
}
