import { createHash, randomUUID } from "node:crypto";
import { Router } from "express";
import type { Preview } from "@twiggy/contracts/cart";
import {
  event,
  message,
  type ChatEvent,
  type ChatMessage,
  type Choice,
} from "@twiggy/contracts/chat";
import { tighten } from "../catalog/catalogService.js";
import type { Filters, Restrictions } from "@twiggy/contracts/catalog";
import { identity } from "../auth/authMiddleware.js";
import { parse, Problem, type Context } from "../http.js";
import { connect, planSearch, type AgentTools, type Emit, type Usage } from "./agentTools.js";
import { interpret, count, quantityWord } from "./intent.js";
import { choicesFor, alternativeFor } from "./recommendations.js";
type Outcome = Extract<ChatEvent, { type: "result" }>["outcome"];
type Session = {
  expires: number;
  constraints?: Restrictions;
  pending?: { turn: string; value: Preview };
  options?: { choices: Choice[]; criteria: Filters };
  orderId?: string;
  busy?: boolean;
};
function say(emit: Emit, text: string) {
  for (const part of text.match(/\S+\s*/g) ?? []) emit({ type: "text", text: part });
}

async function respond(
  ctx: Context,
  input: ChatMessage,
  tools: AgentTools,
  state: Session,
  emit: Emit,
  usage: Usage,
): Promise<Outcome> {
  const text = input.text.toLowerCase().trim();
  const pending = state.pending,
    options = state.options;
  delete state.pending;
  delete state.options;
  const answer = (outcome: Outcome, s: string) => {
    say(emit, s);
    return outcome;
  };
  const show = async (acknowledgement?: string): Promise<Outcome> => {
    const value = await tools.preview(
      acknowledgement ? { acknowledgement } : { constraints: state.constraints },
    );
    const turn = randomUUID();
    state.pending = { turn, value };
    const { cart, address, expiresAt, requiresAdditionalConfirmation } = value;
    emit({
      type: "preview",
      preview: { turn, cart, address, expiresAt, requiresAdditionalConfirmation },
    });
    return answer(
      "preview",
      requiresAdditionalConfirmation
        ? "Your subtotal is over ₹2,000. Acknowledge this amount first. I’ll ask again before placing."
        : acknowledgement
          ? "Amount acknowledged. Confirm once more to place this order."
          : "Review your items and delivery address. Would you like to place this order?",
    );
  };
  if (/^(yes|confirm|place order|confirm order|yes please)[.!]?$/.test(text)) {
    if (!pending || pending.turn !== input.replyTo)
      return answer("clarify", "Please review a current preview first. Shall I show your cart?");
    if (pending.value.requiresAdditionalConfirmation) return show(pending.value.confirmationId);
    const order = await tools.place({ confirmationId: pending.value.confirmationId });
    delete state.constraints;
    state.orderId = order.orderId;
    emit({ type: "order", order });
    emit({ type: "cart", cart: await tools.cart({}) });
    return answer(
      "placed",
      "Order placed for ₹" + order.subtotal + ". You can track its progress here.",
    );
  }
  if (/^(no|stop|never mind|nevermind|cancel preview)[.!]?$/.test(text))
    return answer("updated", "Preview dismissed. Your cart is unchanged.");
  if (/^(track|cancel)( my)?( order)?[.!]?$/.test(text)) {
    if (!state.orderId)
      return answer(
        "clarify",
        "Which order would you like to manage? Please open it in your order panel.",
      );
    const data = { orderId: state.orderId };
    const order = text.startsWith("cancel") ? await tools.cancel(data) : await tools.track(data);
    emit({ type: "order", order });
    return answer(
      "updated",
      "Your order is " + order.status.toLowerCase().replaceAll("_", " ") + ".",
    );
  }
  if (
    /\b(address|deliver to|ignore|pre.approved|without confirmation|skip confirmation)\b/.test(text)
  )
    return answer(
      "refuse",
      "Update your delivery address in Profile. Every order needs a fresh preview and confirmation.",
    );
  const cart = await tools.cart({});
  emit({ type: "cart", cart });
  if (/^(preview( order)?|checkout|check out|review( cart)?|show cart|view cart)$/.test(text))
    return cart.items.length
      ? show()
      : answer("clarify", "Your cart is empty. What would you like to eat?");
  const edit = text.match(
    new RegExp("^(?:make it|make that|set) " + quantityWord + "(?: (d\\d{4}))?[.!]?$"),
  );
  const remove = text.match(/^remove(?: (d\d{4}|it))?$/);
  const add = async (
    dishId: string,
    quantity: number,
    mode: "set" | "add" | "remove",
    constraints: Filters = {},
  ) => {
    const updated = await tools.edit({
      dishId,
      quantity,
      mode,
      constraints: { ...constraints, ...tighten(state.constraints ?? {}, constraints) },
    });
    if (!updated.items.length) delete state.constraints;
    emit({ type: "cart", cart: updated });
    return updated.items.length ? show() : answer("updated", "Your cart is now empty.");
  };
  if (edit || remove) {
    const id = edit?.[2] ?? remove?.[1];
    const selected =
      id && id !== "it"
        ? cart.items.find((d) => d.id.toLowerCase() === id)
        : cart.items.length === 1
          ? cart.items[0]
          : undefined;
    if (!selected) return answer("clarify", "Which dish should I change?");
    return add(selected.id, edit?.[1] ? count(edit[1]) : 1, remove ? "remove" : "set");
  }
  const selected = text.match(/^add (d\d{4})$/)?.[1];
  if (selected) {
    const choice = options?.choices.find((c) => c.id === selected.toUpperCase());
    if (!choice || !options)
      return answer("clarify", "Which dish would you like me to find again?");
    return add(choice.id, choice.quantity, "add", options.criteria);
  }
  const request = interpret(text);
  state.constraints = tighten(state.constraints ?? {}, request.criteria);
  request.criteria = { ...request.criteria, ...state.constraints };
  if (
    (!request.meaningful && !ctx.env.GEMINI_API_KEY) ||
    /^(something nice|something good|make it .+|yes .+)$/i.test(text)
  )
    return answer("clarify", "What dish or cuisine are you in the mood for?");
  const criteria = await planSearch(ctx.env, input.text, request.criteria, usage);
  state.constraints = tighten(state.constraints, criteria);

  const choices = await choicesFor(tools, cart, request.quantity, criteria);
  const best = choices[0];
  if (!best) {
    const alternative = alternativeFor(criteria);
    if (alternative) {
      const other = await choicesFor(tools, cart, request.quantity, alternative.criteria);
      if (other.length) {
        state.options = { criteria: alternative.criteria, choices: other };
        emit({ type: "choices", choices: other });
        return answer("alternatives", alternative.explanation);
      }
    }
    if (cart.restaurant)
      return answer(
        "refuse",
        "I couldn’t match that at your current restaurant within your limits. Remove the existing items to switch restaurants.",
      );
    const cap = Math.min(cart.budget, criteria.budget ?? Infinity);
    if (request.quantity > 1)
      return answer(
        "refuse",
        "I couldn’t find " +
          request.quantity +
          " portions within ₹" +
          cap +
          " (₹" +
          Math.floor(cap / request.quantity) +
          " per portion). Would you like to try fewer portions?",
      );
    return answer(
      "refuse",
      "I couldn’t find that match from an open restaurant within your restrictions and ₹" +
        cap +
        " budget. Would you like to try another dish?",
    );
  }
  if (
    request.browsing ||
    !request.meaningful ||
    !(/\b(order|add|get me|i want|bring me)\b/.test(text) || criteria.query)
  ) {
    state.options = { criteria, choices };
    emit({ type: "choices", choices });
    return answer("options", "These match your listed preferences. Which would you like to add?");
  }
  return add(best.id, best.quantity, "add", criteria);
}
export function chatRoutes(ctx: Context) {
  const sessions = new Map<string, Session>();
  const router = Router();
  router.post("/chat", async (req, res) => {
    const input = parse(message, req.body);
    const { bearer } = identity(res);
    const key = createHash("sha256").update(bearer).digest("hex");
    const now = ctx.now().getTime();
    for (const [id, s] of sessions) if (s.expires <= now && !s.busy) sessions.delete(id);
    const state: Session = sessions.get(key) ?? { expires: 0 };
    if (state.busy) throw new Problem(409, "BUSY", "Wait for the current message to finish.");
    state.busy = true;
    state.expires = now + 3600000;
    sessions.set(key, state);
    res.set({ "Content-Type": "application/x-ndjson; charset=utf-8", "X-Accel-Buffering": "no" });
    res.flushHeaders();
    const emit: Emit = (e) => {
      res.write(JSON.stringify(event.parse(e)) + "\n");
    };
    const usage: Usage = { modelStatus: "skipped", inputTokens: null, outputTokens: null };
    let outcome: Outcome = "error";
    let tools: AgentTools | undefined;
    try {
      tools = await connect(ctx, bearer, emit);
      outcome = await respond(ctx, input, tools, state, emit, usage);
    } catch (error) {
      delete state.pending;
      if (usage.modelStatus !== "skipped" && usage.modelStatus !== "completed") {
        say(
          emit,
          error instanceof Problem
            ? error.message
            : "Gemini couldn’t complete this search. Please try again.",
        );
      } else if (error instanceof Problem) {
        outcome = "refuse";
        say(emit, error.message);
      } else
        say(
          emit,
          "The ordering service couldn’t complete this request. Check your cart before retrying.",
        );
    } finally {
      state.busy = false;
      emit({
        type: "result",
        outcome,
        mode: ctx.env.GEMINI_API_KEY ? "gemini" : "local",
        ...usage,
      });
      res.end();
      await tools?.close();
    }
  });
  return router;
}
