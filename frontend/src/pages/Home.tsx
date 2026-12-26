import { Photo, imageFor } from "@/components/food/Photo";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  restaurants,
  browseParams,
  dishPage,
  pageSize,
} from "@/api/restaurants";
import { useProfile } from "@/hooks/useProfile";
import { cities, diets } from "@/api/profile";
import { RestaurantCard } from "@/components/food/RestaurantCard";
import { ResultsState } from "@/components/food/ResultsState";
import { Filters } from "@/components/food/Filters";
export function Home({ preferences }: { preferences: () => void }) {
  const { profile } = useProfile();
  const [params, reset] = useSearchParams();

  const dishes = params.get("view") === "dishes";
  const city = params.get("city") || "all";
  const page = Math.max(1, Math.floor(Number(params.get("page")) || 1));
  const query = browseParams(params) + "&city=" + encodeURIComponent(city);
  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (value) next.set(key, value);
    else next.delete(key);
    reset(next);
    if (key === "page")
      document.querySelector(".resultsTitle")?.scrollIntoView();
  }
  const foodQuery =
    query +
    "&sort=" +
    encodeURIComponent(params.get("sort") || "recommended") +
    "&offset=" +
    (page - 1) * pageSize;
  const food = useQuery({
    queryKey: ["dishPage", profile, foodQuery],
    enabled: dishes,
    queryFn: ({ signal }) => dishPage(foodQuery, signal),
  });

  const { data, error, refetch } = useQuery({
    queryKey: ["restaurants", profile, query],
    enabled: !dishes,
    queryFn: ({ signal }) => restaurants(query, signal),
  });
  const sort = params.get("sort");
  const list = data
    ?.slice()
    .sort(
      (a, b) =>
        Number(b.is_open) - Number(a.is_open) ||
        (!sort
          ? Number(b.city === profile.city) - Number(a.city === profile.city)
          : 0) ||
        (sort === "price"
          ? a.min_price - b.min_price
          : sort === "eta"
            ? (a.eta_minutes ?? Infinity) - (b.eta_minutes ?? Infinity)
            : sort === "rating"
              ? b.rating - a.rating
              : b.matches - a.matches),
    );

  const venueCount = dishes ? food.data?.restaurants : list?.length;
  const dishCount = dishes
    ? food.data?.total
    : list?.reduce((n, r) => n + r.matches, 0);
  const pages = Math.ceil((dishCount ?? 0) / pageSize);
  const issue = dishes ? food.error : error;
  const counts = new Map<string, number>();
  return (
    <section className="market">
      <div className="wrap between cityBrowse">
        <div>
          <h1>Explore menus</h1>
          <p className="muted">Delivery is limited to {profile.city}.</p>
        </div>
        <select
          className="pill"
          aria-label="Browse city"
          value={city}
          onChange={(e) =>
            update("city", e.target.value === "all" ? "" : e.target.value)
          }
        >
          <option value="all">All cities</option>
          {Object.keys(cities).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </div>
      <Filters budget={profile.budget} />
      <div className="wrap between resultsTitle">
        <div
          className="row browseViews"
          role="group"
          aria-label="Browse results"
        >
          <button aria-pressed={!dishes} onClick={() => update("view", "")}>
            Restaurants <span>{venueCount?.toLocaleString("en-IN")}</span>
          </button>
          <button
            aria-pressed={dishes}
            onClick={() => update("view", "dishes")}
          >
            Dishes <span>{dishCount?.toLocaleString("en-IN")}</span>
          </button>
        </div>
        <button className="textlink" onClick={preferences}>
          {diets[profile.diet]} · Edit preferences
        </button>
      </div>
      {issue || venueCount === undefined ? (
        <ResultsState
          error={issue}
          retry={() => void (dishes ? food.refetch() : refetch())}
        />
      ) : !venueCount ? (
        <div className="text-center py-8">
          <h3>No matches for these filters</h3>
          <p className="muted">Try another dish or change your filters.</p>
          {params.size > 0 && (
            <button className="cta mt-4" onClick={() => reset({})}>
              Reset search
            </button>
          )}
        </div>
      ) : dishes ? (
        <>
          <div className="listings">
            {food.data?.dishes.map((d, i) => {
              const next = new URLSearchParams(params);
              next.set("dish", d.id);
              return (
                <Link
                  className="listing"
                  key={d.id}
                  to={{
                    pathname: "/restaurants/" + d.restaurant_id,
                    search: next.toString(),
                  }}
                >
                  <div className="cover">
                    <Photo
                      name={imageFor(d.cuisine, d.name, i)}
                      priority={i < 4}
                    />
                    {d.disabled_reason === "Restaurant closed" && (
                      <span className="closed">Closed</span>
                    )}
                  </div>
                  <div className="row between">
                    <h3>{d.name}</h3>
                    <strong>₹{d.price}</strong>
                  </div>
                  <div className="muted">
                    {d.restaurant} · {d.city}
                  </div>
                  <div className="wrap">
                    <span className={"kind " + d.veg_type}>
                      {d.veg_type === "nonveg"
                        ? "Non-veg"
                        : d.veg_type === "veg"
                          ? "Veg"
                          : "Egg"}
                    </span>
                    <small>{d.disabled_reason ?? d.eta_minutes + " min"}</small>
                  </div>
                </Link>
              );
            })}
          </div>
          {page > pages && (
            <button className="textlink" onClick={() => update("page", "")}>
              Go to first page
            </button>
          )}
          {pages > 1 && page <= pages && (
            <nav aria-label="Dish pages" className="wrap dishPages">
              <button
                className="pill"
                disabled={page <= 1}
                onClick={() => update("page", String(page - 1))}
              >
                Previous
              </button>
              <select
                className="pill"
                aria-label="Dish page"
                value={page}
                onChange={(e) => update("page", e.target.value)}
              >
                {Array.from({ length: pages }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1} of {pages}
                  </option>
                ))}
              </select>
              <button
                className="pill"
                disabled={page >= pages}
                onClick={() => update("page", String(page + 1))}
              >
                Next
              </button>
            </nav>
          )}
        </>
      ) : (
        <div className="listings">
          {list?.map((item, index) => {
            const n = counts.get(item.cuisine) ?? 1;
            counts.set(item.cuisine, n + 1);
            return (
              <RestaurantCard
                key={item.id}
                photo={imageFor(item.cuisine, "", n)}
                priority={index < 4}
                item={item}
                search={params.toString()}
              />
            );
          })}
        </div>
      )}
      <footer className="credits">
        Illustrative photography ·{" "}
        <a href="https://github.com/SONURAY0900/Twiggy-Genie/blob/main/docs/IMAGE_CREDITS.md">
          Photo credits
        </a>
      </footer>
    </section>
  );
}
