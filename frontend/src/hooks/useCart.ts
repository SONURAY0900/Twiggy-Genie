import { useQuery, useIsMutating } from "@tanstack/react-query";
import { fetchCart } from "@/api/cart";
import { queryClient, useAuth } from "@/store/auth";
import type { Cart } from "@/types/commerce";
const key = () => ["cart", useAuth.getState().id];
export function useCart() {
  const id = useAuth((s) => s.id);
  return useQuery({
    queryKey: ["cart", id],
    queryFn: ({ signal }) => fetchCart(signal),
    enabled: !!id,
  });
}
export function refreshCart() {
  return queryClient.invalidateQueries({ queryKey: key() });
}
export function updateCart(cart: Cart) {
  const queryKey = key();
  void queryClient.cancelQueries({ queryKey });
  queryClient.setQueryData<Cart>(queryKey, (previous) =>
    previous && previous.version > cart.version ? previous : cart,
  );
}

export const cartMutation = ["cart", "write"] as const;
export function useCartBusy() {
  return useIsMutating({ mutationKey: cartMutation }) > 0;
}
