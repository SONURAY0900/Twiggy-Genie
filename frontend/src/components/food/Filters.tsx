import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { cuisines } from "./RestaurantCard";
import { Bowl } from "../layout/Bowl";
export function Filters({ budget }: { budget: number }) {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const [term, setTerm] = useState(q);
  useEffect(() => setTerm(q), [q]);
  useEffect(() => {
    if (term === q) return;
    const timer = setTimeout(
      () =>
        setParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            if (term) next.set("q", term);
            else next.delete("q");
            return next;
          },
          { replace: true },
        ),
      280,
    );
    return () => clearTimeout(timer);
  }, [term, q, setParams]);
  function choose(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value && params.get(key) !== value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }
  return (
    <>
      <div className="craving">
        <Bowl />
        <h1>
          What are you <em>craving?</em>
        </h1>
        <label className="row marketSearch">
          <Search size={21} />
          <input
            type="search"
            aria-label="Search"
            placeholder="Search restaurants or dishes"
            maxLength={100}
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
        </label>
      </div>
      <div className="chips" role="group" aria-label="Cuisine">
        {["", ...cuisines].map((c) => (
          <button
            key={c}
            className="pill"
            aria-pressed={(params.get("cuisine") ?? "") === c}
            onClick={() => choose("cuisine", c)}
          >
            {c || "All cuisines"}
          </button>
        ))}
      </div>
      <div className="wrap refinements">
        {[
          ["veg", "true", "Veg only"],
          ["max_eta", "30", "Within 30 min"],
          ["min_rating", "4", "4+ stars"],
          ["max_price", String(budget), "Up to ₹" + budget],
        ].map(([key, value, label]) => (
          <button
            className="pill"
            key={key}
            aria-pressed={params.get(key) === value}
            onClick={() => choose(key, value)}
          >
            {label}
          </button>
        ))}
        {params.size > 0 && (
          <button
            className="row textlink"
            onClick={() => {
              setTerm("");
              setParams({});
            }}
          >
            <X size={15} />
            Clear all
          </button>
        )}
        <select
          className="pill"
          aria-label="Sort restaurants"
          value={params.get("sort") ?? ""}
          onChange={(e) => choose("sort", e.target.value)}
        >
          <option value="">Recommended</option>
          <option value="eta">Fastest delivery</option>
          <option value="price">Lowest price</option>
          <option value="rating">Highest rating</option>
        </select>
      </div>
    </>
  );
}
