import { refreshCart } from "@/hooks/useCart";
import { CartContents } from "../food/CartDrawer";
import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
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
        {warning && (
          <p className="error" role="alert">
            {warning}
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
        ) : !preview ? (
          <CartContents
            label="Review order"
            browse={browse}
            proceed={checkout}
          />
        ) : (
          <>
            <Summary data={preview} />
            {second && (
              <p role="alert" className="error">
                This order exceeds ₹2,000. Please confirm a second time to place
                it.
              </p>
            )}
            <button
              className="cta"
              disabled={working || busy}
              onClick={checkout}
            >
              {(second ? "Confirm again" : "Place order") +
                " · ₹" +
                preview.total}
            </button>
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
          </>
        )}
      </div>
    </Sheet>
  );
}
