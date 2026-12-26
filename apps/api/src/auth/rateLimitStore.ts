import { createHmac } from "node:crypto";
import type { Store } from "express-rate-limit";
import type { Context } from "../http.js";

export function rateLimitStore(ctx: Context, prefix: string, windowMs: number): Store {
  const id = (ip: string) =>
    createHmac("sha256", ctx.env.JWT_SECRET)
      .update(prefix + ":" + ip)
      .digest("hex");
  const table = ctx.db.rateLimit;
  return {
    prefix,
    async increment(ip) {
      const now = ctx.now();
      const key = id(ip);
      const [, row] = await ctx.db.$transaction([
        table.deleteMany({ where: { resetAt: { lte: now } } }),
        table.upsert({
          where: { key },
          create: { key, hits: 1, resetAt: new Date(now.getTime() + windowMs) },
          update: { hits: { increment: 1 } },
        }),
      ]);
      return { totalHits: row.hits, resetTime: row.resetAt };
    },
    async decrement(ip) {
      await table.updateMany({
        where: { key: id(ip), hits: { gt: 0 } },
        data: { hits: { decrement: 1 } },
      });
    },
    async resetKey(ip) {
      await table.deleteMany({ where: { key: id(ip) } });
    },
  };
}
