import { auth, signOut } from "@/store/auth";
const base =
  (import.meta.env.DEV
    ? ""
    : (import.meta.env.VITE_API_URL || "").replace(/\/$/, "")) + "/api";
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export function problem(e: unknown) {
  return e instanceof Error
    ? e.message
    : "Something went wrong. Please try again.";
}

export async function check(response: Response) {
  if (response.ok) return response;
  const body = await response.json().catch(() => null);
  const detail = body?.detail;
  const message =
    body?.message ??
    (typeof detail === "string"
      ? detail
      : (detail?.message ?? detail?.[0]?.msg));
  throw new ApiError(
    response.status,
    body?.code ?? detail?.code ?? String(response.status),
    message || "We couldn't complete your request. Please try again.",
  );
}
let expiring = false;
export async function request(
  path: string,
  method = "GET",
  data?: unknown,
  signal?: AbortSignal,
  authenticated = true,
) {
  const headers = new Headers();
  const token = authenticated
    ? (await auth?.getSession())?.data.session?.access_token
    : null;
  if (authenticated && !token)
    throw new ApiError(401, "signed_out", "Please sign in again.");
  if (token) headers.set("Authorization", "Bearer " + token);
  const form = data instanceof FormData;
  if (data !== undefined && !form)
    headers.set("Content-Type", "application/json");
  const response = await fetch(base + path, {
    method,
    headers,
    body: form ? data : JSON.stringify(data),
    signal,
  });
  if (
    authenticated &&
    response.status === 401 &&
    !expiring &&
    token === (await auth?.getSession())?.data.session?.access_token
  ) {
    expiring = true;
    void signOut("Your session expired. Please sign in again.");
  }
  return response;
}
export async function api<T>(
  path: string,
  method = "GET",
  data?: unknown,
  signal?: AbortSignal,
  authenticated = true,
): Promise<T> {
  const r = await check(
    await request(path, method, data, signal, authenticated),
  );
  return r.json();
}
