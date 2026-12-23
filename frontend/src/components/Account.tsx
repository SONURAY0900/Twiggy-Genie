import { useState } from "react";
import { LocateFixed } from "lucide-react";
import { Sheet } from "./ui/Sheet";
import { problem } from "@/api/client";
import { cities, diets, saveProfile, type Profile } from "@/api/profile";
import { useAuth, signOut, queryClient } from "@/store/auth";
import { useProfile } from "@/hooks/useProfile";
export function Account({ close }: { close: () => void }) {
  const { profile, setup, key } = useProfile();
  const email = useAuth((s) => s.email);
  const [p, set] = useState(profile);
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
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
      const { city, address, budget, lat, lng, diet, allergens } = p;
      const saved = await saveProfile({
        city,
        address,
        budget,
        lat,
        lng,
        diet,
        allergens,
      });
      queryClient.setQueryData(key, saved);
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
      dismissible={!setup}
      title={setup ? "Set up your profile" : "Delivery & preferences"}
    >
      <form className="stack" onSubmit={save}>
        <p className="muted">{email}</p>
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
                  onChange={(e) => set({ ...p, [k]: Number(e.target.value) })}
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
              onChange={(e) => set({ ...p, budget: Number(e.target.value) })}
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
          Sign out
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Sheet>
  );
}
