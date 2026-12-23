import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowRight,
  Clock3,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { changeCart } from "@/api/cart";
import {
  refreshCart,
  updateCart,
  useCart,
  useCartBusy,
  cartMutation,
} from "@/hooks/useCart";
import { useSession } from "@/stores/session";

function Loading() {
  const [slow, set] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => set(true), 3000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div aria-live="polite">
      <div className="h-20 mb-3 bg-stone-400/15 rounded-xl motion-safe:animate-pulse" />
      {slow ? "The server is waking up…" : "Loading cart…"}
    </div>
  );
}
export function CartContents({
  proceed,
  browse,
  label,
}: {
  proceed: () => void;
  browse: () => void;
  label: string;
}) {
  const { data: cart, error, isFetching } = useCart();
  const change = useMutation({
    mutationKey: cartMutation,
    mutationFn: changeCart,
    onSuccess: updateCart,
    onError: () => refreshCart(),
  });
  const changing = useCartBusy();
  const chat = useSession((s) => s.busy);
  const busy = changing || chat || isFetching;
  if (error)
    return (
      <div role="alert">
        <p>{error.message}</p>
        <button className="pill mt-3" onClick={() => void refreshCart()}>
          Retry
        </button>
      </div>
    );
  if (!cart) return <Loading />;
  if (!cart.items.length)
    return (
      <div className="emptyBag">
        <ShoppingBag size={38} />
        <h3>Your cart is empty</h3>
        <p className="muted">Add a dish to start your order.</p>
        <button className="textlink" onClick={browse}>
          Explore restaurants
        </button>
      </div>
    );
  const capped = cart.max_total != null && cart.total > cart.max_total;
  return (
    <div className="stack">
      {change.error && (
        <div role="alert" className="error">
          {change.error.message}{" "}
          <button
            className="textlink"
            onClick={() => {
              change.reset();
              void refreshCart();
            }}
          >
            Refresh cart
          </button>
        </div>
      )}
      <ul className="cartLines">
        {cart.items.map((i) => (
          <li key={i.dish_id}>
            <strong>{i.name}</strong>
            <div className="row between">
              <div className="cartQty">
                <button
                  disabled={busy}
                  aria-label={
                    (i.quantity === 1
                      ? "Remove from cart "
                      : "Reduce cart quantity of ") + i.name
                  }
                  onClick={() =>
                    change.mutate({ dish: i.dish_id, quantity: i.quantity - 1 })
                  }
                >
                  {i.quantity === 1 ? (
                    <Trash2 size={15} />
                  ) : (
                    <Minus size={15} />
                  )}
                </button>
                <b>{i.quantity}</b>
                <button
                  disabled={busy || i.quantity >= 100}
                  aria-label={"Add another " + i.name}
                  onClick={() =>
                    change.mutate({ dish: i.dish_id, quantity: i.quantity + 1 })
                  }
                >
                  <Plus size={15} />
                </button>
              </div>
              <span>₹{i.price * i.quantity}</span>
            </div>
          </li>
        ))}
      </ul>
      <div className="row between">
        <h3>Total</h3>
        <h3>₹{cart.total}</h3>
      </div>
      <div className="row muted">
        <Clock3 size={16} />
        {cart.eta_minutes} min{" "}
        {cart.max_total ? " · Limit ₹" + cart.max_total : ""}
      </div>
      {capped ? (
        <p className="error">
          Reduce your cart to stay within your ₹{cart.max_total} limit.
        </p>
      ) : (
        cart.over_budget && (
          <p className="error">
            Above your default budget. Review the total before confirming.
          </p>
        )
      )}
      <button
        className="cta cartAction"
        disabled={busy || capped}
        onClick={proceed}
      >
        {label}
        <ArrowRight size={17} />
      </button>
    </div>
  );
}
export function CartDrawer({ open }: { open: () => void }) {
  const { data: cart, error } = useCart();
  const go = useNavigate();
  const checkout = useLocation().pathname === "/checkout";
  const count = cart?.items.reduce((sum, i) => sum + i.quantity, 0) ?? 0;
  return (
    <>
      <aside aria-label="Shopping cart" className="cartRail">
        <h2 className="row">
          <ShoppingBag size={22} />
          Your cart
        </h2>
        <CartContents
          browse={() => go("/")}
          proceed={checkout ? open : () => go("/checkout")}
          label={checkout ? "Open cart" : "Checkout"}
        />
      </aside>
      {(count > 0 || error) && (
        <button className="cartBar" onClick={open}>
          <ShoppingBag size={18} />
          {error
            ? "Retry cart"
            : count + " item" + (count === 1 ? "" : "s") + " · ₹" + cart?.total}
          <span className="spacer" />
          View cart
          <ArrowRight size={17} />
        </button>
      )}
    </>
  );
}
