import { amount, type Cart } from "@twiggy/contracts/cart";
import type { Filters } from "@twiggy/contracts/catalog";
import type { Choice } from "@twiggy/contracts/chat";
import type { AgentTools } from "./agentTools.js";

export async function choicesFor(
  tools: Pick<AgentTools, "search" | "menu">,
  cart: Cart,
  quantity: number,
  criteria: Filters,
) {
  const matches = await tools.search(criteria);
  const remaining = Math.min(cart.budget, criteria.budget ?? Infinity) - cart.subtotal;
  const choices: Choice[] = [];
  const seen = new Set<string>();
  for (const r of matches.restaurants) {
    if (cart.restaurant && r.id !== cart.restaurant.id) continue;
    if (r.fromPrice * quantity > remaining) continue;
    const menu = await tools.menu({ ...criteria, restaurantId: r.id });
    if (!menu.isOpen) continue;
    for (const d of menu.dishes) {
      if (d.price * quantity > remaining || seen.has(d.name)) continue;
      const existing = cart.items.find((item) => item.id === d.id)?.quantity ?? 0;
      if (!amount.safeParse(existing + quantity).success) continue;
      seen.add(d.name);
      choices.push({ ...d, quantity, restaurant: r.name, restaurantId: r.id });
      if (choices.length === 3) break;
    }
    if (choices.length) break;
  }
  return choices;
}

// Only change the dish or cuisine. An alternative always needs a fresh user selection.
export function alternativeFor(criteria: Filters) {
  if (criteria.restaurantName) return;
  const query = criteria.query?.toLowerCase();
  if (
    query &&
    /\bbiryani$/.test(query) &&
    (!criteria.cuisine || criteria.cuisine.toLowerCase() === "biryani")
  ) {
    const keyword = query.replace(/\bbiryani$/, "").trim() || "rice";
    return {
      criteria: { ...criteria, cuisine: undefined, query: keyword },
      explanation:
        "I couldn’t find that biryani within your limits. Would you like one of these other dishes instead?",
    };
  }
  if (criteria.cuisine?.toLowerCase() === "desserts" && (!query || /^desserts?$/.test(query))) {
    return {
      criteria: { ...criteria, query: undefined, cuisine: "Street Food" },
      explanation:
        "I couldn’t find a dessert within your limits. Would you like a savoury snack instead?",
    };
  }
}
