import { Flame, Plus, Minus } from "lucide-react";
import type { MenuDish } from "@/api/restaurants";
export function DishCard({
  dish,
  quantity,
  busy,
  change,
}: {
  dish: MenuDish;
  quantity: number;
  busy: boolean;
  change: (quantity: number) => void;
}) {
  const reason = dish.disabled_reason;
  return (
    <article className="dishCard" aria-label={dish.name}>
      <div className="row between">
        <span className={"kind " + dish.veg_type}>
          {dish.veg_type === "nonveg"
            ? "Non-veg"
            : dish.veg_type === "egg"
              ? "Egg"
              : "Veg"}
          {dish.jain_friendly && " · Jain"}
        </span>
        <small>
          ★ {dish.rating} · {dish.eta_minutes} min
        </small>
      </div>
      <h3>{dish.name}</h3>
      <div className="row muted">
        <Flame size={16} />
        Spice {dish.spice_level}/5
      </div>
      <small>
        {dish.allergens.length
          ? "Contains " + dish.allergens.join(", ").replaceAll("_", " ")
          : "No allergens listed"}
      </small>
      <div className="mt-auto">
        {reason && (
          <p className="restriction" id={"reason-" + dish.id}>
            {reason}
          </p>
        )}
        <div className="row between mt-2">
          <strong>₹{dish.price}</strong>
          {quantity ? (
            <div className="stepper">
              <button
                aria-label={"Decrease " + dish.name}
                disabled={busy}
                onClick={() => change(quantity - 1)}
              >
                <Minus size={16} />
              </button>
              <span>{quantity}</span>
              <button
                aria-label={"Increase " + dish.name}
                disabled={busy || !!reason || quantity >= 100}
                onClick={() => change(quantity + 1)}
              >
                <Plus size={16} />
              </button>
            </div>
          ) : (
            <button
              className="pill addDish"
              aria-label={"Add " + dish.name}
              aria-describedby={reason ? "reason-" + dish.id : undefined}
              disabled={busy || !!reason}
              onClick={() => change(1)}
            >
              {reason ? (
                "Unavailable"
              ) : (
                <>
                  <Plus size={15} />
                  Add
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
