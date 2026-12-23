import { refreshCart } from "@/hooks/useCart";
import { lazy, Suspense, useState } from "react";
import { useAddress } from "@/hooks/useAddress";
import { startOver, useSession } from "@/stores/session";
import { Sheet } from "./ui/Sheet";
import { problem } from "@/api/client";
import { diets, saveProfile, type Profile } from "@/api/profile";
import { useAuth, signOut, queryClient } from "@/store/auth";
import { useProfile } from "@/hooks/useProfile";
const AddressPicker = lazy(() =>
  import("./map/AddressPicker").then((m) => ({ default: m.AddressPicker })),
);
export function Account({ close }: { close: () => void }) {
  const { profile, key } = useProfile();
  const email = useAuth((s) => s.email);
  const [p, set] = useState(profile);
  const [busy, wait] = useState(false);
  const [error, report] = useState("");

  const [editing, toggle] = useState(false);
  const delivery = useAddress(profile);
  const sending = useSession((s) => s.busy);
  const changedCity =
    editing && delivery.city && delivery.city !== profile.city;
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || sending) return;
    wait(true);
    report("");
    try {
      const { budget, diet, allergens } = p;
      const { city, address, lat, lng } = editing ? delivery.payload() : p;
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
      void queryClient.invalidateQueries({
        queryKey: ["addresses", profile.user_id],
      });
      if (changedCity) startOver();
      void refreshCart();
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
      wide={editing}
      dismissible={!busy}
      title="Delivery & preferences"
    >
      <form className="stack" onSubmit={save}>
        <p className="muted">{email}</p>

        {editing ? (
          <Suspense fallback={<p role="status">Loading map…</p>}>
            <AddressPicker state={delivery} />
          </Suspense>
        ) : (
          <div>
            <p className="whitespace-pre-line">{profile.address}</p>
            <button
              type="button"
              className="textlink"
              onClick={() => toggle(true)}
            >
              Change address
            </button>
          </div>
        )}
        {changedCity && (
          <p role="status" className="error">
            Switching to {delivery.city} clears your cart and starts a new chat
            when you save.
          </p>
        )}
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
        <button
          className="cta"
          disabled={busy || sending || (editing && !delivery.complete)}
        >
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
