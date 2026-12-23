import { readEvents } from "@/api/sse";
import { create } from "zustand";
import type { Cart, Order, Preview, Dish } from "@/types/commerce";
import { api, request, check, problem } from "@/api/client";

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
