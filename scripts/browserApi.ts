import { createApp } from "../apps/api/src/createApp.js";
import { getEnvironment } from "../apps/api/src/config/env.js";
import { createPrismaClient } from "../apps/api/src/db/prisma.js";

const env = getEnvironment({
  ...process.env,
  API_PORT: "4300",
  WEB_ORIGIN: "http://127.0.0.1:3300",
  GEMINI_API_KEY: "",
  EVAL_TOKEN_ENDPOINT_ENABLED: "true",
});
const url = new URL(env.DATABASE_URL);
if (
  url.pathname !== "/twiggy_m2_test" ||
  !/^test_[0-9a-f]{20}$/.test(url.searchParams.get("schema") ?? "")
)
  throw Error("Run npm run test:browser:db with a dedicated test database.");

const db = createPrismaClient();
const now = () => new Date("2026-12-22T14:00:00Z");
createApp({ db, env, now }).listen(env.API_PORT, "127.0.0.1");
