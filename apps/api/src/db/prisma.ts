import { PrismaClient } from "@prisma/client";
import { getEnvironment } from "../config/env.js";

export function createPrismaClient(): PrismaClient {
  getEnvironment();
  return new PrismaClient();
}
