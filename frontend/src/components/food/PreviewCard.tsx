import { Card } from "../ui/Controls";
import { Photo, imageFor } from "./Photo";
import { Banknote, Clock3, MapPin, Timer } from "lucide-react";
import type { Cart } from "@/types/commerce";
export function PreviewCard({
  cart,
  address,
  seconds,
  editAddress,
  editCart,
  locked,
  showPayment = true,
}: {
  cart: Cart;
  address: string;
  seconds?: number;
  editAddress: () => void;
  editCart: () => void;
  locked: boolean;
  showPayment?: boolean;
}) {
  return (
    <Card className="receipt stack">
      <div className="wrap between">
        <h2>{seconds === undefined ? "Order details" : "Order preview"}</h2>
        {seconds !== undefined && (
          <span className="previewClock row" role="timer">
            <Timer size={17} />
            {seconds > 0
              ? "Expires in " +
                Math.floor(seconds / 60) +
                ":" +
                String(seconds % 60).padStart(2, "0")
              : "Preview expired"}
          </span>
        )}
      </div>
      <div className="deliveryBlock">
        <MapPin size={21} />
        <div>
          <strong>Deliver to</strong>
          <p>{address}</p>
        </div>
        <button disabled={locked} className="textlink" onClick={editAddress}>
          Change
        </button>
      </div>
      <div className="row">
        <Clock3 size={19} />
        Estimated delivery in {cart.eta_minutes} min
      </div>
      {showPayment && (
        <div className="row">
          <Banknote size={19} />
          Cash on delivery
        </div>
      )}
      <div className="row between billHeading">
        <h3>Your items</h3>
        <button className="textlink" disabled={locked} onClick={editCart}>
          Edit cart
        </button>
      </div>
      {cart.items.map((i) => (
        <div className="row billItem" key={i.dish_id}>
          <Photo name={imageFor("", i.name)} />
          <div>
            <strong>
              {i.quantity} × {i.name}
            </strong>
            <p className="muted">₹{i.price} each</p>
          </div>
          <b>₹{i.price * i.quantity}</b>
        </div>
      ))}
      <div className="row between billHeading">
        <h2>Total</h2>
        <h2>₹{cart.total}</h2>
      </div>
    </Card>
  );
}
