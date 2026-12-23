import { useState, useEffect } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, MapPin } from "lucide-react";
import { useOrderStream } from "@/hooks/useOrderStream";
import { cancelOrder, date, human, terminal } from "@/api/tracking";
import { OrderTimeline } from "@/components/order/OrderTimeline";
import { EtaCountdown } from "@/components/order/EtaCountdown";
import { DeliveryMap } from "@/components/map/DeliveryMap";
import { ResultsState } from "@/components/food/ResultsState";
import { useSession } from "@/stores/session";
import "./tracking.css";

export function Tracking() {
  const { id = "" } = useParams();
  const page = useLocation().state?.page;
  return (
    <section className="orderPage stack">
      <Link
        className="textlink row w-fit"
        to={page > 1 ? "/orders?page=" + page : "/orders"}
      >
        <ArrowLeft size={16} />
        All orders
      </Link>
      <Detail key={id} id={id} />
    </section>
  );
}
function Detail({ id }: { id: string }) {
  const {
    data: order,
    error,
    refetch,
    save,
    reconnecting,
    dataUpdatedAt,
  } = useOrderStream(id);
  const client = useQueryClient();
  const [ask, setAsk] = useState(false);
  const [time, setTime] = useState(Date.now);
  const live = order && !terminal(order.status);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => setTime(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [live]);
  const cancel = useMutation({
    mutationFn: () => cancelOrder(id),
    onSuccess: (next) => {
      save(next);
      if (useSession.getState().latest?.order_id === id)
        useSession.setState({ latest: next });
      void client.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: () => void refetch(),
    onSettled: () => setAsk(false),
  });
  if (error || !order)
    return <ResultsState error={error} retry={() => void refetch()} />;
  const now = order.server_time
    ? Date.parse(order.server_time) + Math.max(0, time - dataUpdatedAt)
    : time;
  const cancellable = ["PLACED", "ACCEPTED"].includes(order.status);
  return (
    <>
      <div className="wrap between">
        <div>
          <h1>{order.restaurant_name || "Order details"}</h1>
          <p className="muted">
            #{id.slice(0, 8)} · {date(order.placed_at)}
          </p>
        </div>
        {live && <EtaCountdown order={order} now={now} />}
      </div>
      <div className="trackGrid">
        <div className="receipt stack">
          <h2 role="status">{human(order.status)}</h2>
          {reconnecting && (
            <p className="muted">Reconnecting to live updates…</p>
          )}
          <OrderTimeline order={order} />
          {cancel.error && (
            <p role="alert" className="error">
              {cancel.error.message}
            </p>
          )}
          {cancellable &&
            (ask ? (
              <>
                <strong>Cancel this order?</strong>
                <div className="wrap">
                  <button
                    className="cta"
                    disabled={cancel.isPending}
                    onClick={() => cancel.mutate()}
                  >
                    Yes, cancel
                  </button>
                  <button
                    className="textlink"
                    disabled={cancel.isPending}
                    onClick={() => setAsk(false)}
                  >
                    Keep order
                  </button>
                </div>
              </>
            ) : (
              <button className="textlink" onClick={() => setAsk(true)}>
                Cancel order
              </button>
            ))}
        </div>
        <div className="receipt stack">
          {order.status !== "CANCELLED" && (
            <DeliveryMap order={order} now={now} />
          )}
          <div className="row">
            <MapPin size={18} />
            <strong>{order.address}</strong>
          </div>
          {order.items?.map((i) => (
            <div className="row between" key={i.dish_id}>
              <span>
                {i.quantity} × {i.name}
              </span>
              <b>₹{(i.quantity * i.unit_price_paise) / 100}</b>
            </div>
          ))}
          <div className="row between billHeading">
            <span>Cash on delivery</span>
            <h3>₹{order.total}</h3>
          </div>
        </div>
      </div>
    </>
  );
}
