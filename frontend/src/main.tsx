import { createRoot } from "react-dom/client";
import { useState } from "react";
import {
  MapPin,
  ChevronDown,
  UserRound,
  Sparkles,
  Compass,
  ShoppingBag,
} from "lucide-react";
import { Cuisines, Explore } from "./components/restaurant/Explore";
import { Account } from "./components/Account";
import { Brand } from "./components/Brand";
import { Basket } from "./components/cart/Basket";
import { Chat } from "./components/chat/Chat";
import { loadChat, useSession, refreshCart } from "./stores/session";
import { restore, useAccount } from "./services/api";
import "@fontsource-variable/dm-sans";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./index.css";
void restore().then(() => {
  if (useAccount.getState().profile.user_id) {
    void refreshCart();
    void loadChat();
  }
});
function App() {
  const { ready, profile, email, setup, error } = useAccount();
  const [panel, open] = useState("");
  const [page, go] = useState("Ask Genie");
  const [cuisine, choose] = useState("");
  const { turns, cart } = useSession();
  const count = cart?.items.reduce((n, item) => n + item.quantity, 0) || 0;
  const preferences = () => open("profile");
  return (
    <>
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
            {["Ask Genie", "Explore"].map((name, i) => (
              <button
                className="row"
                key={name}
                aria-current={page === name ? "page" : undefined}
                onClick={() => {
                  choose("");
                  go(name);
                }}
              >
                {i === 0 ? <Sparkles size={17} /> : <Compass size={17} />}
                {name}
              </button>
            ))}
          </nav>
          <div className="spacer" />
          <button
            className="pill row signin"
            aria-label={email ? "Account" : "Sign in"}
            onClick={() => open(email ? "profile" : "login")}
          >
            <UserRound size={17} />
            {email ? "Account" : "Sign in"}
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
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {ready && page === "Ask Genie" && (
          <>
            <Chat preferences={preferences} />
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
        {ready && page === "Explore" && (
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
      {(panel === "profile" || panel === "login" || setup) && (
        <Account login={panel === "login"} close={() => open("")} />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
