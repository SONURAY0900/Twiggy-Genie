import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Clock3,
  Search,
  Star,
  Flame,
  Plus,
} from "lucide-react";
import { diets } from "@/api/profile";
import { useProfile } from "@/hooks/useProfile";
import { api, problem } from "@/api/client";
import { useSession } from "@/stores/session";
import type { Cart, Dish, Restaurant } from "@/types/commerce";
import { Sheet } from "../ui/Sheet";
import "./explore.css";

const names = [
  "North Indian",
  "South Indian",
  "Biryani",
  "Chinese",
  "Street Food",
  "Healthy",
  "Desserts",
  "Seafood",
];
function Picture({ name }: { name: string }) {
  const i = names.indexOf(name);
  return (
    <span className="food">
      <span
        style={{
          backgroundPosition:
            ((i % 4) * 100) / 3 + "% " + (i > 3 ? 100 : 0) + "%",
        }}
      />
    </span>
  );
}
export function Cuisines({ choose }: { choose: (name: string) => void }) {
  const rail = useRef<HTMLDivElement>(null);
  function move(dir: number) {
    const el = rail.current!;
    const end = el.scrollWidth - el.clientWidth;
    el.scrollTo({
      left:
        dir > 0 && el.scrollLeft >= end - 4
          ? 0
          : dir < 0 && el.scrollLeft < 4
            ? end
            : el.scrollLeft + dir * el.clientWidth * 0.65,
      behavior: "smooth",
    });
  }
  return (
    <section className="cuisines">
      <div className="row between mb-5">
        <h2>Explore by cuisine</h2>
        <div className="row">
          <button
            className="icon"
            aria-label="Previous cuisines"
            onClick={() => move(-1)}
          >
            <ArrowLeft size={18} />
          </button>
          <button
            className="icon"
            aria-label="Next cuisines"
            onClick={() => move(1)}
          >
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
      <div ref={rail} className="rail">
        {names.map((name) => (
          <button key={name} onClick={() => choose(name)}>
            <Picture name={name} />
            <span>{name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
function Menu({
  restaurant,
  params,
  close,
}: {
  restaurant: Restaurant;
  params: string;
  close: () => void;
}) {
  const [dishes, set] = useState<Dish[]>();
  const [error, report] = useState(""),
    [adding, wait] = useState("");
  const { cart, busy } = useSession();
  useEffect(() => {
    api<{ dishes: Dish[] }>("/restaurants/" + restaurant.id + "/menu?" + params)
      .then((r) => set(r.dishes))
      .catch((e) => report(problem(e)));
  }, [restaurant.id, params]);
  async function add(d: Dish) {
    wait(d.id);
    report("");
    try {
      const next = await api<Cart>("/cart/items", "POST", { dish_id: d.id });
      useSession.setState({ cart: next, error: "" });
    } catch (e) {
      report(problem(e));
    } finally {
      wait("");
    }
  }
  return (
    <Sheet title={restaurant.name} wide close={close}>
      <p className="muted">
        {restaurant.cuisine} · ★ {restaurant.rating} · {restaurant.eta_minutes}{" "}
        min and up
      </p>
      {error && (
        <p role="alert" className="error sticky top-0">
          {error}
        </p>
      )}
      {!dishes && !error && <p>Loading menu…</p>}
      {dishes?.length === 0 && <p>No matching dishes.</p>}
      {dishes?.map((d) => {
        const quantity =
          cart?.items.find((i) => i.dish_id === d.id)?.quantity || 0;
        return (
          <div className="menuLine row between" key={d.id}>
            <div>
              <div className="foodtag">
                {d.veg_type} {d.jain_friendly && " · Jain"} · {d.eta_minutes}{" "}
                min · ★ {d.rating}
              </div>
              <h3>{d.name}</h3>
              <div className="row">
                <b>₹{d.price}</b>
                <small className="row">
                  <Flame size={14} /> {d.spice_level}/5
                </small>
              </div>
              {!!d.allergens.length && (
                <small>
                  Contains {d.allergens.join(", ").replaceAll("_", " ")}
                </small>
              )}
            </div>
            <button
              className="pill textlink"
              disabled={!!adding || busy}
              onClick={() => void add(d)}
            >
              <Plus size={15} />
              {adding === d.id
                ? "Adding"
                : quantity
                  ? quantity + " in cart"
                  : "Add"}
            </button>
          </div>
        );
      })}
      {!!cart?.items.length && (
        <button className="cta sticky bottom-0 w-full" onClick={close}>
          Done · ₹{cart.total} in cart
        </button>
      )}
    </Sheet>
  );
}
export function Explore({
  initial,
  preferences,
}: {
  initial: string;
  preferences: () => void;
}) {
  const { profile } = useProfile();
  const [q, search] = useState(""),
    [cuisine, select] = useState(initial),
    [fast, speed] = useState(false),
    [rated, rate] = useState(false),
    [cheap, limit] = useState(false);
  const [list, results] = useState<Restaurant[]>(),
    [error, report] = useState(""),
    [current, show] = useState<Restaurant>();
  const params = new URLSearchParams({
    q: q.trim(),
    cuisine,
    ...(fast ? { max_eta: "30" } : {}),
    ...(rated ? { min_rating: "4" } : {}),
    ...(cheap ? { max_price: String(profile.budget) } : {}),
  }).toString();
  useEffect(() => {
    let stale = false;
    results(undefined);
    report("");
    const timer = setTimeout(() => {
      api<Restaurant[]>("/restaurants?" + params)
        .then((data) => {
          if (!stale) results(data);
        })
        .catch((e) => {
          if (!stale) report(problem(e));
        });
    }, 220);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [params, profile]);
  return (
    <section className="explore stack">
      <h2>Explore {profile.city}</h2>
      <div className="row find">
        <Search size={19} />
        <input
          placeholder="Search for restaurants or dishes"
          aria-label="Search"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="wrap">
        <select
          aria-label="Cuisine"
          value={cuisine}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">All cuisines</option>
          {names.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <button
          className="pill"
          aria-pressed={fast}
          onClick={() => speed(!fast)}
        >
          Within 30 min
        </button>
        <button
          className="pill"
          aria-pressed={rated}
          onClick={() => rate(!rated)}
        >
          4+ stars
        </button>
        <button
          className="pill"
          aria-pressed={cheap}
          onClick={() => limit(!cheap)}
        >
          Up to ₹{profile.budget}
        </button>
        <button className="textlink ml-2" onClick={preferences}>
          {diets[profile.diet]} · Edit preferences
        </button>
      </div>
      {error ? (
        <p role="alert" className="error">
          {error}
        </p>
      ) : !list ? (
        <p>Finding restaurants…</p>
      ) : !list.length ? (
        <p>
          No matches for these filters and preferences. Try another cuisine or
          search.
        </p>
      ) : (
        <div className="restaurants">
          {list.map((r) => (
            <button key={r.id} onClick={() => show(r)}>
              <Picture name={r.cuisine} />
              <div className="row between mt-4">
                <h3>{r.name}</h3>
                <span className="score row">
                  <Star size={12} fill="currentColor" />
                  {r.rating}
                </span>
              </div>
              <div className="muted">
                {r.cuisine} · From ₹{r.min_price}
              </div>
              <div className="row muted">
                <Clock3 size={14} />
                {r.eta_minutes} min · {r.matches} options
              </div>
            </button>
          ))}
        </div>
      )}
      {current && (
        <Menu
          restaurant={current}
          close={() => show(undefined)}
          params={params}
        />
      )}
    </section>
  );
}
