import { Nearby } from "@/components/genie/Nearby";
import { Photo } from "@/components/food/Photo";
import { useRef, useState } from "react";
import {
  ArrowUp,
  Volume2,
  VolumeX,
  Leaf,
  LoaderCircle,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { diets } from "@/api/profile";
import { useProfile } from "@/hooks/useProfile";
import { useChat } from "@/hooks/useChat";
import { useRecorder } from "@/hooks/useRecorder";
import { useSpeaker } from "@/hooks/useSpeaker";
import { VoiceButton } from "@/components/genie/VoiceButton";
import { MessageList } from "@/components/genie/MessageList";
import { ChatCart } from "@/components/genie/ChatCart";
import { ResultsState } from "@/components/food/ResultsState";
import "@/components/chat/chat.css";
const prompts = [
  {
    photo: "kadai",
    label: "Something spicy",
    text: "Order something spicy under ₹300",
  },
  {
    photo: "idli",
    label: "Under ₹200",
    text: "Show me meals under ₹200",
  },
  {
    photo: "vadapav",
    label: "Quick bites",
    text: "Find a quick bite within 30 minutes",
  },
  {
    photo: "thali",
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
  const speaker = useSpeaker();
  const {
    turns,
    busy,
    locked: chatLocked,
    send,
    startOver,
    loading,
    error,
    retry,
  } = useChat(speaker);
  const { profile } = useProfile();
  const [value, type] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const mic = useRecorder((text) => {
    type((previous) => [previous.trim(), text].filter(Boolean).join(" "));
    field.current?.focus();
  }, speaker.stop);
  const locked = chatLocked || mic.active;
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
    if (value.trim() && value.length <= 1500 && !locked && navigator.onLine) {
      mic.clear();
      void send(value);
      type("");
    } else field.current?.focus();
  }
  return (
    <div className="genieLayout">
      <section className={active ? "conversation" : "welcome"}>
        {active ? (
          <>
            <div className="row between threadTitle">
              <div className="row">
                <div>
                  <h1>Ask Genie</h1>
                  <small className="muted">
                    {profile.city} · {diets[profile.diet]}
                  </small>
                </div>
              </div>
              <button
                className="pill"
                disabled={locked}
                onClick={() => {
                  type("");
                  mic.clear();
                  speaker.stop();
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
            <div className="intro">
              <strong>Ask Genie</strong>
              <h1>What would you like to eat?</h1>
              <p className="sub">
                Find a dish in {profile.city}, set a budget or ask for a faster
                delivery.
              </p>
            </div>
          </>
        )}
        {active && <ChatCart open={openCart} />}
        <div className="composer">
          {(mic.active ||
            mic.notice ||
            speaker.notice ||
            value.length > 1500) && (
            <div className="row between voiceNotice" role="status">
              {mic.phase === "recording"
                ? "Recording · Stop or release to review (60s max)"
                : mic.phase === "requesting"
                  ? "Waiting for microphone…"
                  : mic.phase === "transcribing"
                    ? "Transcribing…"
                    : value.length > 1500
                      ? "Shorten your message to 1,500 characters."
                      : mic.notice || speaker.notice}
              {mic.active && (
                <button className="textlink" onClick={mic.cancel}>
                  Cancel
                </button>
              )}
            </div>
          )}
          <textarea
            aria-label="Message Genie"
            ref={field}
            value={value}
            maxLength={1500}
            placeholder={
              active
                ? "Type or hold the mic to talk…"
                : "Type a request or hold the mic to talk…"
            }
            readOnly={mic.active}
            onChange={(e) => {
              mic.clear();
              type(e.target.value);
            }}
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
              {profile.diet === "veg" && <Leaf size={15} />}{" "}
              {diets[profile.diet]} · ₹{profile.budget}
              {profile.allergens.length > 0
                ? " · " + profile.allergens.length + " excluded"
                : ""}
            </button>
            <div className="row voiceActions">
              <button
                className="voiceControl"
                aria-pressed={speaker.enabled}
                aria-label="Read replies aloud"
                title={speaker.enabled ? "Mute replies" : "Read replies aloud"}
                onClick={speaker.toggle}
              >
                {speaker.enabled ? (
                  <Volume2 size={19} />
                ) : (
                  <VolumeX size={19} />
                )}
              </button>
              <VoiceButton mic={mic} disabled={chatLocked} />
              <button
                className="cta ask"
                disabled={locked || value.length > 1500}
                aria-label="Send message"
                onClick={submit}
              >
                {busy ? (
                  <LoaderCircle size={19} className="animate-spin" />
                ) : (
                  <ArrowUp size={20} />
                )}
              </button>
            </div>
          </div>
        </div>
        {!active && (
          <div className="prompts">
            {prompts.map(({ photo, label, text }) => (
              <button
                key={label}
                disabled={mic.active}
                className="pill"
                onClick={() => {
                  mic.clear();
                  type(text);
                  field.current?.focus();
                }}
              >
                <Photo name={photo} priority />
                {label}
              </button>
            ))}
          </div>
        )}
      </section>
      <Nearby />
    </div>
  );
}
