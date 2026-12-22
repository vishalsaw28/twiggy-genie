import type { OrderStatus, Prisma } from "@prisma/client";
import { Problem, type Context } from "../http.js";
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
export async function simulate(ctx: Context) {
  const now = ctx.now();
  const due = await ctx.db.orderStatusEvent.findMany({
    where: { dueAt: { lte: now } },
    select: { order: { select: { id: true, userId: true } }, dueAt: true, status: true },
    take: 100,
    orderBy: { dueAt: "asc" },
  });
  for (const { order, status, dueAt } of due) {
    const target = next[status];
    if (!target || !dueAt) continue;
    try {
      await ctx.db.$transaction((db) =>
        advanceStatus(db, order.userId, order.id, status, target, dueAt),
      );
    } catch (e) {
      if (!(e instanceof Problem && e.code === "RACE")) throw e;
    }
  }
}
