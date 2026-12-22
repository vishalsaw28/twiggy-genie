import { createApp } from "./app.js";
import { getEnvironment } from "./config/env.js";
import { createPrismaClient } from "./db/prisma.js";
const env = getEnvironment();
const db = createPrismaClient();
const server = createApp({ env, db, now: () => new Date() }).listen(env.API_PORT, () =>
  console.info("Twiggy API listening on port", env.API_PORT),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => server.close(() => void db.$disconnect()));
