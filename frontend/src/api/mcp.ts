import { api, check, request } from "./client";
import type { components } from "./types";
export type TokenInfo = components["schemas"]["TokenInfo"];
const url = "/mcp-token";
export const getTokenInfo = (signal: AbortSignal) =>
  api<TokenInfo | null>(url, "GET", undefined, signal);
export const createToken = () =>
  api<components["schemas"]["IssuedToken"]>(url, "POST");
export async function revokeToken(id: string) {
  await check(await request(url + "/" + id, "DELETE"));
}
