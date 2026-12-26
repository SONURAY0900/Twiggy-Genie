import { Photo, imageFor } from "../food/Photo";
import { ChatStatus } from "../order/ChatStatus";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Plus } from "lucide-react";
import { ToolTrace } from "./ToolTrace";
import { PreviewCard } from "../food/PreviewCard";
import { matchesCart, remaining } from "@/api/orders";
import type { Turn, Input } from "@/api/chat";
import { useCart } from "@/hooks/useCart";
import { useProfile } from "@/hooks/useProfile";

type Controls = {
  send: (input: Input) => Promise<void>;
  locked: boolean;
  preferences: () => void;
  openCart: () => void;
};
function Approval({
  turn,
  send,
  locked,
  preferences,
  openCart,
}: Controls & { turn: Turn }) {
  const { data: cart, isFetching, error } = useCart();
  const { profile } = useProfile();
  const [now, tick] = useState(Date.now);
  const preview = turn.preview;
  const action = preview ?? turn.cancel_request;
  const seconds = preview ? remaining(preview, now) : undefined;
  useEffect(() => {
    if (!preview) return;
    const timer = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(timer);
  }, [preview]);
  if (!action) return null;
  const stale =
    preview &&
    (seconds === 0 ||
      !cart ||
      !!error ||
      !matchesCart(preview, cart) ||
      (preview.profile_version !== undefined &&
        preview.profile_version !== profile.version));
  return (
    <div className="approval stack">
      {preview && (
        <PreviewCard
          cart={preview}
          seconds={seconds}
          address={preview.address}
          editCart={openCart}
          editAddress={preferences}
          locked={locked}
        />
      )}
      {preview?.over_budget && (
        <p className="error">
          Above your budget. Confirm only if you accept ₹{preview.total}.
        </p>
      )}
      {preview?.high_value && (
        <strong>
          {action.second
            ? "Confirm a second time to place this order."
            : "Orders above ₹2,000 need two approvals."}
        </strong>
      )}
      {stale && (
        <p className="error" role="alert">
          {seconds === 0 ? "Preview expired." : "Cart or preferences changed."}{" "}
          Review your cart again.
        </p>
      )}
      <div className="wrap">
        {stale ? (
          <button
            className="cta"
            disabled={locked || isFetching}
            onClick={() => void send("Preview my cart")}
          >
            Refresh preview
          </button>
        ) : (
          <button
            className="cta"
            disabled={locked || isFetching}
            onClick={(e) => {
              if (e.detail < 2) void send({ action, cancel: false });
            }}
          >
            {turn.cancel_request
              ? "Yes, cancel order"
              : action.second
                ? "Confirm again"
                : "Yes, confirm"}
          </button>
        )}
        <button
          className="pill"
          disabled={locked}
          onClick={() => void send({ action, cancel: true })}
        >
          {turn.cancel_request ? "Keep order" : "Cancel preview"}
        </button>
      </div>
    </div>
  );
}
export function MessageList({
  turns,
  busy,
  retry,
  ...controls
}: Controls & { turns: Turn[]; busy: boolean; retry: () => void }) {
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  useEffect(() => {
    const el = log.current;
    if (!el) return;
    if (follow.current || (busy && !turns.at(-1)?.content))
      el.scrollTop = el.scrollHeight;
  }, [turns, busy]);
  return (
    <div
      ref={log}
      className="thread"
      role="log"
      aria-label="Genie messages"
      onScroll={(e) => {
        const el = e.currentTarget;
        follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 65;
      }}
    >
      {turns.map((t, i) => {
        const last = i === turns.length - 1;
        const pending = last && (t.preview || t.cancel_request);
        return (
          <div key={i} className={"message " + t.role}>
            <div className="bubble">
              {t.role === "assistant" && (
                <strong className="replyLabel">Genie</strong>
              )}
              {t.suggestions ? (
                <div className="choices">
                  <h3>{t.suggestions.restaurant}</h3>
                  {t.suggestions.dishes.map((d) => (
                    <button
                      className="row between"
                      key={d.id}
                      disabled={controls.locked}
                      onClick={() =>
                        void controls.send(
                          "Order " +
                            (t.suggestions?.quantity ?? 1) +
                            " " +
                            d.name +
                            " from " +
                            t.suggestions?.restaurant,
                        )
                      }
                    >
                      <Photo name={imageFor("", d.name)} />
                      <span>
                        {(t.suggestions?.quantity ?? 1) > 1 &&
                          t.suggestions?.quantity + " × "}
                        {d.name}
                        <small className="block">
                          ₹{d.price * (t.suggestions?.quantity ?? 1)} ·{" "}
                          {d.eta_minutes} min
                        </small>
                      </span>
                      <Plus size={18} />
                    </button>
                  ))}
                </div>
              ) : (
                !pending && (
                  <div className="whitespace-pre-wrap">
                    {t.content ||
                      (last && busy ? "Checking your request…" : "")}
                  </div>
                )
              )}
              {pending && (
                <>
                  {t.cancel_request && <p>{t.content}</p>}
                  <Approval turn={t} {...controls} />
                </>
              )}
              {t.order && last && <ChatStatus order={t.order} />}
              {t.order && !last && (
                <Link
                  className="row textlink mt-3"
                  to={"/orders/" + t.order.order_id}
                >
                  {["DELIVERED", "CANCELLED"].includes(t.order.status)
                    ? "View receipt"
                    : "Track order"}
                  <ArrowRight size={16} />
                </Link>
              )}
              {!!t.tools?.length && <ToolTrace tools={t.tools} />}
              {last && t.failed && (
                <div role="alert" className="wrap mt-3">
                  <button className="textlink" onClick={retry}>
                    Reload conversation
                  </button>
                  <Link to="/orders" className="textlink">
                    Check orders
                  </Link>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
