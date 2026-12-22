import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getEnvironment } from "../src/config/env.js";

const testDatabaseUrl = process.env.MILESTONE2_TEST_DATABASE_URL;
if (!testDatabaseUrl) {
  throw new Error(
    "Set MILESTONE2_TEST_DATABASE_URL to a disposable twiggy_m2_test PostgreSQL database.",
  );
}

const parsedDatabaseUrl = new URL(testDatabaseUrl);
const databaseName = decodeURIComponent(parsedDatabaseUrl.pathname.replace(/^\/+/, ""));
if (!["postgres:", "postgresql:"].includes(parsedDatabaseUrl.protocol)) {
  throw new Error("MILESTONE2_TEST_DATABASE_URL must use the PostgreSQL protocol.");
}
if (databaseName !== "twiggy_m2_test") {
  throw new Error("The integration test only runs against the dedicated twiggy_m2_test database.");
}

const apiDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const vitestCli = resolve(apiDirectory, "../../node_modules/vitest/vitest.mjs");

const mode = process.argv[2];
const schema = "test_" + randomBytes(10).toString("hex");
parsedDatabaseUrl.searchParams.set("schema", schema);
const env = {
  ...process.env,
  DATABASE_URL: parsedDatabaseUrl.href,
  JWT_SECRET: randomBytes(32).toString("hex"),
  RUN_DATABASE_INTEGRATION: String(mode === undefined),
  RUN_SERVICES: "true",
  GEMINI_API_KEY: "",
};
const live = mode === "eval" && process.argv.includes("--gemini");
const liveKey = live
  ? getEnvironment({ ...env, GEMINI_API_KEY: process.env.GEMINI_API_KEY }).GEMINI_API_KEY
  : undefined;
if (live && !liveKey)
  throw Error(
    "GEMINI_API_KEY is required for eval:gemini. Set it in the ignored root .env. No live calls made.",
  );
const admin = new PrismaClient({ datasourceUrl: testDatabaseUrl });
function run(args: string[], geminiKey?: string) {
  const result = spawnSync(process.execPath, args, {
    cwd: apiDirectory,
    env: geminiKey ? { ...env, GEMINI_API_KEY: geminiKey } : env,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error("Database suite failed.");
}
try {
  const cli = resolve(apiDirectory, "node_modules/prisma/build/index.js");
  run([cli, "migrate", "deploy"]);
  run([cli, "db", "seed"]);
  if (mode === "browser")
    run([
      resolve(apiDirectory, "../../node_modules/@playwright/test/cli.js"),
      "test",
      "--config",
      "../../scripts/playwright.config.ts",
    ]);
  else if (mode === "eval")
    run(
      [
        "--import",
        "tsx",
        resolve(apiDirectory, "../../scripts/eval-intents.ts"),
        ...(live ? ["--gemini"] : []),
      ],
      liveKey,
    );
  else
    run([
      vitestCli,
      "run",
      "--exclude",
      "dist/**",
      "--no-file-parallelism",
      ...process.argv.slice(3),
    ]);
} finally {
  await admin.$executeRawUnsafe('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
  await admin.$disconnect();
}
