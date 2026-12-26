import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth, signOut } from "@/store/auth";
import { useProfile } from "@/hooks/useProfile";
import { lazy } from "react";
const Onboarding = lazy(() =>
  import("@/pages/Onboarding").then((m) => ({ default: m.Onboarding })),
);

export function Waiting() {
  const [slow, set] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => set(true), 3000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <main
      className="grid min-h-dvh place-content-center gap-4 text-center"
      role="status"
    >
      <div className="skeleton motion-safe:animate-pulse" />
      {slow ? "The server is waking up…" : "Loading Twiggy Genie…"}
    </main>
  );
}
export function ProtectedRoute() {
  const { pathname } = useLocation();
  const { id, ready } = useAuth();
  const { isPending, error, refetch, setup } = useProfile();
  if (!ready) return <Waiting />;
  if (!id) return <Navigate to="/login" replace />;
  if (error)
    return (
      <main className="grid min-h-dvh place-content-center gap-4 p-6">
        <p role="alert">{error.message}</p>
        <button className="cta" onClick={() => void refetch()}>
          Retry
        </button>
        <button onClick={() => void signOut()}>Sign out</button>
      </main>
    );
  if (isPending) return <Waiting />;
  if (setup)
    return pathname === "/onboarding" ? (
      <Onboarding />
    ) : (
      <Navigate to="/onboarding" replace />
    );
  if (pathname === "/onboarding") return <Navigate to="/" replace />;
  return <Outlet />;
}
