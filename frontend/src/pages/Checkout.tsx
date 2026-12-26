import { Card } from "@/components/ui/Controls";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, ArrowLeft, ShieldCheck } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import {
  useCart,
  refreshCart,
  useCartBusy,
  cartMutation,
} from "@/hooks/useCart";
import { useProfile } from "@/hooks/useProfile";
import { useSession } from "@/stores/session";
import {
  matchesCart,
  placeOrder,
  previewOrder,
  remaining,
  type Confirmation,
} from "@/api/orders";
import { problem } from "@/api/client";
import { PreviewCard } from "@/components/food/PreviewCard";
import { ResultsState } from "@/components/food/ResultsState";
import type { Order } from "@/types/commerce";
import "./checkout.css";

type Review = { preview: Confirmation; profileKey: string; second: boolean };
export function Checkout({
  editAddress,
  editCart,
}: {
  editAddress: () => void;
  editCart: () => void;
}) {
  const { profile, refetch: reloadProfile } = useProfile();
  const profileKey = JSON.stringify(profile);
  const { data: cart, error, isFetching } = useCart();
  const busy = useCartBusy();
  const chatBusy = useSession((s) => s.busy);
  const [review, setReview] = useState<Review>();
  const [placed, setPlaced] = useState<Order>();
  const [warning, report] = useState("");
  const [now, tick] = useState(Date.now);
  const lock = useRef(false);
  const preview = review?.preview;
  const seconds = preview ? remaining(preview, now) : undefined;
  const changed =
    review &&
    cart &&
    (!matchesCart(review.preview, cart) || review.profileKey !== profileKey);
  const invalid = changed
    ? "Your cart or delivery details changed. Preview again."
    : seconds === 0
      ? "Your preview expired. Preview again."
      : "";
  useEffect(() => {
    window.scrollTo(0, 0);
    void refreshCart();
  }, []);
  useEffect(() => {
    if (!preview) return;
    const timer = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(timer);
  }, [preview]);
  const mutation = useMutation({
    mutationKey: cartMutation,
    retry: false,
    mutationFn: async () => {
      if (!review) {
        const next = await previewOrder();
        tick(Date.now());
        setReview({ preview: next, second: false, profileKey });
        if (!cart || !matchesCart(next, cart)) await refreshCart();
        return;
      }
      const result = await placeOrder(review.preview, review.second);
      if (!("order_id" in result)) {
        setReview({ ...review, second: true });
        return;
      }
      setReview(undefined);
      setPlaced(result);
      useSession.setState({ latest: result });
      window.scrollTo(0, 0);
      await refreshCart();
    },
    onError: async (err) => {
      setReview(undefined);
      report(problem(err));
      await Promise.all([refreshCart(), reloadProfile()]);
    },
    onSettled: () => {
      lock.current = false;
    },
  });
  useEffect(() => {
    if (invalid && !mutation.isPending) {
      setReview(undefined);
      report(invalid);
    }
  }, [invalid, mutation.isPending]);
  if (placed)
    return (
      <section className="checkoutPage receipt stack">
        <CheckCircle2 size={48} color="var(--green)" />
        <h1>Order placed</h1>
        <p>
          Order #{placed.order_id.slice(0, 8)} · ₹{placed.total} · Cash on
          delivery
        </p>
        <h3>Estimated delivery in {placed.eta_minutes} min</h3>
        <Link className="cta cartAction" to={"/orders/" + placed.order_id}>
          Track order
        </Link>
        <Link className="textlink" to="/orders">
          View orders
        </Link>
      </section>
    );
  if (error || !cart)
    return <ResultsState error={error} retry={() => void refreshCart()} />;
  if (!cart.items.length)
    return (
      <section className="checkoutPage receipt stack">
        <h2>Your cart is empty</h2>
        <Link to="/" className="textlink">
          Explore restaurants
        </Link>
      </section>
    );
  const bill = preview ?? cart;
  const capped = bill.max_total != null && bill.total > bill.max_total;
  const locked = busy || chatBusy || isFetching || mutation.isPending;
  function submit() {
    if (lock.current || locked || invalid || capped) return;
    lock.current = true;
    report("");
    mutation.mutate();
  }
  return (
    <section className="checkoutPage stack">
      <Link to="/" className="row textlink w-fit">
        <ArrowLeft size={17} />
        Continue browsing
      </Link>
      <h1>Checkout</h1>
      <div className="reviewGrid">
        <PreviewCard
          showPayment={false}
          cart={bill}
          address={preview?.address ?? profile.address}
          seconds={seconds}
          editAddress={editAddress}
          editCart={editCart}
          locked={locked}
        />
        <Card className="payment stack">
          <h2>Payment</h2>
          <div className="row between">
            <span>Cash on delivery</span>
            <strong>₹{bill.total}</strong>
          </div>
          {warning && (
            <p className="error" role="alert">
              {warning}
            </p>
          )}
          {capped ? (
            <p className="error">
              Reduce the total to your ₹{bill.max_total} spending limit.
            </p>
          ) : (
            bill.over_budget && (
              <p className="error">
                Above your ₹{profile.budget} budget. Placing this order approves
                the ₹{bill.total} total.
              </p>
            )
          )}
          {review?.second ? (
            <p className="error" role="alert">
              This order exceeds ₹2,000. Please confirm a second time to place
              it.
            </p>
          ) : (
            bill.total > 2000 && (
              <strong>Orders above ₹2,000 require two approvals.</strong>
            )
          )}
          <div className="row muted">
            <ShieldCheck size={19} />
            Simulated order · No real payment or delivery
          </div>
          <button
            className="cta cartAction"
            disabled={locked || !!invalid || capped}
            key={review?.second ? "second" : review ? "first" : "review"}
            onClick={(event) => {
              if (event.detail < 2) submit();
            }}
          >
            {mutation.isPending
              ? "Checking…"
              : !review
                ? "Review order"
                : (review.second ? "Confirm again" : "Place order") +
                  " · ₹" +
                  bill.total}
          </button>
          {review && (
            <button
              className="textlink"
              disabled={locked}
              onClick={() => setReview(undefined)}
            >
              Cancel preview
            </button>
          )}
        </Card>
      </div>
    </section>
  );
}
