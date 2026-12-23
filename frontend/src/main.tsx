import { createRoot } from "react-dom/client";
import { lazy, Suspense, useState, useEffect } from "react";
import {
  MapPin,
  ChevronDown,
  UserRound,
  Sparkles,
  Compass,
  ShoppingBag,
  ReceiptText,
} from "lucide-react";
import { Cuisines, Explore } from "./components/restaurant/Explore";
import { Account } from "./components/Account";
const Orders = lazy(() =>
  import("./components/tracking/Orders").then((m) => ({ default: m.Orders })),
);
import { Brand } from "./components/Brand";
import { Basket } from "./components/cart/Basket";
import { Chat } from "./components/chat/Chat";
import { loadChat, useSession, refreshCart } from "./stores/session";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { queryClient } from "./store/auth";
import { useUI } from "./store/ui";
import { useProfile } from "./hooks/useProfile";
import { ProtectedRoute } from "./components/layout/ProtectedRoute";
import { Login } from "./pages/Login";
import { Signup } from "./pages/Signup";
import "@fontsource-variable/dm-sans";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./index.css";
function App() {
  const { profile } = useProfile();
  useEffect(() => {
    void refreshCart();
    void loadChat();
  }, []);
  const [panel, open] = useState("");
  const [page, go] = useState("Ask Genie");
  const [cuisine, choose] = useState("");
  const { turns, cart } = useSession();
  const count = cart?.items.reduce((n, item) => n + item.quantity, 0) || 0;
  const preferences = () => open("profile");
  return (
    <Suspense fallback={<p className="p-8">Loading Twiggy Genie…</p>}>
      <header>
        <div className="shell row top">
          <Brand />
          <button className="location row" onClick={preferences}>
            <MapPin size={17} />
            {profile.city}
            <ChevronDown size={15} />
          </button>
          <div className="spacer" />
          <nav className="row">
            {["Ask Genie", "Explore", "Orders"].map((name, i) => (
              <button
                className="row"
                key={name}
                aria-current={page === name ? "page" : undefined}
                onClick={() => {
                  choose("");
                  go(name);
                }}
              >
                {i === 0 ? (
                  <Sparkles size={17} />
                ) : i === 1 ? (
                  <Compass size={17} />
                ) : (
                  <ReceiptText size={17} />
                )}
                {name}
              </button>
            ))}
          </nav>
          <div className="spacer" />
          <button
            className="pill row signin"
            aria-label="Account"
            onClick={() => open("profile")}
          >
            <UserRound size={17} />
            Account
          </button>
          <button
            className="pill bag"
            aria-label={"Cart, " + count + " items"}
            onClick={() => open("cart")}
          >
            <ShoppingBag size={17} />
            <span>Cart</span>
            {count > 0 && <b>{count}</b>}
          </button>
        </div>
      </header>
      <main className="shell">
        {page === "Orders" && <Orders />}
        {page === "Ask Genie" && (
          <>
            <Chat preferences={preferences} openCart={() => open("cart")} />
            {!turns.length && (
              <Cuisines
                choose={(name) => {
                  choose(name);
                  go("Explore");
                  window.scrollTo(0, 0);
                }}
              />
            )}
          </>
        )}
        {page === "Explore" && (
          <Explore initial={cuisine} preferences={preferences} />
        )}
      </main>
      {panel === "cart" && (
        <Basket
          close={() => open("")}
          browse={() => {
            open("");
            go("Explore");
          }}
        />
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
        {offline && (
          <div role="alert" className="offline">
            You're offline. Reconnect to continue.
          </div>
        )}
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route element={<ProtectedRoute />}>
            <Route path="*" element={<App />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
createRoot(document.getElementById("root")!).render(<Root />);
