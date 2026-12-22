import { Clock3, Minus, Plus, ShoppingBag, Trash2, MapPin } from "lucide-react";
import type { Cart, Order } from "@twiggy/contracts/cart";
import type { Review } from "@twiggy/contracts/chat";
import { Button } from "./ui/button";
export function CartPanel({
  cart,
  review,
  order,
  send,
  busy,
}: {
  cart: Cart | null;
  review: Review | null;
  order: Order | null;
  send: (msg: string) => void;
  busy: boolean;
}) {
  const lines = cart?.items ?? [];
  return (
    <aside className="cartPanel" id="cart">
      <div className="cartTitle">
        <ShoppingBag size={22} />
        <h2>Your cart</h2>
        <span>{lines.reduce((a, b) => a + b.quantity, 0)}</span>
      </div>
      {order && (
        <div className="ticket">
          <strong>Order · ₹{order.subtotal}</strong>
          <p>{order.status.replaceAll("_", " ")}</p>
          <small>{order.orderId}</small>
          {!["CANCELLED", "DELIVERED"].includes(order.status) && (
            <div className="row">
              <Button variant="outline" disabled={busy} onClick={() => send("track order")}>
                Track
              </Button>
              {order.status !== "OUT_FOR_DELIVERY" && (
                <Button variant="ghost" disabled={busy} onClick={() => send("cancel order")}>
                  Cancel order
                </Button>
              )}
            </div>
          )}
        </div>
      )}
      {!lines.length ? (
        <div className="empty">
          <ShoppingBag size={34} strokeWidth={1.6} />
          <h3>Room for something good</h3>
          <p>Ask Genie for a dish to start your cart.</p>
        </div>
      ) : (
        <>
          <h3>{cart?.restaurant?.name}</h3>
          <div className="meta">
            <Clock3 size={16} /> {cart?.eta} min · ₹{cart?.budget} budget
          </div>
          {lines.map((d) => (
            <div className="line" key={d.id}>
              <div className="flex justify-between gap-3">
                <strong>{d.name}</strong>
                <b>₹{d.price * d.quantity}</b>
              </div>
              <small>
                {d.vegType}
                {d.jainFriendly ? " · Jain" : ""} ·{" "}
                {d.allergens.length ? "Contains " + d.allergens.join(", ") : "No allergens listed"}
              </small>
              <div className="controls">
                <button
                  aria-label={"Remove " + d.name}
                  disabled={busy}
                  onClick={() =>
                    send(
                      d.quantity === 1 ? "remove " + d.id : "set " + (d.quantity - 1) + " " + d.id,
                    )
                  }
                >
                  {d.quantity === 1 ? <Trash2 size={14} /> : <Minus size={14} />}
                </button>
                {d.quantity}
                <button
                  aria-label={"Add another " + d.name}
                  disabled={busy || d.quantity >= 50}
                  onClick={() => send("set " + (d.quantity + 1) + " " + d.id)}
                >
                  <Plus size={14} />
                </button>
                <small>₹{d.price} each</small>
              </div>
            </div>
          ))}
          <div className="total">
            <strong>Subtotal</strong>
            <strong>₹{cart?.subtotal}</strong>
          </div>
          {review ? (
            <div className="ticket">
              <h3>
                {review.requiresAdditionalConfirmation
                  ? "Confirm high value"
                  : review.cart.subtotal > 2000
                    ? "Final confirmation"
                    : "Review your order"}
              </h3>
              <p>
                <MapPin size={15} /> {review.address.line1}, {review.address.city}
              </p>
              <small>Valid until {new Date(review.expiresAt).toLocaleTimeString("en-IN")}</small>
              <Button disabled={busy} onClick={() => send("yes")}>
                {review.requiresAdditionalConfirmation ? "Acknowledge" : "Place order"} · ₹
                {review.cart.subtotal}
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => send("no")}>
                Keep editing
              </Button>
            </div>
          ) : (
            <Button disabled={busy} onClick={() => send("preview")}>
              Review order
            </Button>
          )}
        </>
      )}
      <p className="safety">
        Allergen checks use listed ingredients. Kitchens may have cross-contact.
      </p>
    </aside>
  );
}
