import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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
const result = spawnSync(
  process.execPath,
  [vitestCli, "run", "src/catalog/seedIntegration.test.ts"],
  {
    cwd: apiDirectory,
    env: { ...process.env, RUN_DATABASE_INTEGRATION: "true" },
    stdio: "inherit",
  },
);

if (result.error) {
  throw result.error;
}

process.exitCode = result.status ?? 1;
