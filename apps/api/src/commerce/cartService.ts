import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { cart, type mutation, amount } from "@twiggy/contracts/cart";
import { filters, restrictions } from "@twiggy/contracts/catalog";
import { checkDish, describe, isOpen, tighten } from "../catalog/catalogService.js";
import { readProfile } from "../auth/authService.js";
import { Problem, type Context } from "../http.js";
type Tx = Prisma.TransactionClient;

export function withOwner<T>(ctx: Context, userId: string, fn: (db: Tx) => Promise<T>) {
  // Serialize cart creation, edits, profile changes and checkout even before the first cart exists.
  return ctx.db.$transaction(
    async (db) => {
      await db.$queryRaw`SELECT "id" FROM "User" WHERE "id"=${userId} FOR UPDATE`;
      return fn(db);
    },
    // A second connection through localhost may take over two seconds before acquiring any lock.
    { maxWait: 5_000 },
  );
}

export async function current(db: Tx, ctx: Context, userId: string, validate: boolean) {
  const p = await readProfile(db, userId);
  const row = await db.cart.findFirst({
    where: { userId, status: "ACTIVE" },
    include: { restaurant: true, items: { include: { dish: true }, orderBy: { dishId: "asc" } } },
  });
  const rules = tighten(p, restrictions.parse(row?.restrictions ?? {}));
  const items = row
    ? row.items.map((item) => {
        const d = describe(item.dish, row.restaurant, p, ctx.env.TRAVEL_SPEED_KMH);
        if (validate) {
          if (!isOpen(row.restaurant, ctx.now()))
            throw new Problem(409, "CLOSED", "Restaurant is closed. Choose another restaurant.");
          if (row.restaurant.city !== p.address.city)
            throw new Problem(409, "CITY", "Choose a restaurant in your delivery city.");
          if (d.price !== item.unitPrice || d.name !== item.dishName)
            throw new Problem(409, "CHANGED", "Menu changed. Remove and add the dish again.");
          checkDish(d, row.restaurant, p, { ...filters.parse(item.filters), ...rules });
        }
        return { ...d, quantity: amount.parse(item.quantity) };
      })
    : [];
  const subtotal = items.reduce((sum, d) => sum + d.price * d.quantity, 0);
  if (validate && subtotal > rules.budget)
    throw new Problem(
      409,
      "BUDGET",
      "Subtotal exceeds your ₹" + rules.budget + " budget. Reduce quantity or remove an item.",
    );
  const view = cart.parse({
    restaurant: row ? { id: row.restaurant.id, name: row.restaurant.name } : null,
    items,
    version: row?.version ?? 0,
    subtotal,
    eta: Math.max(0, ...items.map((d) => d.eta)),
    budget: rules.budget,
  });
  return { view, id: row?.id, address: p.address };
}
export async function viewCart(ctx: Context, userId: string) {
  return (await withOwner(ctx, userId, (db) => current(db, ctx, userId, false))).view;
}
export async function changeCart(ctx: Context, userId: string, input: z.infer<typeof mutation>) {
  return withOwner(ctx, userId, async (db) => {
    const { dishId, mode = "add", constraints = {} } = input;
    const active = await db.cart.findFirst({
      where: { userId, status: "ACTIVE" },
      include: { items: true },
    });
    const previous = active?.items.find((i) => i.dishId === dishId);
    if (mode !== "add" && !previous) throw new Problem(404, "ITEM", "Dish is not in this cart.");
    if (mode === "remove" && active) {
      await db.cart.update({
        where: { id: active.id, userId },
        data: {
          version: { increment: 1 },
          ...(active.items.length === 1 && { status: "ABANDONED" }),
          items: { deleteMany: { dishId } },
        },
      });
      return (await current(db, ctx, userId, false)).view;
    }
    const dish = await db.dish.findUnique({ where: { id: dishId } });
    if (!dish) throw new Problem(404, "DISH", "Dish not found.");
    if (active && active.restaurantId !== dish.restaurantId)
      throw new Problem(
        409,
        "RESTAURANT",
        "Finish or empty this cart before switching restaurants.",
      );
    const quantity = input.quantity + (mode === "add" ? (previous?.quantity ?? 0) : 0);
    if (!amount.safeParse(quantity).success)
      throw new Problem(409, "QUANTITY", "Use 1 to 50 portions per dish.");
    const rules = tighten(restrictions.parse(active?.restrictions ?? {}), constraints);
    const next = {
      quantity,
      unitPrice: dish.price,
      dishName: dish.name,
      filters: previous?.filters ?? constraints,
    };
    if (previous) {
      const p = await readProfile(db, userId);
      const r = await db.restaurant.findUniqueOrThrow({ where: { id: dish.restaurantId } });
      checkDish(describe(dish, r, p, ctx.env.TRAVEL_SPEED_KMH), r, p, constraints);
    }
    if (active)
      await db.cart.update({
        where: { id: active.id, userId },
        data: {
          restrictions: rules,
          version: { increment: 1 },
          items: previous
            ? { update: { where: { id: previous.id }, data: next } }
            : { create: { ...next, dishId } },
        },
      });
    else
      await db.cart.create({
        data: {
          userId,
          restaurantId: dish.restaurantId,
          restrictions: rules,
          version: 1,
          items: { create: { ...next, dishId } },
        },
      });
    return (await current(db, ctx, userId, true)).view;
  });
}
