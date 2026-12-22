import { useState } from "react";
import { LocateFixed } from "lucide-react";
import { Sheet } from "./ui/Sheet";
import {
  api,
  auth,
  cities,
  diets,
  problem,
  signOut,
  useAccount,
  type Profile,
} from "@/services/api";

export function Account({
  login,
  close,
}: {
  login: boolean;
  close: () => void;
}) {
  const { profile, setup, email } = useAccount();
  const [p, set] = useState(profile);
  const [creating, create] = useState(false);
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  const [verify, notice] = useState(false);
  function locate() {
    if (!navigator.geolocation)
      return report("Location unavailable. Enter your coordinates below.");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        set((old) => ({ ...old, lat: coords.latitude, lng: coords.longitude }));
        report("");
      },
      () => report("Location unavailable. Enter your coordinates below."),
      { timeout: 10000 },
    );
  }
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    wait(true);
    report("");
    try {
      if (login) {
        if (!auth) throw new Error("Sign-in is unavailable. Try guest mode.");
        const form = new FormData(e.currentTarget);
        const values = {
          email: String(form.get("email")),
          password: String(form.get("password")),
        };
        const result = creating
          ? await auth.signUp(values)
          : await auth.signInWithPassword(values);
        if (result.error) throw result.error;
        if (!result.data.session) {
          notice(true);
          return;
        }
        sessionStorage.removeItem("guest");
        sessionStorage.removeItem("conversation");
        location.assign("/");
        return;
      }
      const { city, address, budget, lat, lng, diet, allergens } = p;
      const saved = await api<Profile>("/profile", "PUT", {
        city,
        address,
        budget,
        lat,
        lng,
        diet,
        allergens,
      });
      useAccount.setState({ profile: saved, setup: false, error: "" });
      close();
    } catch (err) {
      report(problem(err));
    } finally {
      wait(false);
    }
  }
  return (
    <Sheet
      close={close}
      title={
        login
          ? creating
            ? "Create account"
            : "Welcome back"
          : setup
            ? "Set up your profile"
            : "Delivery & preferences"
      }
    >
      <form onSubmit={save} className="stack">
        {login ? (
          <>
            <p className="muted">
              Your guest cart and orders stay separate from your account.
            </p>
            <label>
              Email
              <input name="email" type="email" autoComplete="email" required />
            </label>
            <label>
              Password
              <input
                type="password"
                autoComplete={creating ? "new-password" : "current-password"}
                minLength={6}
                name="password"
                required
              />
            </label>
            {verify && (
              <p role="status">
                Check your email to confirm your account before signing in.
              </p>
            )}
            <button className="cta" disabled={busy}>
              {creating ? "Create account" : "Sign in"}
            </button>
            <button
              className="textlink"
              type="button"
              onClick={() => {
                create(!creating);
                notice(false);
                report("");
              }}
            >
              {creating
                ? "Already registered? Sign in"
                : "New here? Create account"}
            </button>
          </>
        ) : (
          <>
            <p className="muted">{email || "Guest session · This tab only"}</p>
            <label>
              Delivery city
              <select
                value={p.city}
                onChange={(e) => {
                  const city = e.target.value;
                  set({
                    ...p,
                    city,
                    address: city + " city centre",
                    lat: cities[city][0],
                    lng: cities[city][1],
                  });
                }}
              >
                {Object.keys(cities).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Delivery address
              <input
                required
                maxLength={500}
                value={p.address}
                onChange={(e) => set({ ...p, address: e.target.value })}
              />
            </label>
            <details>
              <summary>Delivery coordinates</summary>
              <p className="muted my-2">
                ETAs use city-centre coordinates until updated.
              </p>
              <button type="button" className="row textlink" onClick={locate}>
                <LocateFixed size={16} />
                Use current location
              </button>
              <div className="pair mt-2">
                {(["lat", "lng"] as const).map((k) => (
                  <label key={k}>
                    {k === "lat" ? "Latitude" : "Longitude"}
                    <input
                      required
                      type="number"
                      value={p[k]}
                      step="any"
                      onChange={(e) =>
                        set({ ...p, [k]: Number(e.target.value) })
                      }
                    />
                  </label>
                ))}
              </div>
            </details>
            <div className="pair">
              <label>
                Diet
                <select
                  value={p.diet}
                  onChange={(e) =>
                    set({ ...p, diet: e.target.value as Profile["diet"] })
                  }
                >
                  {Object.entries(diets).map(([v, n]) => (
                    <option key={v} value={v}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Budget (₹)
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  required
                  value={p.budget || ""}
                  onChange={(e) =>
                    set({ ...p, budget: Number(e.target.value) })
                  }
                />
              </label>
            </div>
            <fieldset>
              <legend className="mb-2">Allergens to exclude</legend>
              <div className="wrap">
                {[
                  "peanut",
                  "tree_nut",
                  "dairy",
                  "gluten",
                  "egg",
                  "soy",
                  "shellfish",
                ].map((a) => (
                  <button
                    type="button"
                    key={a}
                    className="pill capitalize"
                    aria-pressed={p.allergens.includes(a)}
                    onClick={() =>
                      set({
                        ...p,
                        allergens: p.allergens.includes(a)
                          ? p.allergens.filter((v) => v !== a)
                          : [...p.allergens, a],
                      })
                    }
                  >
                    {a.replace("_", " ")}
                  </button>
                ))}
              </div>
            </fieldset>
            <button className="cta" disabled={busy}>
              Save preferences
            </button>
            <button
              type="button"
              className="textlink"
              onClick={() => void signOut()}
            >
              {email ? "Sign out" : "Reset guest session"}
            </button>
          </>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Sheet>
  );
}
