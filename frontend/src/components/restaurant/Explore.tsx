import { useEffect, useState } from "react";
import { Flame, Plus } from "lucide-react";
import { api, problem } from "@/api/client";
import { useSession } from "@/stores/session";
import type { Cart, Dish, Restaurant } from "@/types/commerce";
import { Sheet } from "../ui/Sheet";
import "./explore.css";

export function Menu({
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
