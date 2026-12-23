import { api, check, request } from "./client";
import type { components } from "./types";
import type { Profile } from "./profile";
export type Saved = components["schemas"]["SavedAddress"];
export type Address = components["schemas"]["Address"];
export const addresses = (signal: AbortSignal) =>
  api<Saved[]>("/addresses", "GET", undefined, signal);
export async function changeAddress(
  action:
    | { type: "save"; id?: string; address: Address }
    | { type: "default" | "remove"; id: string },
) {
  const url = "/addresses" + (action.id ? "/" + action.id : "");
  if (action.type === "save")
    return api<Profile>(url, action.id ? "PUT" : "POST", action.address);
  if (action.type === "default") return api<Profile>(url + "/default", "POST");
  await check(await request(url, "DELETE"));
}
