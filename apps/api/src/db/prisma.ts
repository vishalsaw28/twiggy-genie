import { PrismaClient } from "@prisma/client";
import { getEnvironment } from "../config/env.js";

export function createPrismaClient(): PrismaClient {
  const env = getEnvironment();
  const url = new URL(env.DATABASE_URL);
  if (env.deployed && !url.searchParams.has("connection_limit"))
    url.searchParams.set("connection_limit", "2");
  return new PrismaClient({ datasourceUrl: url.href });
}
