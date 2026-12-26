"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ChevronRight,
  MapPin,
  LogOut,
  Sparkles,
  Utensils,
  UserRound,
  Flame,
  ShoppingBag,
  IceCreamBowl,
} from "lucide-react";
import type { Profile } from "@twiggy/contracts/auth";
import {
  cart as cartSchema,
  order as orderSchema,
  type Cart,
  type Order,
} from "@twiggy/contracts/cart";
import type { Choice, Review } from "@twiggy/contracts/chat";
import { api, stream } from "../../api";
import { Account } from "../../components/account";
import { CartPanel } from "../../components/cart-panel";
import { Brand } from "../../components/brand";
import { Button } from "../../components/ui/button";

type Session = { jwt: string; profile: Profile };
type Turn = { question: string; answer: string; trace: string[]; choices: Choice[] };
const prompts = [
  { icon: Utensils, label: "Lunch on a budget", text: "Find a lunch under ₹350" },
  { icon: Flame, label: "Something spicy", text: "Show me spicy food" },
  { icon: IceCreamBowl, label: "A sweet treat", text: "Find a dessert under ₹300" },
];
export default function Home({ demo }: { demo: boolean }) {
  const [session, setSession] = useState<Session | null>(null),
    [editing, setEditing] = useState(false);
  function ready(jwt: string, profile: Profile) {
    setSession({ jwt, profile });
    setEditing(false);
  }
  if (!session || editing)
    return (
      <Account demo={demo} session={session} onReady={ready} onClose={() => setEditing(false)} />
    );
  return <Chat session={session} logout={() => setSession(null)} edit={() => setEditing(true)} />;
}
function Chat({
  session: { jwt, profile },
  edit,
  logout,
}: {
  session: Session;
  edit: () => void;
  logout: () => void;
}) {
  const [turns, setTurns] = useState<Turn[]>([]),
    [busy, setBusy] = useState(false),
    [text, setText] = useState("");
  const [cart, setCart] = useState<Cart | null>(null),
    [review, setReview] = useState<Review | null>(null),
    [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    api(cartSchema, "cart", jwt)
      .then(setCart)
      .catch(() => setError("Cart unavailable. Try signing in again."));
  }, [jwt]);
  useEffect(() => {
    if (!order || ["CANCELLED", "DELIVERED"].includes(order.status)) return;
    let active = true;
    const timer = setInterval(() => {
      api(orderSchema, "orders/" + order.orderId, jwt)
        .then((value) => {
          if (active) setOrder(value);
        })
        .catch(() => setError("Tracking unavailable. Try again."));
    }, 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [order, jwt]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [turns]);
  async function send(question: string) {
    if (!question.trim() || busy) return;
    setError("");
    setBusy(true);
    setText("");
    setReview(null);
    const turn: Turn = { question, answer: "", trace: [], choices: [] };
    const display = () => setTurns([...turns, { ...turn, trace: [...turn.trace] }]);
    display();
    try {
      await stream(jwt, { text: question, ...(review && { replyTo: review.turn }) }, (e) => {
        switch (e.type) {
          case "text":
            turn.answer += e.text;
            break;
          case "trace":
            if (e.state === "calling") turn.trace.push(e.name);
            else turn.trace[turn.trace.length - 1] = e.name + (e.state === "done" ? " ✓" : " ×");
            break;
          case "choices":
            turn.choices = e.choices;
            break;
          case "cart":
            setCart(e.cart);
            break;
          case "order":
            setOrder(e.order);
            break;
          case "preview":
            setCart(e.preview.cart);
            setReview(e.preview);
            break;
        }
        display();
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not connect. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="shell">
      <header>
        <Brand />
        <div className="location">
          <MapPin size={17} />
          {profile.address.city}
        </div>
        <a className="cartLink" href="#cart" aria-label="View cart">
          <ShoppingBag size={20} />
          {cart?.items.length}
        </a>
        <Button variant="outline" onClick={edit} disabled={busy}>
          <UserRound size={16} />
          Profile
        </Button>
        <button onClick={logout} disabled={busy} aria-label="Sign out">
          <LogOut size={19} />
        </button>
      </header>
      <main className="workspace">
        <section className="chat">
          <div className="messages" aria-live="polite">
            {!turns.length && (
              <div className="welcome">
                <div className="star">
                  <Sparkles size={33} />
                </div>
                <h1>
                  What are you
                  <br />
                  <i>craving today?</i>
                </h1>
                <p>
                  {profile.diet.toUpperCase()} · ₹{profile.budget} budget
                  {profile.allergens.length ? " · Excluding " + profile.allergens.join(", ") : ""}
                </p>
                <div className="prompts">
                  {prompts.map(({ label, text, icon: Icon }) => (
                    <button key={text} onClick={() => send(text)}>
                      <Icon size={23} />
                      <span>{label}</span>
                      <ChevronRight size={17} />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {turns.map((t, index) => (
              <article key={index}>
                <div className="question">{t.question}</div>
                <strong className="flex gap-2 items-center">
                  <Sparkles size={17} />
                  Genie
                </strong>
                {t.trace.length > 0 && (
                  <details className="trace">
                    <summary>
                      {t.trace.length} tool calls · {t.trace.at(-1)?.replaceAll("_", " ")}
                    </summary>
                    {t.trace.map((entry, i) => (
                      <div key={i}>{entry}</div>
                    ))}
                  </details>
                )}
                <p>{t.answer || "Checking…"}</p>
                {t.choices.map((d) => (
                  <div key={d.id} className="choice">
                    <div>
                      <strong>
                        {d.quantity > 1 && d.quantity + " × "}
                        {d.name} · ₹{d.price * d.quantity}
                      </strong>
                      <small>
                        {d.restaurant} · {d.eta} min · {d.vegType} ·{" "}
                        {d.allergens.length ? d.allergens.join(", ") : "No allergens listed"}
                      </small>
                    </div>
                    <Button
                      variant="outline"
                      disabled={busy || index !== turns.length - 1}
                      onClick={() => send("add " + d.id)}
                    >
                      Add{d.quantity > 1 ? " " + d.quantity : ""}
                    </Button>
                  </div>
                ))}
              </article>
            ))}
            <div ref={end} />
          </div>
          {error && <p role="alert">{error}</p>}
          {review && (
            <a className="jump" href="#cart">
              Review ₹{review.cart.subtotal} order ↓
            </a>
          )}
          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              void send(text);
            }}
          >
            <input
              aria-label="Message Genie"
              placeholder="Ask Genie for a dish, cuisine or budget…"
              maxLength={600}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button aria-label="Send" disabled={!text.trim() || busy}>
              <ArrowUp size={22} />
            </button>
          </form>
        </section>
        <CartPanel cart={cart} order={order} review={review} busy={busy} send={send} />
      </main>
    </div>
  );
}
