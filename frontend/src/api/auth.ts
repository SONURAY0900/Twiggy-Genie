import type { components } from "./types";
import { api } from "./client";
import { auth } from "@/store/auth";
type Schemas = components["schemas"];
export async function authenticate(
  mode: "login" | "signup",
  fields: Schemas["Credentials"] | Schemas["Registration"],
) {
  if (!auth)
    throw new Error(
      "Sign-in needs the Supabase URL and publishable key in frontend/.env.",
    );
  const result = await api<Schemas["SessionTokens"] | Schemas["VerifyEmail"]>(
    "/auth/" + mode,
    "POST",
    fields,
    AbortSignal.timeout(20000),
    false,
  );
  if ("confirmation_required" in result) return "verify";
  if (!result.refresh_token)
    throw new Error("Incomplete session. Please sign in again.");
  sessionStorage.removeItem("conversation");
  const { error } = await auth.setSession({
    access_token: result.access_token,
    refresh_token: result.refresh_token,
  });
  if (error) throw error;
  return "signed-in";
}
