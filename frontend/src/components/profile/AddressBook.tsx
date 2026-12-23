import { Suspense, lazy, useState } from "react";
import { MapPin, Plus } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addresses,
  changeAddress,
  type Saved,
  type Address,
} from "@/api/addresses";
import { useAddress } from "@/hooks/useAddress";
import { useProfile } from "@/hooks/useProfile";
import { refreshCart, useCartBusy } from "@/hooks/useCart";
import { startOver, useSession } from "@/stores/session";
import { Sheet } from "../ui/Sheet";
const AddressPicker = lazy(() =>
  import("../map/AddressPicker").then((m) => ({ default: m.AddressPicker })),
);
type Action =
  | { type: "save"; entry?: Saved }
  | { type: "remove" | "default"; entry: Saved };
function Editor({
  entry,
  save,
  busy,
}: {
  entry?: Saved;
  save: (address: Address) => void;
  busy: boolean;
}) {
  const { profile } = useProfile();
  const state = useAddress(entry ? { ...profile, ...entry } : undefined);
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy && state.complete) save(state.payload());
      }}
    >
      <Suspense fallback={<p>Loading map…</p>}>
        <AddressPicker state={state} />
      </Suspense>
      {entry?.is_default && state.city && state.city !== profile.city && (
        <p className="error">
          Changing your default city clears your cart and starts a new chat.
        </p>
      )}
      <button className="cta" disabled={busy || !state.complete}>
        Save address
      </button>
    </form>
  );
}
export function AddressBook() {
  const { profile, key } = useProfile();
  const client = useQueryClient();
  const listKey = ["addresses", profile.user_id];
  const list = useQuery({
    queryKey: listKey,
    queryFn: ({ signal }) => addresses(signal),
  });
  const [action, set] = useState<Action>();
  const [notice, report] = useState("");
  const cartBusy = useCartBusy(),
    sending = useSession((s) => s.busy);
  const mutation = useMutation({
    mutationFn: changeAddress,
    onSuccess: async (saved, request) => {
      if (saved) {
        client.setQueryData(key, saved);
        if (saved.city !== profile.city) startOver();
        await refreshCart();
      }
      await client.invalidateQueries({ queryKey: listKey });
      set(undefined);
      report(
        request.type === "remove"
          ? "Address removed."
          : request.type === "default"
            ? "Default address changed."
            : "Address saved.",
      );
    },
  });
  const busy = mutation.isPending || sending || cartBusy;
  function open(next: Action) {
    report("");
    mutation.reset();
    set(next);
  }
  return (
    <section className="receipt stack addressBook">
      <div className="wrap between">
        <h2 className="row">
          <MapPin />
          Saved addresses
        </h2>
        <button className="pill" onClick={() => open({ type: "save" })}>
          <Plus size={16} />
          Add address
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {list.isPending ? (
        <p>Loading addresses…</p>
      ) : list.error ? (
        <p role="alert">
          {list.error.message}{" "}
          <button className="textlink" onClick={() => void list.refetch()}>
            Retry
          </button>
        </p>
      ) : !list.data?.length ? (
        <p>No addresses saved.</p>
      ) : (
        list.data.map((entry) => (
          <article className="savedPin" key={entry.id}>
            <div className="row between">
              <strong>{entry.city}</strong>
              {entry.is_default && <span>Default</span>}
            </div>
            <p className="whitespace-pre-line">{entry.address}</p>
            <div className="wrap">
              <button
                className="textlink"
                onClick={() => open({ type: "save", entry })}
              >
                Edit
              </button>
              {!entry.is_default && (
                <>
                  <button
                    className="textlink"
                    onClick={() => open({ type: "default", entry })}
                  >
                    Make default
                  </button>
                  <button
                    className="textlink"
                    onClick={() => open({ type: "remove", entry })}
                  >
                    Remove
                  </button>
                </>
              )}
            </div>
          </article>
        ))
      )}
      {action && (
        <Sheet
          wide={action.type === "save"}
          dismissible={!mutation.isPending}
          close={() => set(undefined)}
          title={
            action.type === "save"
              ? action.entry
                ? "Edit address"
                : "Add address"
              : action.type === "default"
                ? "Change default address?"
                : "Remove address?"
          }
        >
          {action.type === "save" ? (
            <Editor
              entry={action.entry}
              busy={busy}
              save={(address) =>
                mutation.mutate({ type: "save", id: action.entry?.id, address })
              }
            />
          ) : (
            <div className="stack">
              <p className="whitespace-pre-line">{action.entry.address}</p>
              {action.type === "default" &&
                action.entry.city !== profile.city && (
                  <p className="error">
                    Switching to {action.entry.city} clears your cart and starts
                    a new chat.
                  </p>
                )}
              <button
                className="cta"
                disabled={busy}
                onClick={() =>
                  mutation.mutate({ type: action.type, id: action.entry.id })
                }
              >
                {action.type === "remove"
                  ? "Remove address"
                  : "Use this address"}
              </button>
            </div>
          )}
          {mutation.error && (
            <p role="alert" className="error mt-3">
              {mutation.error.message}
            </p>
          )}
        </Sheet>
      )}
    </section>
  );
}
