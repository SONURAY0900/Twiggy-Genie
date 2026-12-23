import { Link } from "react-router-dom";
import { Truck } from "lucide-react";
import { useOrderStream } from "@/hooks/useOrderStream";
import { human, terminal } from "@/api/tracking";
import type { Order } from "@/types/commerce";
export function ChatStatus({ order }: { order: Order }) {
  const { data, reconnecting } = useOrderStream(order.order_id);
  const status = data?.status ?? order.status;
  return (
    <Link className="row textlink mt-3" to={"/orders/" + order.order_id}>
      <Truck size={18} />
      {human(status)} ·{" "}
      {reconnecting
        ? "Reconnecting…"
        : terminal(status)
          ? "View receipt"
          : "Track order"}
    </Link>
  );
}
