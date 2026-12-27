import { Brand } from "../Brand";
import { Skeleton } from "../ui/Controls";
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
    <main className="shell py-5">
      <div className="row between">
        <Brand />
        <p role="status" className="muted text-sm">
          {slow ? "Still connecting to the server…" : "Loading…"}
        </p>
      </div>
      <div aria-hidden="true" className="mt-8 startupPreview">
        <Skeleton className="h-7 w-48 mb-5" />
        <div className="chips">
          {Array.from({ length: 9 }, (_, i) => (
            <Skeleton key={i} className="size-20 shrink-0 rounded-full" />
          ))}
        </div>
        <Skeleton className="my-6 h-12" />
        <div className="listings">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i}>
              <Skeleton className="aspect-[4/3]" />
              <Skeleton className="h-5 w-2/3 mt-3" />
              <Skeleton className="h-4 w-1/2 mt-2" />
            </div>
          ))}
        </div>
      </div>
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
