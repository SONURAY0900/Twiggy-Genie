import type { ComponentProps } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";

export function Button({
  className = "",
  type = "button",
  ...props
}: ComponentProps<"button">) {
  return <button type={type} className={"cta " + className} {...props} />;
}
export function Chip({ className = "", ...props }: ComponentProps<"button">) {
  return <button type="button" className={"pill " + className} {...props} />;
}
export function Card({ className = "", ...props }: ComponentProps<"section">) {
  return <section className={"surface " + className} {...props} />;
}
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={"skeleton motion-safe:animate-pulse " + className}
    />
  );
}
export function Stepper({
  name,
  quantity,
  busy,
  blocked,
  cart = false,
  change,
}: {
  name: string;
  quantity: number;
  busy: boolean;
  blocked?: boolean;
  cart?: boolean;
  change: (next: number) => void;
}) {
  const remove = quantity === 1;
  return (
    <div className={cart ? "cartQty" : "stepper"}>
      <button
        disabled={busy}
        aria-label={
          (cart
            ? remove
              ? "Remove from cart "
              : "Reduce cart quantity of "
            : "Decrease ") + name
        }
        onClick={() => change(quantity - 1)}
      >
        {cart && remove ? <Trash2 size={16} /> : <Minus size={16} />}
      </button>
      <b aria-live="polite">{quantity}</b>
      <button
        aria-label={(cart ? "Add another " : "Increase ") + name}
        disabled={busy || blocked || quantity >= 100}
        onClick={() => change(quantity + 1)}
      >
        <Plus size={16} />
      </button>
    </div>
  );
}
