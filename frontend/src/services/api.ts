import { createClient } from "@supabase/supabase-js";
import { create } from "zustand";

export const cities: Record<string, number[]> = {
  Bengaluru: [12.9716, 77.5946],
  Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209],
  Chennai: [13.0827, 80.2707],
  Pune: [18.5204, 73.8567],
  Hyderabad: [17.385, 78.4867],
};
export const diets = {
  veg: "Vegetarian",
  nonveg: "Non-vegetarian",
  eggetarian: "Eggetarian",
  jain: "Jain",
};
export type Profile = {
  user_id: string;
  city: string;
  diet: keyof typeof diets;
  allergens: string[];
  budget: number;
  address: string;
  lat: number;
  lng: number;
};
export const initial: Profile = {
  user_id: "",
  city: "Bengaluru",
  diet: "veg",
  allergens: [],
  budget: 500,
  address: "Bengaluru city centre",
  lat: 12.9716,
  lng: 77.5946,
};
export const apiUrl = (
  import.meta.env.VITE_API_URL || "http://localhost:8000"
).replace(/\/$/, "");
const env = import.meta.env;
export const auth =
  env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY
    ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY)
        .auth
    : null;
export const useAccount = create<{
  profile: Profile;
  email: string;
  ready: boolean;
  setup: boolean;
  error: string;
}>(() => ({
  profile: initial,
  email: "",
  ready: false,
  setup: false,
  error: "",
}));
const set = useAccount.setState;
let guestPromise: Promise<string> | undefined;
export function problem(e: unknown) {
  return e instanceof Error
    ? e.message
    : "Something went wrong. Please try again.";
}
export async function check(r: Response) {
  if (r.ok) return r;
  const detail = (await r.json().catch(() => ({}))).detail;
  if (r.status === 401 && !useAccount.getState().email) {
    sessionStorage.removeItem("guest");
    set({ profile: initial });
  }
  throw new Error(
    typeof detail === "string"
      ? detail
      : detail?.[0]?.msg || "Could not complete request. Please retry.",
  );
}
async function guest() {
  const { city, diet, allergens, budget } = useAccount.getState().profile;
  const response = await check(
    await fetch(apiUrl + "/api/eval/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city, diet, allergens, budget }),
    }),
  );
  const { token } = await response.json();
  sessionStorage.setItem("guest", token);
  return token as string;
}
export async function token() {
  const current = (await auth?.getSession())?.data.session;
  if (current) return current.access_token;
  if (useAccount.getState().email) throw new Error("Please sign in again.");
  const existing = sessionStorage.getItem("guest");
  if (existing) return existing;
  guestPromise ??= guest().finally(() => {
    guestPromise = undefined;
  });
  return guestPromise;
}
export async function request(
  path: string,
  method = "GET",
  data?: unknown,
  signal?: AbortSignal,
) {
  const bearer = await token();
  return fetch(apiUrl + "/api" + path, {
    method,
    headers: {
      Authorization: "Bearer " + bearer,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
    signal,
  });
}
export async function api<T>(
  path: string,
  method = "GET",
  data?: unknown,
): Promise<T> {
  return (await check(await request(path, method, data))).json();
}
export async function restore() {
  try {
    const session = (await auth?.getSession())?.data.session;
    if (!session && !sessionStorage.getItem("guest")) return;
    set({ email: session?.user.email || "" });
    const r = await request("/profile");
    if (r.status === 409) {
      set({ setup: true });
      return;
    }
    set({ profile: await (await check(r)).json() });
  } catch (e) {
    set({ error: problem(e) });
  } finally {
    set({ ready: true });
  }
}
export async function signOut() {
  if (useAccount.getState().email) await auth?.signOut({ scope: "local" });
  sessionStorage.removeItem("guest");
  sessionStorage.removeItem("conversation");
  location.assign("/");
}
