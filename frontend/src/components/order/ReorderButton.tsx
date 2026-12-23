import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import {
  cartMutation,
  useCart,
  useCartBusy,
  updateCart,
  refreshCart,
} from "@/hooks/useCart";
import { useSession } from "@/stores/session";
import { reorder, type Summary } from "@/api/tracking";

export function ReorderButton({ order }: { order: Summary }) {
  const { data: cart, error, isFetching } = useCart();
  const busy = useCartBusy();
  const chat = useSession((s) => s.busy);
  const go = useNavigate();
  const [replace, setReplace] = useState<number>();
  const mutation = useMutation({
    mutationKey: cartMutation,
    mutationFn: (version: number) =>
      reorder(order.order_id, version, replace !== undefined),
    onSuccess: updateCart,
    onError: () => refreshCart(),
    onSettled: () => setReplace(undefined),
  });
  const locked = busy || chat || isFetching || !cart || !!error;
  function start(version: number) {
    if (locked) return;
    mutation.mutate(version, { onSuccess: () => go("/checkout") });
  }
  return (
    <>
      <button
        className="pill reorder"
        disabled={locked}
        onClick={() => {
          if (!cart) return;
          if (cart.items.length) setReplace(cart.version);
          else start(cart.version);
        }}
      >
        <RotateCcw size={16} />
        {mutation.isPending ? "Checking…" : "Reorder"}
      </button>
      {mutation.error && (
        <p role="alert" className="error w-full">
          {mutation.error.message}
        </p>
      )}
      {replace !== undefined && (
        <Sheet
          title="Replace your cart?"
          close={() => setReplace(undefined)}
          dismissible={!mutation.isPending}
        >
          <div className="stack">
            <p>
              Replace your current cart with order #{order.order_id.slice(0, 8)}{" "}
              from {order.restaurant_name}?
            </p>
            <p className="muted">
              Current cart · ₹{cart?.total} ·{" "}
              {cart?.items.map((i) => i.quantity + " × " + i.name).join(", ")}
            </p>
            <p>
              We’ll check current prices and your preferences. Review the new
              total before placing the order.
            </p>
            <button
              className="pill"
              disabled={mutation.isPending}
              onClick={() => setReplace(undefined)}
            >
              Keep my cart
            </button>
            <button
              className="cta"
              disabled={locked}
              onClick={() => start(replace)}
            >
              Replace and review
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}
