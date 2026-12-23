import { create } from "zustand";
import { createClient } from "@supabase/supabase-js";
import { QueryClient } from "@tanstack/react-query";

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
  import.meta.env;
export const storageKey = "twiggy.auth";
export const auth =
  url && key
    ? createClient(url, key, {
        auth: {
          storage: window.localStorage,
          storageKey,
          persistSession: true,
          autoRefreshToken: true,
        },
      }).auth
    : null;
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, staleTime: 30_000, refetchOnWindowFocus: false },
  },
});
export const useAuth = create<{
  ready: boolean;
  id: string;
  email: string;
}>(() => ({ ready: !auth, id: "", email: "" }));

function reset() {
  queryClient.clear();
  sessionStorage.removeItem("conversation");
  sessionStorage.removeItem("guest");
}
let signingOut = false;
auth?.onAuthStateChange((_, session) => {
  // Explicit logout owns the redirect so the login notice is consumed only once.
  if (signingOut) return;
  const id = session?.user.id ?? "";
  const previous = useAuth.getState().id;
  if (previous && previous !== id) {
    reset();
    location.replace(id ? "/" : "/login");
    return;
  }
  useAuth.setState({ ready: true, id, email: session?.user.email ?? "" });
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
