import { api, ApiError } from "./client";
import type { components } from "./types";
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
export type Profile = components["schemas"]["ProfileResponse"];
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

export async function getProfile(signal: AbortSignal) {
  try {
    return await api<Profile>("/profile", "GET", undefined, signal);
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) return null;
    throw error;
  }
}
export const saveProfile = (profile: components["schemas"]["Profile"]) =>
  api<Profile>("/profile", "PUT", profile);
