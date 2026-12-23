import { useQuery } from "@tanstack/react-query";
import { getProfile, initial } from "@/api/profile";
import { useAuth } from "@/store/auth";
export function useProfile() {
  const id = useAuth((s) => s.id);
  const key = ["profile", id] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => getProfile(signal),
    enabled: !!id,
  });
  return {
    ...query,
    key,
    profile: query.data ?? initial,
    setup: query.data === null,
  };
}
