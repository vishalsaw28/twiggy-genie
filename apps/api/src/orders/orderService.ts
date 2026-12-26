import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { preview, order } from "@twiggy/contracts/cart";
import { restrictions, type Restrictions } from "@twiggy/contracts/catalog";
import { tighten } from "../catalog/catalogService.js";
import { current, withOwner } from "../commerce/cartService.js";
import { Problem, type Context } from "../http.js";
import { advanceStatus, catchUp } from "./orderSimulator.js";

const digest = (text: string) => createHash("sha256").update(text).digest("hex");
const invalid = () =>
  new Problem(
    409,
    "CONFIRMATION",
    "Confirmation is expired, invalid or already used. Preview again.",
  );

async function snapshot(ctx: Context, db: Prisma.TransactionClient, userId: string) {
  const { id, view, address } = await current(db, ctx, userId, true);
  if (!id || !view.restaurant || !view.items.length)
    throw new Problem(409, "EMPTY", "Add a dish before previewing.");
  const binding = {
    userId,
    cartId: id,
    cartVersion: view.version,
    cartSnapshotHash: digest(JSON.stringify({ view, address })),
  };
  return { binding, view, address, restaurantId: view.restaurant.id };
}
export function previewOrder(
  ctx: Context,
  userId: string,
  {
    acknowledgement,
    constraints,
  }: { acknowledgement?: string | undefined; constraints?: Restrictions | undefined },
) {
  return withOwner(ctx, userId, async (db) => {
    if (constraints) {
      if (acknowledgement) throw invalid();
      const active = await db.cart.findFirst({ where: { userId, status: "ACTIVE" } });
      if (active) {
        const rules = tighten(restrictions.parse(active.restrictions), constraints);
        await db.cart.update({
          where: { userId, id: active.id },
          data: { restrictions: rules, version: { increment: 1 } },
        });
      }
    }
    const { binding, view, address } = await snapshot(ctx, db, userId);
    const now = ctx.now();
    if (acknowledgement) {
      const claimed = await db.orderConfirmation.updateMany({
        where: {
          ...binding,
          tokenHash: digest(acknowledgement),
          status: "AWAITING_HIGH_VALUE_ACK",
          expiresAt: { gt: now },
        },
        data: { status: "CONSUMED", consumedAt: now },
      });
      if (!claimed.count || view.subtotal <= 2000) throw invalid();
    }
    const requiresAdditionalConfirmation = view.subtotal > 2000 && !acknowledgement;
    const confirmationId = randomBytes(32).toString("base64url");
    const expiresAt = new Date(now.getTime() + 300000);
    await db.orderConfirmation.updateMany({
      where: {
        userId,
        cartId: binding.cartId,
        status: { in: ["READY", "AWAITING_HIGH_VALUE_ACK"] },
      },
      data: { status: "EXPIRED" },
    });
    await db.orderConfirmation.create({
      data: {
        ...binding,
        createdAt: now,
        expiresAt,
        tokenHash: digest(confirmationId),
        status: requiresAdditionalConfirmation ? "AWAITING_HIGH_VALUE_ACK" : "READY",
      },
    });
    return preview.parse({
      cart: view,
      address,
      requiresAdditionalConfirmation,
      confirmationId,
      expiresAt: expiresAt.toISOString(),
    });
  });
}
export function placeOrder(ctx: Context, userId: string, confirmationId: string) {
  return withOwner(ctx, userId, async (db) => {
    const tokenHash = digest(confirmationId);
    const pending = await db.orderConfirmation.findFirst({
      where: { userId, tokenHash, status: "READY" },
    });
    if (!pending) throw invalid();
    const { binding, view, address, restaurantId } = await snapshot(ctx, db, userId);
    const now = ctx.now();
    const claimed = await db.orderConfirmation.updateMany({
      where: { ...binding, tokenHash, status: "READY", expiresAt: { gt: now } },
      data: { status: "CONSUMED", consumedAt: now },
    });
    if (claimed.count !== 1) throw invalid();
    const created = await db.order.create({
      data: {
        userId,
        restaurantId,
        deliveryAddress: address,
        subtotal: view.subtotal,
        createdAt: now,
        items: {
          create: view.items.map((d) => ({
            dishId: d.id,
            dishName: d.name,
            unitPrice: d.price,
            quantity: d.quantity,
          })),
        },
        statusEvents: {
          create: { status: "PLACED", createdAt: now, dueAt: new Date(now.getTime() + 30000) },
        },
      },
    });
    await db.orderConfirmation.update({
      where: { id: pending.id, userId },
      data: { orderId: created.id },
    });
    await db.cart.update({
      where: { id: binding.cartId, userId, version: view.version, status: "ACTIVE" },
      data: { status: "CHECKED_OUT" },
    });
    return readOrder(db, userId, created.id);
  });
}
async function readOrder(db: Prisma.TransactionClient, userId: string, orderId: string) {
  const row = await db.order.findFirst({
    where: { id: orderId, userId },
    include: {
      items: { select: { dishId: true, dishName: true, unitPrice: true, quantity: true } },
      statusEvents: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!row) throw new Problem(404, "ORDER", "Order not found.");
  return order.parse({
    orderId,
    status: row.status,
    subtotal: row.subtotal,
    restaurantId: row.restaurantId,
    items: row.items,
    history: row.statusEvents.map((e) => ({ status: e.status, at: e.createdAt.toISOString() })),
  });
}
export function track(ctx: Context, userId: string, orderId: string) {
  return withOwner(ctx, userId, async (db) => {
    await catchUp(db, userId, orderId, ctx.now());
    return readOrder(db, userId, orderId);
  });
}
export async function cancel(ctx: Context, userId: string, orderId: string) {
  const result = await withOwner(ctx, userId, async (db) => {
    const now = ctx.now();
    await catchUp(db, userId, orderId, now);
    const original = await readOrder(db, userId, orderId);
    if (original.status === "CANCELLED") return original;
    if (original.status === "OUT_FOR_DELIVERY" || original.status === "DELIVERED") return null;
    await advanceStatus(db, userId, orderId, original.status, "CANCELLED", now);
    return readOrder(db, userId, orderId);
  });
  if (!result)
    throw new Problem(409, "TRANSITION", "This order cannot be cancelled after dispatch.");
  return result;
}
