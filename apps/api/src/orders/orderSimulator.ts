import type { OrderStatus, Prisma } from "@prisma/client";
import { Problem, type Context } from "../http.js";
import { withOwner } from "../commerce/cartService.js";
const next: Partial<Record<OrderStatus, OrderStatus>> = {
  PLACED: "ACCEPTED",
  ACCEPTED: "PREPARING",
  PREPARING: "OUT_FOR_DELIVERY",
  OUT_FOR_DELIVERY: "DELIVERED",
};
export async function advanceStatus(
  db: Prisma.TransactionClient,
  userId: string,
  orderId: string,
  from: OrderStatus,
  to: OrderStatus,
  now: Date,
) {
  const cancelling = to === "CANCELLED" && ["PLACED", "ACCEPTED", "PREPARING"].includes(from);
  if (!cancelling && next[from] !== to)
    throw new Problem(
      409,
      "TRANSITION",
      "This order cannot change status or be cancelled after dispatch.",
    );
  const result = await db.order.updateMany({
    where: { userId, id: orderId, status: from },
    data: { status: to },
  });
  if (!result.count) throw new Problem(409, "RACE", "Order status changed. Refresh your order.");
  await db.orderStatusEvent.updateMany({
    where: { orderId, order: { userId }, status: from },
    data: { dueAt: null },
  });
  await db.order.update({
    where: { userId, id: orderId },
    data: {
      statusEvents: {
        create: {
          status: to,
          createdAt: now,
          dueAt: next[to] ? new Date(now.getTime() + 30000) : null,
        },
      },
    },
  });
}
// A serverless deployment may have no polling worker between placement and the next read.
export async function catchUp(
  db: Prisma.TransactionClient,
  userId: string,
  orderId: string,
  now: Date,
) {
  for (let i = 0; i < Object.keys(next).length; i++) {
    const event = await db.orderStatusEvent.findFirst({
      where: { orderId, order: { userId }, dueAt: { lte: now } },
      select: { status: true, dueAt: true },
    });
    if (!event?.dueAt) return;
    const target = next[event.status];
    if (!target) return;
    await advanceStatus(db, userId, orderId, event.status, target, event.dueAt);
  }
}
export async function simulate(ctx: Context) {
  const now = ctx.now();
  const due = await ctx.db.orderStatusEvent.findMany({
    where: { dueAt: { lte: now } },
    select: { order: { select: { id: true, userId: true } } },
    take: 100,
    orderBy: { dueAt: "asc" },
  });
  for (const { order } of due) {
    await withOwner(ctx, order.userId, (db) => catchUp(db, order.userId, order.id, now));
  }
}
