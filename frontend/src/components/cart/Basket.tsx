import { useCart, refreshCart, updateCart } from "@/hooks/useCart";
import { setQuantity } from "@/api/cart";
import { useEffect, useState } from "react";
import { Minus, Plus, ShoppingBag, Trash2, CheckCircle2 } from "lucide-react";
import { Sheet } from "../ui/Sheet";
import { Summary } from "../chat/Chat";
import { useSession } from "@/stores/session";
import { api, problem } from "@/api/client";
import type { Order, Preview } from "@/types/commerce";

export function Basket({
  close,
  browse,
}: {
  close: () => void;
  browse: () => void;
}) {
  const { busy } = useSession();
  const { data: cart, error: failure } = useCart();
  const error = failure?.message;
  const [working, wait] = useState(false),
    [warning, report] = useState("");
  const [preview, review] = useState<Preview>(),
    [placed, placedOrder] = useState<Order>();
  const [second, again] = useState(false);
  useEffect(() => {
    if (!busy) void refreshCart();
  }, [busy]);
  useEffect(() => {
    if (!preview) return;
    const id = setTimeout(
      () => {
        review(undefined);
        again(false);
        report("Your preview expired. Review your cart again.");
      },
      Math.max(0, Date.parse(preview.expires_at) - Date.now()),
    );
    return () => clearTimeout(id);
  }, [preview]);
  async function run(fn: () => Promise<void>) {
    wait(true);
    report("");
    try {
      await fn();
    } catch (e) {
      report(problem(e));
      review(undefined);
      again(false);
      await refreshCart();
    } finally {
      wait(false);
    }
  }
  function edit(id: string, n: number) {
    void run(async () => {
      updateCart(await setQuantity(id, n));
    });
  }
  function checkout() {
    void run(async () => {
      if (!preview) {
        review(await api<Preview>("/orders/preview", "POST"));
        return;
      }
      const result = await api<Order>("/orders", "POST", {
        confirmation_id: preview.confirmation_id,
        confirmed: true,
        accept_over_budget: preview.over_budget,
        second_approval: second,
      });
      if (result.status === "SECOND_APPROVAL_REQUIRED") {
        again(true);
        return;
      }
      placedOrder(result);
      review(undefined);
      useSession.setState({ latest: result });
      await refreshCart();
    });
  }
  return (
    <Sheet
      title={
        placed ? "Order placed" : preview ? "Review & confirm" : "Your cart"
      }
      close={() => !working && close()}
    >
      <div className="stack">
        {(warning || error) && (
          <p className="error" role="alert">
            {warning || error}
          </p>
        )}
        {placed ? (
          <>
            <CheckCircle2 color="#307f48" size={44} />
            <h3>Estimated delivery in {placed.eta_minutes} min</h3>
            <p>
              Order #{placed.order_id.slice(0, 8)} · ₹{placed.total}
            </p>
            <button className="cta" onClick={close}>
              Done
            </button>
          </>
        ) : !cart ? (
          <p>{error ? "Try again shortly." : "Loading your cart…"}</p>
        ) : !cart.items.length ? (
          <>
            <ShoppingBag size={42} color="#e74a17" />
            <h3>Your cart is empty</h3>
            <button className="cta" onClick={browse}>
              Explore restaurants
            </button>
          </>
        ) : (
          <>
            {preview ? (
              <>
                <Summary data={preview} />
                {second && (
                  <p className="error" role="alert">
                    This order exceeds ₹2,000. Please confirm a second time to
                    place it.
                  </p>
                )}
              </>
            ) : (
              <>
                {cart.items.map((i) => (
                  <div className="row between" key={i.dish_id}>
                    <div>
                      <strong>{i.name}</strong>
                      <div className="muted">₹{i.price} each</div>
                    </div>
                    <div className="row">
                      <button
                        className="icon"
                        disabled={working || busy}
                        aria-label={"Decrease " + i.name}
                        onClick={() => edit(i.dish_id, i.quantity - 1)}
                      >
                        {i.quantity === 1 ? (
                          <Trash2 size={16} />
                        ) : (
                          <Minus size={16} />
                        )}
                      </button>
                      {i.quantity}
                      <button
                        disabled={working || busy || i.quantity >= 100}
                        className="icon"
                        aria-label={"Increase " + i.name}
                        onClick={() => edit(i.dish_id, i.quantity + 1)}
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                  </div>
                ))}
                <div className="row between border-t border-stone-200 pt-4">
                  <h3>Total</h3>
                  <h3>₹{cart.total}</h3>
                </div>
                <p className="muted">
                  Estimated delivery in {cart.eta_minutes} min
                  {cart.max_total ? " · Limit ₹" + cart.max_total : ""}
                </p>
                {cart.over_budget && (
                  <p className="error">
                    Above your default budget. Confirm only if you accept this
                    total.
                  </p>
                )}
              </>
            )}
            <button
              className="cta"
              disabled={working || busy}
              onClick={checkout}
            >
              {working
                ? "Checking…"
                : !preview
                  ? "Review order"
                  : (second ? "Confirm again" : "Place order") +
                    " · ₹" +
                    preview.total}
            </button>
            {preview && (
              <button
                disabled={working}
                className="textlink"
                onClick={() => {
                  review(undefined);
                  again(false);
                }}
              >
                Edit cart
              </button>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}
