import type { Details } from "@/api/tracking";
import { etaRange } from "./progress";
export function EtaCountdown({ order, now }: { order: Details; now: number }) {
  return (
    <div className="arrival">
      <small>Estimated arrival</small>
      <strong role="timer">{etaRange(order, now)}</strong>
    </div>
  );
}
