import { createRoot } from "react-dom/client";
import { useState } from "react";
import { MapPin, ChevronDown, UserRound } from "lucide-react";
import { Account } from "./components/Account";
import { Brand } from "./components/Brand";
import { restore, useAccount } from "./services/api";
import "@fontsource-variable/dm-sans";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./index.css";
void restore();
function App() {
  const { ready, profile, email, setup, error } = useAccount();
  const [panel, open] = useState("");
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
          <button
            className="pill row signin"
            aria-label={email ? "Account" : "Sign in"}
            onClick={() => open(email ? "profile" : "login")}
          >
            <UserRound size={17} />
            {email ? "Account" : "Sign in"}
          </button>
        </div>
      </header>
      <main className="shell">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {ready && (
          <section className="welcome">
            <h1>
              What are you <em>craving?</em>
            </h1>
            <button className="cta" onClick={preferences}>
              Set meal preferences
            </button>
          </section>
        )}
      </main>
      {(panel || setup) && (
        <Account login={panel === "login"} close={() => open("")} />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
