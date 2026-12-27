import { useQuery } from "@tanstack/react-query";
import { getProfile, initial } from "@/api/profile";
import { restaurants, browseParams } from "@/api/restaurants";
import { ApiError } from "@/api/client";
import { useAuth, queryClient } from "@/store/auth";
// Start the read-only Home request while the profile is in flight. Keep its
// result private until the same session has a complete, verified profile.
async function loadProfile(id: string, signal: AbortSignal) {
  const profileRequest = getProfile(signal);
  const params = new URLSearchParams(location.search);
  if (
    location.pathname !== "/" ||
    params.get("view") === "dishes" ||
    queryClient.getQueryData(["profile", id]) !== undefined
  )
    return profileRequest;
  const query =
    browseParams(params) +
    "&city=" +
    encodeURIComponent(params.get("city") || "all");
  const pending = restaurants(query, signal).catch(() => undefined);
  const profile = await profileRequest;
  if (profile && !signal.aborted && useAuth.getState().id === id) {
    void queryClient.prefetchQuery({
      queryKey: ["restaurants", profile, query],
      queryFn: async ({ signal: nextSignal }) =>
        (await pending) ?? restaurants(query, nextSignal),
    });
  }
  return profile;
}
export function useProfile() {
  const id = useAuth((s) => s.id);
  const key = ["profile", id] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => loadProfile(id, signal),
    retry: (count, error) =>
      error instanceof ApiError && error.code === "database_unavailable"
        ? count === 0
        : import.meta.env.DEV &&
          count < 2 &&
          (error instanceof TypeError ||
            (error instanceof ApiError &&
              [500, 502, 503, 504].includes(error.status))),
    retryDelay: (attempt) => 400 * (attempt + 1),
    enabled: !!id,
  });
  return {
    ...query,
    key,
    profile: query.data ?? initial,
    setup: query.data === null,
  };
}
