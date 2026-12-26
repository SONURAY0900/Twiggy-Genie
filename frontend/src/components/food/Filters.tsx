import { Chip } from "../ui/Controls";
import { X } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Photo, cuisines, imageFor } from "./Photo";
export function Filters({ budget }: { budget: number }) {
  const [params, setParams] = useSearchParams();
  function choose(key: string, value: string) {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (value && params.get(key) !== value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }
  return (
    <>
      <h2>Browse by cuisine</h2>
      <div className="chips" role="group" aria-label="Cuisine">
        {["", ...cuisines].map((c) => (
          <button
            key={c}
            className="cuisine"
            aria-pressed={(params.get("cuisine") ?? "") === c}
            onClick={() => choose("cuisine", c)}
          >
            <Photo name={c ? imageFor(c) : "thali"} priority />
            {c || "All cuisines"}
          </button>
        ))}
      </div>
      <div className="row refinements">
        {[
          ["veg", "true", "Veg only"],
          ["max_eta", "30", "Within 30 min"],
          ["min_rating", "4", "4+ stars"],
          ["max_price", String(budget), "Up to ₹" + budget],
        ].map(([key, value, label]) => (
          <Chip
            key={key}
            aria-pressed={params.get(key) === value}
            onClick={() => choose(key, value)}
          >
            {label}
          </Chip>
        ))}
        {[...params.keys()].some((key) => key !== "view" && key !== "page") && (
          <button
            className="row textlink"
            onClick={() => {
              setParams(
                params.get("view") === "dishes" ? { view: "dishes" } : {},
              );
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
