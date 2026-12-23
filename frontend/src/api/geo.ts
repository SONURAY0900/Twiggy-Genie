import { api } from "./client";
import type { components } from "./types";

export type Point = { lat: number; lng: number };
export type Place = components["schemas"]["Place"];
export function searchPlaces(q: string, signal?: AbortSignal) {
  return api<Place[]>(
    "/geo/search?" + new URLSearchParams({ q }),
    "GET",
    undefined,
    signal,
  );
}
export function checkArea({ lat, lng }: Point, signal?: AbortSignal) {
  return api<components["schemas"]["Coverage"]>(
    "/geo/serviceability?" +
      new URLSearchParams({ lat: String(lat), lng: String(lng) }),
    "GET",
    undefined,
    signal,
  );
}
