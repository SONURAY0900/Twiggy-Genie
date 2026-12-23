import { useEffect, useState } from "react";
import { Link, useSearchParams, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { browseParams, menu, type MenuDish } from "@/api/restaurants";
import { changeCart } from "@/api/cart";
import {
  useCartBusy,
  cartMutation,
  useCart,
  refreshCart,
  updateCart,
} from "@/hooks/useCart";
import { useProfile } from "@/hooks/useProfile";
import { useSession } from "@/stores/session";
import { DishCard } from "@/components/food/DishCard";
import { CuisineArt } from "@/components/food/RestaurantCard";
import { ResultsState } from "@/components/food/ResultsState";
import { Sheet } from "@/components/ui/Sheet";
export function Restaurant() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { profile } = useProfile();
  const filters = browseParams(params);
  const query = params.has("full") ? "browse=true" : filters;
  const back = new URLSearchParams(params);
  back.delete("full");
  const { data, error, refetch } = useQuery({
    queryKey: ["menu", profile, id, query],
    queryFn: ({ signal }) => menu(id, query, signal),
  });
  const { data: cart, error: cartError } = useCart();
  const chatBusy = useSession((s) => s.busy);
  const [switchTo, ask] = useState<{ dish: MenuDish; version: number }>();
  const [notice, notify] = useState("");
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id, query]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(""), 2400);
    return () => clearTimeout(timer);
  }, [notice]);
  const edit = useMutation({
    mutationKey: cartMutation,
    mutationFn: changeCart,
    onSuccess: (next) => {
      updateCart(next);
      notify(
        next.items.length ? "Cart updated · ₹" + next.total : "Cart emptied",
      );
    },
    onError: () => refreshCart(),
    onSettled: () => ask(undefined),
  });
  const busy = useCartBusy() || chatBusy || !cart || !!cartError;
  function change(dish: MenuDish, quantity: number, current: number) {
    if (!cart || busy) return;
    if (cart.restaurant_id && cart.restaurant_id !== id) {
      ask({ dish, version: cart.version });
      return;
    }
    edit.mutate({ dish: dish.id, quantity, add: !current });
  }
  return (
    <section className="market">
      <Link
        className="row textlink w-fit mb-5"
        to={{ pathname: "/", search: back.toString() }}
      >
        <ArrowLeft size={17} />
        Back to restaurants
      </Link>
      {error || !data ? (
        <ResultsState error={error} retry={() => void refetch()} />
      ) : (
        <>
          <div className="menuHero">
            <CuisineArt name={data.cuisine} />
            <div>
              <h1>{data.name}</h1>
              <p>
                {data.cuisine} · {data.city} · {"₹".repeat(data.price_band)}
              </p>
              <p className="muted">
                ★ {data.rating} · {data.is_open ? "Open" : "Closed"} ·{" "}
                {data.open_hours}
              </p>
            </div>
          </div>
          <div className="wrap between my-6">
            <h2>
              {query === "browse=true" ? "Full menu" : "Matching dishes"} (
              {data.dishes.length})
            </h2>
            {filters !== "browse=true" && (
              <button
                className="pill"
                onClick={() => {
                  if (!params.has("full")) back.set("full", "1");
                  setParams(back);
                }}
              >
                {params.has("full") ? "Show matches" : "View full menu"}
              </button>
            )}
          </div>
          {cartError && (
            <ResultsState error={cartError} retry={() => void refreshCart()} />
          )}
          {edit.error && (
            <div role="alert" className="menuProblem">
              {edit.error.message}{" "}
              <button
                className="textlink"
                onClick={() => {
                  edit.reset();
                  void refreshCart();
                  void refetch();
                }}
              >
                Refresh menu and cart
              </button>
            </div>
          )}
          {!data.dishes.length && (
            <p>No dishes available for this selection.</p>
          )}
          <div className="listings">
            {data.dishes.map((dish) => {
              const quantity =
                cart?.items.find((i) => i.dish_id === dish.id)?.quantity ?? 0;
              return (
                <DishCard
                  key={dish.id}
                  dish={dish}
                  quantity={quantity}
                  busy={busy}
                  change={(n) => change(dish, n, quantity)}
                />
              );
            })}
          </div>
          {switchTo && (
            <Sheet
              title="Replace your cart?"
              dismissible={!edit.isPending}
              close={() => ask(undefined)}
            >
              <div className="stack">
                <p>
                  Your cart contains items from another restaurant. Replace them
                  with one {switchTo.dish.name} from {data.name}?
                </p>
                <p className="muted">
                  {cart?.items
                    .map((i) => i.quantity + " × " + i.name)
                    .join(", ")}{" "}
                  · ₹{cart?.total}
                </p>
                <button
                  className="pill"
                  disabled={edit.isPending}
                  onClick={() => ask(undefined)}
                >
                  Keep my cart
                </button>
                <button
                  className="cta"
                  disabled={busy}
                  onClick={() =>
                    edit.mutate({
                      dish: switchTo.dish.id,
                      quantity: 1,
                      replaceVersion: switchTo.version,
                    })
                  }
                >
                  Replace cart · ₹{switchTo.dish.price}
                </button>
              </div>
            </Sheet>
          )}
          {notice && (
            <div role="status" className="cartToast">
              {notice}
            </div>
          )}
        </>
      )}
    </section>
  );
}
