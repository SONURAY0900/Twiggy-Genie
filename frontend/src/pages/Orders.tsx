import { ReorderButton } from "@/components/order/ReorderButton";
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronRight, ReceiptText } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/store/auth";
import { date, human, terminal, historyPage, pageSize } from "@/api/tracking";
import { ResultsState } from "@/components/food/ResultsState";
import "./tracking.css";
export function Orders() {
  const [params, setParams] = useSearchParams();
  const page = Number(params.get("page") || 1);
  const current =
    Number.isSafeInteger(page) && page > 0 && page <= 100000 ? page : 1;
  const user = useAuth((s) => s.id);
  const { data, error, refetch } = useQuery({
    queryKey: ["orders", user, current],
    queryFn: ({ signal }) => historyPage(current, signal),
    staleTime: 0,
    refetchInterval: 20000,
  });
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [current]);
  const entries = data?.slice(0, pageSize) ?? [];
  const groups = [
    {
      label: "Active orders",
      rows: entries.filter((o) => !terminal(o.status)),
    },
    { label: "Past orders", rows: entries.filter((o) => terminal(o.status)) },
  ];
  return (
    <section className="orderPage stack">
      <div className="row between">
        <h1>Your orders</h1>
        <button className="textlink" onClick={() => void refetch()}>
          Refresh
        </button>
      </div>
      {error || !data ? (
        <ResultsState error={error} retry={() => void refetch()} />
      ) : (
        <>
          {!data.length && (
            <div className="receipt emptyBag">
              <ReceiptText size={32} />
              <h2>{current === 1 ? "No orders yet" : "No more orders"}</h2>
              <p className="muted">
                Your orders and receipts will appear here.
              </p>
              <Link className="textlink" to="/">
                Explore restaurants
              </Link>
            </div>
          )}
          {groups
            .filter((g) => g.rows.length)
            .map((group) => (
              <section key={group.label} className="stack">
                <h2>{group.label}</h2>
                <div className="historyGrid">
                  {group.rows.map((order) => (
                    <article
                      className="receipt historyEntry"
                      key={order.order_id}
                    >
                      <div className="wrap between">
                        <span
                          className={
                            "historyStatus " +
                            (terminal(order.status) ? "" : "inTransit")
                          }
                        >
                          {human(order.status)}
                        </span>
                        <small>{date(order.placed_at)}</small>
                      </div>
                      <div className="row between">
                        <h3>
                          {order.restaurant_name ||
                            "Order #" + order.order_id.slice(0, 8)}
                        </h3>
                        <h3>₹{order.total}</h3>
                      </div>
                      <p className="muted">
                        #{order.order_id.slice(0, 8)} · {order.item_count}{" "}
                        {order.item_count === 1 ? "item" : "items"}
                      </p>
                      <div className="wrap between billHeading">
                        <Link
                          className="textlink row"
                          to={"/orders/" + order.order_id}
                          state={{ page: current }}
                        >
                          {terminal(order.status)
                            ? "View receipt"
                            : "Track order"}
                          <ChevronRight size={16} />
                        </Link>
                        <ReorderButton order={order} />{" "}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          <div className="wrap between">
            {current > 1 && (
              <button
                className="textlink"
                onClick={() => setParams({ page: String(current - 1) })}
              >
                Newer orders
              </button>
            )}
            {data.length > pageSize && (
              <button
                className="textlink ml-auto"
                onClick={() => setParams({ page: String(current + 1) })}
              >
                Older orders
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
