import { createApp } from "./createApp.js";
import { getEnvironment } from "./config/env.js";
import { createPrismaClient } from "./db/prisma.js";
export const env = getEnvironment();
export const db = createPrismaClient();
export default createApp({ env, db, now: () => new Date() });
