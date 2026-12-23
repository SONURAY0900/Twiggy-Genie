import { useState, useEffect } from "react";
import { Check, Circle, ChevronRight, ReceiptText, Truck } from "lucide-react";
import { Sheet } from "../ui/Sheet";
import { api, check, problem, request } from "@/api/client";
import { readEvents } from "@/api/sse";
import { useSession } from "@/stores/session";
import type { Order } from "@/types/commerce";
import { motion } from "framer-motion";

const phases = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];
const terminal = (status: string) =>
  ["CANCELLED", "DELIVERED"].includes(status);
const human = (status: string) =>
  status[0] + status.slice(1).toLowerCase().replaceAll("_", " ");
const date = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
function useUpdates(order: Order) {
  const [data, set] = useState(order);
  const [retry, update] = useState(false);
  useEffect(() => {
    if (terminal(order.status)) {
      set(order);
      return;
    }
    const controller = new AbortController();
    let timer: number,
      finished = false;
    async function connect() {
      try {
        const r = await check(
          await request(
            "/orders/" + order.order_id + "/stream",
            "GET",
            undefined,
            controller.signal,
          ),
        );
        if (r.body)
          await readEvents(r.body, (event, raw) => {
            if (event !== "order" || controller.signal.aborted) return;
            const next: Order = JSON.parse(raw);
            set(next);
            update(false);
            finished = terminal(next.status);
          });
      } catch {
        if (!controller.signal.aborted) update(true);
      }
      if (!controller.signal.aborted && !finished)
        timer = window.setTimeout(connect, 3000);
    }
    void connect();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [order.order_id, order.status]);
  return { data, retry };
}

export function ChatStatus({ order }: { order: Order }) {
  const { data, retry } = useUpdates(order);
  return (
    <div role="status" className="row mt-3 muted">
      <Truck size={18} />
      {human(data.status)}
      {retry
        ? " · Reconnecting"
        : !terminal(data.status) && data.estimated_delivery
          ? " · ETA " + date(data.estimated_delivery)
          : ""}
    </div>
  );
}

function Details({
  order,
  close,
  changed,
}: {
  order: Order;
  close: () => void;
  changed: (o: Order) => void;
}) {
  const { data, retry } = useUpdates(order);
  const [ask, confirm] = useState(false),
    [busy, wait] = useState(false),
    [error, report] = useState("");
  async function cancel() {
    wait(true);
    try {
      const next = await api<Order>(
        "/orders/" + order.order_id + "/cancel",
        "POST",
      );
      changed(next);
      useSession.setState({ latest: next });
    } catch (e) {
      report(problem(e));
    } finally {
      wait(false);
      confirm(false);
    }
  }
  return (
    <Sheet title={"Order #" + order.order_id.slice(0, 8)} close={close}>
      <div className="stack">
        <h3 role="status">
          {human(data.status)}
          {retry ? " · Reconnecting…" : ""}
        </h3>
        {!terminal(data.status) && data.estimated_delivery && (
          <p>Arriving around {date(data.estimated_delivery)}</p>
        )}
        {data.status !== "CANCELLED" && (
          <ol className="stack">
            {phases.map((p, i) => {
              const done = phases.indexOf(data.status) >= i;
              const event = data.history?.find((v) => v.status === p);
              return (
                <li
                  key={p}
                  className="row"
                  style={{ color: done ? "#277440" : "#756f66" }}
                >
                  {done ? <Check size={18} /> : <Circle size={16} />}
                  {human(p)}
                  <span className="spacer" />
                  <small>{event && date(event.occurred_at)}</small>
                </li>
              );
            })}
          </ol>
        )}
        <hr className="border-stone-200" />
        {data.items?.map((item, i) => (
          <div className="row between" key={i}>
            <span>
              {item.quantity} × {item.name}
            </span>
            <b>₹{(item.quantity * item.unit_price_paise) / 100}</b>
          </div>
        ))}
        <strong>Total ₹{data.total}</strong>
        <p className="muted">{data.address}</p>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {["PLACED", "ACCEPTED"].includes(data.status) &&
          (ask ? (
            <>
              <p>Cancel this order?</p>
              <div className="row">
                <button className="cta" disabled={busy} onClick={cancel}>
                  Yes, cancel
                </button>
                <button className="pill" onClick={() => confirm(false)}>
                  Keep order
                </button>
              </div>
            </>
          ) : (
            <button className="textlink" onClick={() => confirm(true)}>
              Cancel order
            </button>
          ))}
      </div>
    </Sheet>
  );
}

export function Orders() {
  const [list, set] = useState<Order[]>(),
    [selected, view] = useState<Order>(),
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
  async function open(o: Order) {
    try {
      view(await api<Order>("/orders/" + o.order_id));
    } catch (e) {
      report(problem(e));
    }
  }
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
          onClick={() => void open(o)}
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
      {selected && (
        <Details
          order={selected}
          close={() => view(undefined)}
          changed={view}
        />
      )}
    </section>
  );
}
