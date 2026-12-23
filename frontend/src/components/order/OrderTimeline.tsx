import { Check, X } from "lucide-react";
import { date, human, type Details } from "@/api/tracking";
const stages = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];
export function OrderTimeline({ order }: { order: Details }) {
  const cancelled = order.status === "CANCELLED";
  const steps = cancelled
    ? (order.history?.map((h) => h.status) ?? ["PLACED", "CANCELLED"])
    : stages;
  return (
    <ol className="milestones" aria-label="Delivery progress">
      {steps.map((stage, i) => {
        const time = order.history?.find(
          (h) => h.status === stage,
        )?.occurred_at;
        const done = cancelled || i <= stages.indexOf(order.status);
        return (
          <li
            key={stage}
            className={done ? "reached" : ""}
            aria-current={stage === order.status ? "step" : undefined}
          >
            <span>
              {stage === "CANCELLED" ? (
                <X size={15} />
              ) : done ? (
                <Check size={15} />
              ) : null}
            </span>
            <div>
              {human(stage)}
              {time && <small className="block">{date(time)}</small>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
