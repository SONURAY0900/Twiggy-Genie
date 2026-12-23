import { useQuery } from "@tanstack/react-query";
import { useAuth, queryClient } from "@/store/auth";
import { useSession, startOver } from "@/stores/session";
import { useCartBusy, updateCart, refreshCart } from "./useCart";
import { restore, streamChat, type Turn, type Input } from "@/api/chat";
import { problem } from "@/api/client";

export function useChat(speaker: {
  stop: () => void;
  read: (text: string) => Promise<void>;
}) {
  const { conversation, busy } = useSession();
  const user = useAuth((s) => s.id);
  const cartBusy = useCartBusy();
  const history = useQuery({
    queryKey: ["thread", user, conversation],
    queryFn: ({ signal }) => restore(conversation!, signal),
    enabled: !!conversation && !busy,
    staleTime: Infinity,
  });
  const turns = history.data ?? [];
  async function send(input: Input) {
    const text =
      typeof input === "string"
        ? input.trim()
        : input.cancel
          ? "No, cancel this request"
          : "Yes, confirm";
    if (
      !text ||
      useSession.getState().busy ||
      cartBusy ||
      history.isFetching ||
      !navigator.onLine
    )
      return;
    speaker.stop();
    const id = conversation ?? crypto.randomUUID();
    const key = ["thread", user, id];
    const previous: Turn[] = [...turns, { role: "user", content: text }];
    let reply: Turn = { role: "assistant", content: "", tools: [] };
    function paint() {
      queryClient.setQueryData(key, [...previous, reply]);
    }
    paint();
    sessionStorage.setItem("conversation", id);
    useSession.setState({ conversation: id, busy: true });
    try {
      await streamChat(
        id,
        typeof input === "string" ? text : input,
        (event, raw) => {
          const data = JSON.parse(raw);
          switch (event) {
            case "thread":
              if (data.thread_id !== id)
                throw Error("Thread mismatch. Reload the chat.");
              return;
            case "tool_start":
              reply = { ...reply, tools: [...reply.tools!, data] };
              break;
            case "tool_end":
              reply = {
                ...reply,
                tools: reply.tools!.map((call, index) =>
                  index === reply.tools!.length - 1
                    ? { ...call, ...data }
                    : call,
                ),
              };
              break;
            case "token":
              reply = { ...reply, content: reply.content + data.text };
              break;
            case "cart":
              updateCart(data.cart);
              return;
            case "preview":
              reply = { ...reply, preview: data };
              break;
            case "cancel_request":
              reply = { ...reply, cancel_request: data };
              break;
            case "suggestions":
              reply = { ...reply, suggestions: data };
              break;
            case "order":
              reply = { ...reply, order: data };
              useSession.setState({ latest: data });
              void queryClient.invalidateQueries({ queryKey: ["orders"] });
              break;
            case "error":
              throw Error(data.message);
            default:
              return;
          }
          paint();
        },
      );
      void speaker.read(reply.content);
    } catch (err) {
      reply = {
        role: "assistant",
        failed: true,
        content: problem(err),
        tools: reply.tools?.map((tool) =>
          tool.ok === undefined
            ? { ...tool, ok: false, summary: "Interrupted" }
            : tool,
        ),
      };
      paint();
      await refreshCart();
    } finally {
      useSession.setState({ busy: false });
    }
  }
  return {
    turns,
    busy,
    locked: busy || cartBusy || history.isFetching || !navigator.onLine,
    loading: !!conversation && history.isPending && !busy,
    error: history.error,
    retry: history.refetch,
    send,
    startOver,
  };
}
