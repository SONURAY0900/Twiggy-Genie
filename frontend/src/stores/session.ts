import { create } from "zustand";
import type { Order } from "@/types/commerce";
type Session = { conversation?: string; busy: boolean; latest?: Order };
export const useSession = create<Session>(() => ({
  conversation: sessionStorage.getItem("conversation") ?? undefined,
  busy: false,
}));
export function startOver() {
  if (useSession.getState().busy) return;
  sessionStorage.removeItem("conversation");
  useSession.setState({ conversation: undefined, latest: undefined });
}
