import { Stepper, Chip } from "../ui/Controls";
import type { MenuDish } from "@/api/restaurants";
import { Photo } from "./Photo";
export function DishCard({
  dish,
  quantity,
  busy,
  change,
  photo,
}: {
  dish: MenuDish;
  quantity: number;
  busy: boolean;
  change: (quantity: number) => void;
  photo: string;
}) {
  const reason = dish.disabled_reason;
  return (
    <article className="dishCard" aria-label={dish.name}>
      <div className="dishInfo">
        <div className="wrap">
          <span className={"kind " + dish.veg_type}>
            {dish.veg_type === "nonveg"
              ? "Non-veg"
              : dish.veg_type === "egg"
                ? "Egg"
                : "Veg"}
            {dish.jain_friendly && " · Jain"}
          </span>
          <small>
            ★ {dish.rating}
            {dish.eta_minutes != null && " · " + dish.eta_minutes + " min"}
          </small>
        </div>
        <h3>{dish.name}</h3>
        <strong>₹{dish.price}</strong>
        <div className="muted">Spice {dish.spice_level}/5</div>
        <small>
          {dish.allergens.length
            ? "Contains " + dish.allergens.join(", ").replaceAll("_", " ")
            : "No allergens listed"}
        </small>
        {reason && (
          <p className="restriction" id={"reason-" + dish.id}>
            {reason}
          </p>
        )}
      </div>
      <div className="dishControl">
        <Photo name={photo} />
        {quantity ? (
          <Stepper
            name={dish.name}
            quantity={quantity}
            busy={busy}
            blocked={!!reason}
            change={change}
          />
        ) : (
          <Chip
            className="addDish"
            aria-label={"Add " + dish.name}
            aria-describedby={reason ? "reason-" + dish.id : undefined}
            disabled={busy || !!reason}
            onClick={() => change(1)}
          >
            {reason ? "Unavailable" : "ADD"}
          </Chip>
        )}
      </div>
    </article>
  );
}
