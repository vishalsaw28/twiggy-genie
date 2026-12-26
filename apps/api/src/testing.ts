import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, describe } from "vitest";
import request from "supertest";
import { token } from "@twiggy/contracts/auth";
import { createApp } from "./createApp.js";
import { getEnvironment } from "./config/env.js";
export const integration = describe.runIf(process.env.RUN_SERVICES === "true");
export function fixture() {
  const env = getEnvironment({
    ...process.env,
    JWT_SECRET: randomBytes(32).toString("hex"),
    EVAL_TOKEN_ENDPOINT_ENABLED: "true",
    GEMINI_API_KEY: "",
  });
  const url = new URL(env.DATABASE_URL);
  if (
    url.pathname !== "/twiggy_m2_test" ||
    !/^test_[a-f0-9]{20}$/.test(url.searchParams.get("schema") ?? "")
  )
    throw Error("Run with npm run test:services");
  const db = new PrismaClient({ datasourceUrl: url.href });
  let time = Date.parse("2026-12-22T14:00:00Z");
  const ctx = { env, db, now: () => new Date(time) };
  const app = createApp(ctx);
  afterAll(() => db.$disconnect());
  const api = request(app);
  async function user(changes: Record<string, unknown> = {}) {
    const res = await api
      .post("/api/eval/token")
      .send({ diet: "nonveg", city: "Bengaluru", budget: 10000, allergens: [], ...changes })
      .expect(200);
    return "Bearer " + token.parse(res.body).token;
  }
  return {
    app,
    api,
    ctx,
    user,
    advance: (seconds: number) => {
      time += seconds * 1000;
    },
  };
}
