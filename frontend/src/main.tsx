const Profile = lazy(() =>
  import("./pages/Profile").then((m) => ({ default: m.Profile })),
);
import { CartDrawer, CartContents } from "./components/food/CartDrawer";
import { createRoot } from "react-dom/client";
import { lazy, Suspense, useState, useEffect } from "react";
import { Home } from "./pages/Home";
const Restaurant = lazy(() =>
  import("./pages/Restaurant").then((m) => ({ default: m.Restaurant })),
);
import { useCart } from "./hooks/useCart";
import { Navbar } from "./components/layout/Navbar";
import { useNavigate, Navigate } from "react-router-dom";
import { Account } from "./components/Account";
const Tracking = lazy(() =>
  import("./pages/Tracking").then((m) => ({ default: m.Tracking })),
);
const Orders = lazy(() =>
  import("./pages/Orders").then((m) => ({ default: m.Orders })),
);
const Checkout = lazy(() =>
  import("./pages/Checkout").then((m) => ({ default: m.Checkout })),
);
import { Sheet } from "./components/ui/Sheet";

const Genie = lazy(() =>
  import("./pages/Genie").then((m) => ({ default: m.Genie })),
);

import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { queryClient, recoveryLink } from "./store/auth";
import { useUI } from "./store/ui";
import { ProtectedRoute } from "./components/layout/ProtectedRoute";
const Recovery = lazy(() => import("./pages/Recovery"));
const Login = lazy(() =>
  import("./pages/Login").then((m) => ({ default: m.Login })),
);
const Signup = lazy(() =>
  import("./pages/Signup").then((m) => ({ default: m.Signup })),
);
import "@fontsource-variable/dm-sans";
import "./index.css";
import "./pages/checkout.css";
import "./pages/market.css";
import "./components/food/cart.css";
function App() {
  const go = useNavigate();

  const [panel, open] = useState("");
  const { data: cart } = useCart();
  const count = cart?.items.reduce((n, item) => n + item.quantity, 0) || 0;
  const preferences = () => open("profile");
  return (
    <Suspense fallback={<p className="p-8">Loading Twiggy Genie…</p>}>
      <Navbar open={open} count={count} />
      <div className="cartLayout">
        <main className="shell">
          <Routes>
            <Route path="restaurants/:id" element={<Restaurant />} />
            <Route
              path="checkout"
              element={
                <Checkout
                  editAddress={preferences}
                  editCart={() => open("cart")}
                />
              }
            />
            <Route path="profile" element={<Profile edit={preferences} />} />
            <Route index element={<Home preferences={preferences} />} />
            <Route
              path="genie"
              element={
                <Genie
                  preferences={preferences}
                  openCart={() => open("cart")}
                />
              }
            />
            <Route path="orders/:id" element={<Tracking />} />{" "}
            <Route path="orders" element={<Orders />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <CartDrawer open={() => open("cart")} />
      </div>
      {panel === "cart" && (
        <Sheet drawer title="Your cart" close={() => open("")}>
          <CartContents
            label="Checkout"
            proceed={() => {
              open("");
              go("/checkout");
            }}
            browse={() => {
              open("");
              go("/");
            }}
          />
        </Sheet>
      )}
      {panel === "profile" && <Account close={() => open("")} />}
    </Suspense>
  );
}

function Root() {
  const dark = useUI((s) => s.dark);
  const [offline, setOffline] = useState(!navigator.onLine);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense
          fallback={
            <p role="status" className="p-8">
              Loading…
            </p>
          }
        >
          {offline && (
            <div role="alert" className="offline">
              You're offline. Reconnect to continue.
            </div>
          )}
          {recoveryLink ? (
            <Recovery reset />
          ) : (
            <Routes>
              <Route path="/forgot-password" element={<Recovery />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route element={<ProtectedRoute />}>
                <Route path="*" element={<App />} />
              </Route>
            </Routes>
          )}
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
createRoot(document.getElementById("root")!).render(<Root />);
