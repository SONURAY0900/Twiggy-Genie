import { api, check, request } from "./client";
import { readEvents } from "./sse";
import type { components } from "./types";
import type { Confirmation } from "./orders";
import type { Dish, Order } from "@/types/commerce";
export type Tool = {
  name: string;
  args: Record<string, unknown>;
  ok?: boolean;
  summary?: string;
};
export type Action = { confirmation_id: string; second: boolean };
export type Turn = {
  role: "user" | "assistant";
  content: string;
  tools?: Tool[];
  preview?: Confirmation &
    Action & { high_value: boolean; profile_version?: number };
  cancel_request?: Action & { cancel_order_id: string };
  suggestions?: { restaurant: string; dishes: Dish[]; quantity?: number };
  order?: Order;
  failed?: boolean;
};
export const restore = (id: string, signal: AbortSignal) =>
  api<Turn[]>(
    "/chat/" + encodeURIComponent(id) + "?rich=true",
    "GET",
    undefined,
    signal,
  );
export type Input = string | { action: Action; cancel: boolean };
export async function streamChat(
  id: string,
  input: Input,
  handle: (event: string, raw: string) => void,
) {
  const message = typeof input === "string";
  const body:
    | components["schemas"]["Message"]
    | components["schemas"]["ChatConfirmation"] = message
    ? { thread_id: id, message: input }
    : {
        thread_id: id,
        confirmation_id: input.action.confirmation_id,
        confirm_high_value: input.action.second,
        cancel: input.cancel,
      };
  const response = await check(
    await request(
      message ? "/chat" : "/chat/confirm",
      "POST",
      body,
      AbortSignal.timeout(115000),
    ),
  );
  if (!response.body) throw Error("No response received.");
  let done = false;
  await readEvents(response.body, (event, raw) => {
    if (event === "done") done = true;
    else handle(event, raw);
  });
  if (!done)
    throw Error(
      "Connection interrupted. Check your cart and orders before retrying.",
    );
}
