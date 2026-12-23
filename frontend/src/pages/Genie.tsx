import { useRef, useState } from "react";
import {
  ArrowUp,
  Flame,
  Leaf,
  LoaderCircle,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Utensils,
  WalletMinimal,
} from "lucide-react";
import { Genie as Mascot } from "@/components/Brand";
import { diets } from "@/api/profile";
import { useProfile } from "@/hooks/useProfile";
import { useChat } from "@/hooks/useChat";
import { MessageList } from "@/components/genie/MessageList";
import { ChatCart } from "@/components/genie/ChatCart";
import { ResultsState } from "@/components/food/ResultsState";
import "@/components/chat/chat.css";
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
export function Genie({
  preferences,
  openCart,
}: {
  preferences: () => void;
  openCart: () => void;
}) {
  const { turns, busy, locked, send, startOver, loading, error, retry } =
    useChat();
  const { profile } = useProfile();
  const [value, type] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const active = turns.length > 0;
  if (loading || error)
    return (
      <div className="py-8">
        <ResultsState error={error} retry={() => void retry()} />
        {error && (
          <button
            className="pill"
            onClick={() => {
              type("");
              startOver();
            }}
          >
            New chat
          </button>
        )}
      </div>
    );
  function submit() {
    if (value.trim() && !locked && navigator.onLine) {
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
              <Mascot size={34} />
              <h3>Ask Genie</h3>
            </div>
            <button
              className="pill"
              disabled={locked}
              onClick={() => {
                type("");
                startOver();
                field.current?.focus();
              }}
            >
              <Plus size={16} />
              New chat
            </button>
          </div>
          <MessageList
            turns={turns}
            busy={busy}
            locked={locked}
            send={send}
            preferences={preferences}
            openCart={openCart}
            retry={() => void retry()}
          />
        </>
      ) : (
        <>
          <div className="mascot">
            <Mascot size={82} />
          </div>
          <h1>
            What should we <em>order?</em>
          </h1>
          <p className="sub">
            I’ll check nearby menus in {profile.city} and ask before placing
            your order.
          </p>
        </>
      )}
      {active && <ChatCart open={openCart} />}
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
            disabled={locked}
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
