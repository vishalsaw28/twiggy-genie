import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const apiDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const prismaCli = resolve(apiDirectory, "node_modules/prisma/build/index.js");
const runDatabaseIntegration = process.env.RUN_DATABASE_INTEGRATION === "true";
const databaseSuite = runDatabaseIntegration ? describe : describe.skip;

databaseSuite("database migration and catalog seed", () => {
  let admin: PrismaClient | undefined;
  let database: PrismaClient | undefined;
  let schemaName: string | undefined;
  let isolatedDatabaseUrl: string | undefined;

  beforeAll(async () => {
    const configuredUrl = process.env.MILESTONE2_TEST_DATABASE_URL;
    if (!configuredUrl) {
      throw new Error("MILESTONE2_TEST_DATABASE_URL is required for database integration tests.");
    }

    const adminUrl = new URL(configuredUrl);
    adminUrl.searchParams.delete("schema");
    const testUrl = new URL(configuredUrl);
    schemaName = `m2_${process.pid}_${randomBytes(6).toString("hex")}`;
    testUrl.searchParams.set("schema", schemaName);
    isolatedDatabaseUrl = testUrl.toString();

    admin = new PrismaClient({ datasourceUrl: adminUrl.toString() });
    await admin.$connect();
    await admin.$executeRawUnsafe(`CREATE SCHEMA "${schemaName}"`);
    database = new PrismaClient({ datasourceUrl: isolatedDatabaseUrl });
  }, 30_000);

  afterAll(async () => {
    await database?.$disconnect();
    if (admin && schemaName) {
      await admin.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`);
      await admin.$disconnect();
    }
  }, 30_000);

  it("migrates an empty schema, seeds idempotently, and recovers after schema rollback", async () => {
    if (!database || !admin || !schemaName || !isolatedDatabaseUrl) {
      throw new Error("Database integration setup did not complete.");
    }

    applyMigrations(isolatedDatabaseUrl);
    await seedCatalog(isolatedDatabaseUrl);
    await seedCatalog(isolatedDatabaseUrl);
    await expectCatalog(database);

    await database.$disconnect();
    await admin.$executeRawUnsafe(`DROP SCHEMA "${schemaName}" CASCADE`);
    await admin.$executeRawUnsafe(`CREATE SCHEMA "${schemaName}"`);
    database = new PrismaClient({ datasourceUrl: isolatedDatabaseUrl });

    applyMigrations(isolatedDatabaseUrl);
    await seedCatalog(isolatedDatabaseUrl);
    await expectCatalog(database);
  }, 300_000);
});

function applyMigrations(databaseUrl: string): void {
  runPrisma(databaseUrl, "migrate", "deploy");
}

async function seedCatalog(databaseUrl: string): Promise<void> {
  runPrisma(databaseUrl, "db", "seed");
}

function runPrisma(databaseUrl: string, ...args: string[]): void {
  execFileSync(process.execPath, [prismaCli, ...args], {
    cwd: apiDirectory,
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      JWT_SECRET: "milestone2-integration-test-secret-not-used",
    },
    stdio: "inherit",
  });
}

async function expectCatalog(database: PrismaClient): Promise<void> {
  const [restaurantCount, dishCount, dishCounts, firstRestaurant, firstDish] = await Promise.all([
    database.restaurant.count(),
    database.dish.count(),
    database.dish.groupBy({ by: ["restaurantId"], _count: { _all: true } }),
    database.restaurant.findUnique({ where: { id: "R001" } }),
    database.dish.findUnique({ where: { id: "D0001" } }),
  ]);

  expect(restaurantCount).toBe(120);
  expect(dishCount).toBe(3000);
  expect(dishCounts).toHaveLength(120);
  expect(dishCounts.every(({ _count }) => _count._all === 25)).toBe(true);
  expect(firstRestaurant).not.toBeNull();
  expect(firstDish).not.toBeNull();
}
