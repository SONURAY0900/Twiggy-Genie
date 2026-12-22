import { create } from "zustand";
import type { Cart, Order, Preview, Dish } from "@/types/commerce";
import { api, request, check, problem } from "@/services/api";

type Turn = {
  role: "assistant" | "user";
  content: string;
  tools?: { name: string; ok?: boolean }[];
  preview?: Preview;
  order?: Order;
  suggestions?: { restaurant: string; dishes: Dish[] };
};
type Session = {
  cart?: Cart;
  conversation?: string;
  turns: Turn[];
  busy: boolean;
  error: string;
  latest?: Order;
};
export const useSession = create<Session>(() => ({
  turns: [],
  busy: false,
  error: "",
}));
const set = useSession.setState;
export async function refreshCart() {
  try {
    set({ cart: await api<Cart>("/cart"), error: "" });
  } catch (e) {
    set({ error: problem(e) });
  }
}
export async function loadChat() {
  const cid = sessionStorage.getItem("conversation");
  if (!cid) return;
  try {
    const turns = await api<Turn[]>("/chat/" + cid);
    if (!useSession.getState().turns.length) set({ turns, conversation: cid });
  } catch {
    sessionStorage.removeItem("conversation");
  }
}
export function startOver() {
  if (useSession.getState().busy) return;
  sessionStorage.removeItem("conversation");
  set({ conversation: undefined, turns: [], error: "" });
}
export async function readEvents(
  stream: ReadableStream<Uint8Array>,
  handle: (event: string, data: string) => void,
) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const packets = buffer.split(/\r?\n\r?\n/);
    buffer = packets.pop() || "";
    for (const packet of packets) {
      const rows = packet.split(/\r?\n/);
      const event = rows
        .find((r) => r.startsWith("event:"))
        ?.slice(6)
        .trim();
      if (event)
        handle(
          event,
          rows
            .filter((r) => r.startsWith("data:"))
            .map((r) => r.slice(5))
            .join("\n"),
        );
    }
  }
}
export async function send(raw: string) {
  const text = raw.trim(),
    state = useSession.getState();
  if (!text || state.busy) return;
  const history: Turn[] = [...state.turns, { role: "user", content: text }];
  const reply: Turn = { role: "assistant", content: "", tools: [] };
  const paint = () => set({ turns: [...history, { ...reply }] });
  set({ busy: true, error: "" });
  paint();
  try {
    const response = await check(
      await request(
        "/chat",
        "POST",
        { message: text, conversation_id: state.conversation },
        AbortSignal.timeout(115000),
      ),
    );
    if (!response.body) throw Error("No response received.");
    let complete = false;
    await readEvents(response.body, (event, data) => {
      const v = JSON.parse(data);
      switch (event) {
        case "conversation":
          set({ conversation: v.conversation_id });
          sessionStorage.setItem("conversation", v.conversation_id);
          break;
        case "tool_started":
          reply.tools?.push({ name: v.name });
          break;
        case "tool_completed": {
          const last = reply.tools?.at(-1);
          if (last) last.ok = v.ok;
          break;
        }
        case "cart_updated":
          set({ cart: v });
          break;
        case "preview":
          reply.preview = v;
          set({ cart: v });
          break;
        case "order":
          reply.order = v;
          set({ latest: v });
          break;
        case "suggestions":
          reply.suggestions = v;
          break;
        case "message_delta":
          reply.content += v.text;
          break;
        case "error":
          throw new Error(v.message);
        case "done":
          complete = true;
      }
      paint();
    });
    if (!complete)
      throw Error(
        "Connection interrupted. Check your cart and orders before retrying.",
      );
  } catch (e) {
    reply.content = problem(e);
    paint();
    await refreshCart();
  } finally {
    set({ busy: false });
  }
}
