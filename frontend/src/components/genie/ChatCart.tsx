import { ShoppingBag, ChevronRight } from "lucide-react";
import { useCart } from "@/hooks/useCart";
export function ChatCart({ open }: { open: () => void }) {
  const { data: cart } = useCart();
  if (!cart?.items.length) return null;
  return (
    <button className="row chatBag" onClick={open} aria-live="polite">
      <ShoppingBag size={17} />
      <span className="flex-1 truncate text-left">
        {cart.items.map((i) => i.quantity + " × " + i.name).join(" · ")}
      </span>
      <strong>View cart · ₹{cart.total}</strong>
      <ChevronRight size={16} />
    </button>
  );
}
