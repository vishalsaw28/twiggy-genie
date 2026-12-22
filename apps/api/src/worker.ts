import { getEnvironment } from "./config/env.js";
import { createPrismaClient } from "./db/prisma.js";
import { simulate } from "./orders/orderSimulator.js";
import { setTimeout } from "node:timers/promises";
const ctx = { db: createPrismaClient(), env: getEnvironment(), now: () => new Date() };
let running = true;
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => {
    running = false;
  });
while (running) {
  try {
    await simulate(ctx);
  } catch {
    console.error("Order worker failed. Retrying.");
  }
  await setTimeout(2000);
}
await ctx.db.$disconnect();
