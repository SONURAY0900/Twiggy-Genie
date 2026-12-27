import { create } from "zustand";
import { createClient } from "@supabase/supabase-js";
import { QueryClient } from "@tanstack/react-query";

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
  import.meta.env;
export const storageKey = "twiggy.auth";
// A recovery link gets its own in-memory session, isolated from signed-in tabs.
export const recoveryLink =
  typeof window !== "undefined" &&
  (location.pathname === "/reset-password" ||
    new URLSearchParams(location.hash.slice(1)).get("type") === "recovery");
export const auth =
  url && key
    ? createClient(url, key, {
        auth: {
          storage: recoveryLink ? undefined : window.localStorage,
          storageKey: recoveryLink ? "twiggy.recovery" : storageKey,
          persistSession: !recoveryLink,
          autoRefreshToken: true,
        },
      }).auth
    : null;
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (count, error) =>
        count === 0 && "code" in error && error.code === "database_unavailable",
      retryDelay: 1000,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});
export const useAuth = create<{
  ready: boolean;
  id: string;
  email: string;
  name: string;
  phone: string;
}>(() => ({ ready: !auth, id: "", email: "", name: "", phone: "" }));

function reset() {
  queryClient.clear();
  sessionStorage.removeItem("conversation");
  sessionStorage.removeItem("guest");
}
function firstText(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

export const useRecovery = create<{ valid: boolean }>(() => ({ valid: false }));
let signingOut = false;
auth?.onAuthStateChange((event, session) => {
  if (recoveryLink) {
    if (event === "PASSWORD_RECOVERY" || !session)
      useRecovery.setState({
        valid: event === "PASSWORD_RECOVERY" && !!session,
      });
    useAuth.setState({ ready: true });
    return;
  }
  // Explicit logout owns the redirect so the login notice is consumed only once.
  if (signingOut) return;
  const id = session?.user.id ?? "";
  const previous = useAuth.getState().id;
  if (previous && previous !== id) {
    reset();
    location.replace(id ? "/" : "/login");
    return;
  }
  const meta = session?.user.user_metadata;
  useAuth.setState({
    ready: true,
    id,
    name: firstText(meta?.name, meta?.full_name, meta?.display_name),
    phone: firstText(meta?.phone, meta?.phone_number, session?.user.phone),
    email: session?.user.email ?? "",
  });
});
export async function signOut(message = "") {
  if (signingOut) return;
  signingOut = true;
  useAuth.setState({ ready: false });
  reset();
  if (message) sessionStorage.setItem("loginNotice", message);
  try {
    await auth?.signOut({ scope: "local" });
  } finally {
    localStorage.removeItem(storageKey);
    location.replace("/login");
  }
}
