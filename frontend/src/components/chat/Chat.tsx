import { useCart } from "@/hooks/useCart";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Check,
  ChevronDown,
  Clock3,
  Flame,
  Leaf,
  LoaderCircle,
  Plus,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Utensils,
  WalletMinimal,
  X,
} from "lucide-react";
import { Genie } from "../Brand";
import { lazy, Suspense } from "react";
const ChatStatus = lazy(() =>
  import("../order/ChatStatus").then((m) => ({ default: m.ChatStatus })),
);
import { diets } from "@/api/profile";
import { useProfile } from "@/hooks/useProfile";
import { send, startOver, useSession } from "@/stores/session";
import type { Preview } from "@/types/commerce";
import "./chat.css";

export function Summary({ data }: { data: Preview }) {
  return (
    <div className="summary stack">
      <div className="row between">
        <h3>Order preview</h3>
        <span className="row muted">
          <Clock3 size={15} />
          {data.eta_minutes} min
        </span>
      </div>
      {data.items.map((i) => (
        <div className="row between" key={i.dish_id}>
          <span>
            {i.quantity} × {i.name}
          </span>
          <strong>₹{i.price * i.quantity}</strong>
        </div>
      ))}
      <div className="row between border-t border-stone-200 pt-3">
        <strong>Total</strong>
        <strong>₹{data.total}</strong>
      </div>
      <div className="muted">Deliver to {data.address}</div>
      <small className="muted">Simulated order · No payment or delivery</small>
      {data.over_budget && (
        <span className="error">This exceeds your default budget.</span>
      )}
      {data.requires_second_approval && (
        <span>Orders over ₹2,000 need two approvals.</span>
      )}
    </div>
  );
}
const prompts = [
  {
    icon: Flame,
    label: "Something spicy",
    text: "Order something spicy under ₹300",
  },
  {
    icon: WalletMinimal,
    label: "Under ₹200",
    text: "Show me meals under ₹200",
  },
  {
    icon: Utensils,
    label: "Quick bites",
    text: "Find a quick bite within 30 minutes",
  },
  {
    icon: Sparkles,
    label: "Surprise me",
    text: "Pick a surprise dish that fits my preferences and add it to my cart",
  },
];
const labels: Record<string, string> = {
  search_restaurants: "Finding restaurants",
  get_menu: "Checking menu",
  view_cart: "Reading cart",
  add_to_cart: "Updating cart",
  preview_order: "Checking total",
  place_order: "Placing order",
  track_order: "Tracking order",
  cancel_order: "Cancelling order",
};
export function Chat({
  preferences,
  openCart,
}: {
  preferences: () => void;
  openCart: () => void;
}) {
  const { data: cart } = useCart();
  const { turns, busy, latest } = useSession(),
    { profile } = useProfile();
  const [value, type] = useState("");
  const top = useRef<HTMLDivElement>(null),
    field = useRef<HTMLTextAreaElement>(null);
  const active = turns.length > 0;
  useEffect(() => {
    if (active && top.current) top.current.scrollTop = top.current.scrollHeight;
  }, [turns, active]);
  function submit() {
    if (value.trim() && !busy) {
      void send(value);
      type("");
    } else field.current?.focus();
  }
  return (
    <section className={active ? "conversation" : "welcome"}>
      {active ? (
        <>
          <div className="row between threadTitle">
            <div className="row">
              <Genie size={34} />
              <h3>Ask Genie</h3>
            </div>
            <button className="pill" disabled={busy} onClick={startOver}>
              <Plus size={16} />
              New chat
            </button>
          </div>
          {latest && (
            <Suspense fallback={null}>
              <ChatStatus key={latest.order_id} order={latest} />
            </Suspense>
          )}
          <div ref={top} className="thread" role="log">
            {turns.map((t, i) => (
              <div className={"message " + t.role} key={i}>
                {t.role === "assistant" && <Genie size={32} />}
                <div className="bubble">
                  {!!t.tools?.length && (
                    <details className="trace">
                      <summary className="row">
                        {busy && i === turns.length - 1 ? (
                          <LoaderCircle className="animate-spin" size={16} />
                        ) : (
                          <Sparkles size={15} />
                        )}{" "}
                        {t.tools.length} tool{" "}
                        {t.tools.length === 1 ? "call" : "calls"}
                        <ChevronDown size={14} />
                      </summary>
                      {t.tools.map((tool, n) => (
                        <div key={n} className="row">
                          {tool.ok === false ? (
                            <X size={14} />
                          ) : tool.ok ? (
                            <Check size={14} />
                          ) : (
                            <LoaderCircle className="animate-spin" size={14} />
                          )}
                          <span>
                            {labels[tool.name]} <code>{tool.name}</code>
                          </span>
                        </div>
                      ))}
                    </details>
                  )}
                  {t.preview && <Summary data={t.preview} />}
                  {t.suggestions && (
                    <div className="wrap mb-3">
                      {t.suggestions.dishes.map((d) => (
                        <button
                          disabled={busy}
                          key={d.id}
                          className="pill"
                          onClick={() =>
                            void send(
                              "Order " +
                                d.name +
                                " from " +
                                t.suggestions?.restaurant,
                            )
                          }
                        >
                          + {d.name}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="whitespace-pre-wrap">
                    {t.content ||
                      (!t.tools?.length && busy
                        ? "Finding the right bite…"
                        : "")}
                  </div>
                  {!busy &&
                    i === turns.length - 1 &&
                    t.role === "assistant" &&
                    (t.preview ||
                      /Confirm again|Cancel order|Place this order\?/i.test(
                        t.content,
                      )) && (
                      <div className="row mt-3">
                        <button
                          className="cta"
                          onClick={() => void send("yes")}
                        >
                          Yes, confirm
                        </button>
                        <button
                          className="pill"
                          onClick={() => void send("no")}
                        >
                          No thanks
                        </button>
                      </div>
                    )}
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="mascot">
            <Genie size={82} />
          </div>
          <h1>
            What are you <em>craving?</em>
          </h1>
          <p className="sub">
            Tell me what you’re in the mood for. I’ll find it nearby.
          </p>
        </>
      )}
      {active && cart && cart.items.length > 0 && (
        <button className="row chatBag" onClick={openCart} aria-live="polite">
          <ShoppingBag size={17} />
          <span className="flex-1 truncate text-left">
            {cart.items
              .map((item) => item.quantity + " × " + item.name)
              .join(" · ")}
          </span>
          <strong>View cart · ₹{cart.total}</strong>
        </button>
      )}
      <div className="composer">
        <textarea
          aria-label="Message Genie"
          ref={field}
          value={value}
          maxLength={1500}
          placeholder={
            active
              ? "Ask Genie or change your order…"
              : "Try “Something spicy under ₹300, delivered in 30 minutes”"
          }
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <div className="row between">
          <button className="row preference" onClick={preferences}>
            <SlidersHorizontal size={16} />
            {profile.diet === "veg" && <Leaf size={15} />} {diets[profile.diet]}{" "}
            · ₹{profile.budget}
            {profile.allergens.length > 0
              ? " · " + profile.allergens.length + " excluded"
              : ""}
          </button>
          <button
            className="cta ask"
            disabled={busy}
            aria-label="Send message"
            onClick={submit}
          >
            {!active && <span>Ask Genie</span>}
            {busy ? (
              <LoaderCircle size={19} className="animate-spin" />
            ) : (
              <ArrowUp size={20} />
            )}
          </button>
        </div>
      </div>
      {!active && (
        <div className="wrap prompts">
          {prompts.map(({ icon: Icon, label, text }) => (
            <button
              key={label}
              className="pill"
              onClick={() => {
                type(text);
                field.current?.focus();
              }}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
