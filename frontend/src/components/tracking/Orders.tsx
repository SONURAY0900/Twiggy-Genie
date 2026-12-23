import { useState, useEffect } from "react";
import { ChevronRight, ReceiptText, Truck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useSession } from "@/stores/session";
import { useOrderStream } from "@/hooks/useOrderStream";
import { human, date } from "@/api/tracking";
import { api, problem } from "@/api/client";
import type { Order } from "@/types/commerce";
import { motion } from "framer-motion";
export function ChatStatus({ order }: { order: Order }) {
  const { data, reconnecting } = useOrderStream(order.order_id);
  return (
    <Link className="row textlink mt-3" to={"/orders/" + order.order_id}>
      <Truck size={18} />
      {human(data?.status ?? order.status)} ·{" "}
      {reconnecting ? "Reconnecting…" : "Track order"}
    </Link>
  );
}
export function Orders() {
  const [list, set] = useState<Order[]>(),
    [error, report] = useState("");
  const [offset, change] = useState(0);
  const latest = useSession((s) => s.latest);
  useEffect(() => {
    let active = true;
    function load() {
      api<Order[]>("/orders?limit=20&offset=" + offset)
        .then((v) => {
          if (active) {
            set(v);
            report("");
          }
        })
        .catch((e) => {
          if (active) report(problem(e));
        });
    }
    load();
    const timer = setInterval(load, 20000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [offset, latest]);
  const go = useNavigate();
  return (
    <section className="explore stack max-w-3xl mx-auto">
      <h2>Your orders</h2>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!list && !error && <p>Loading orders…</p>}
      {list?.length === 0 && (
        <p className="muted">
          No orders here yet. Your next meal will appear here after checkout.
        </p>
      )}
      {list?.map((o) => (
        <motion.button
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="row text-left bg-white rounded-2xl p-4 border border-stone-200"
          key={o.order_id}
          onClick={() => go("/orders/" + o.order_id)}
        >
          <ReceiptText size={22} color="#dc4b1a" />
          <div>
            <strong>{human(o.status)}</strong>
            <div className="muted">
              #{o.order_id.slice(0, 8)} · {date(o.placed_at)}
            </div>
          </div>
          <div className="spacer" />
          <b>₹{o.total}</b>
          <ChevronRight size={17} />
        </motion.button>
      ))}
      <div className="row">
        {offset > 0 && (
          <button className="pill" onClick={() => change(offset - 20)}>
            Newer orders
          </button>
        )}
        {list?.length === 20 && (
          <button className="pill" onClick={() => change(offset + 20)}>
            Older orders
          </button>
        )}
      </div>
    </section>
  );
}
