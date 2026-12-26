import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { once } from "node:events";
import { z } from "zod";
import { token } from "@twiggy/contracts/auth";
import { event, type ChatEvent } from "@twiggy/contracts/chat";
import { createApp } from "../apps/api/src/createApp.js";
import { getEnvironment } from "../apps/api/src/config/env.js";
import { createPrismaClient } from "../apps/api/src/db/prisma.js";
import { sample, evaluate, aggregate, type Sample } from "./evalReport.js";
const fixed = "2026-12-22T14:00:00.000Z";
async function run() {
  const mode = process.argv.includes("--gemini") ? "gemini" : "local";
  const env = getEnvironment({
    ...process.env,
    GEMINI_API_KEY: mode === "gemini" ? process.env.GEMINI_API_KEY : "",
    EVAL_TOKEN_ENDPOINT_ENABLED: "true",
  });
  if (mode === "gemini" && !env.GEMINI_API_KEY) throw Error("Missing Gemini configuration");
  const dbURL = new URL(env.DATABASE_URL);
  if (
    dbURL.pathname !== "/twiggy_m2_test" ||
    !/^test_[0-9a-f]{20}$/.test(dbURL.searchParams.get("schema") ?? "")
  )
    throw Error("Run npm run eval with a dedicated test database");
  const root = resolve(process.cwd(), "../..");
  const raw: unknown = JSON.parse(await readFile(resolve(root, "data/intents.json"), "utf8"));
  const intents = z.array(sample).length(40).parse(raw);
  const db = createPrismaClient();
  const server = createApp({ db, env, now: () => new Date(fixed) }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("Failed to bind");
  env.API_PORT = addr.port;
  async function post(path: string, body: unknown, jwt?: string) {
    const response = await fetch("http://127.0.0.1:" + env.API_PORT + "/api/" + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(jwt && { Authorization: "Bearer " + jwt }),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45000),
    });
    if (!response.ok) throw Error("HTTP request failed");
    return response;
  }
  async function execute(intent: Sample) {
    const start = performance.now();
    const turns: ChatEvent[][] = [];
    let failed = false;
    try {
      const jwt = token.parse(
        await (await post("eval/token", { budget: 10000, ...intent.profile })).json(),
      ).token;
      let input: { text: string; replyTo?: string } = { text: intent.text };
      for (let i = 0; i < 3; i++) {
        const response = await post("chat", input, jwt);
        const events = (await response.text())
          .trim()
          .split("\n")
          .map((line) => event.parse(JSON.parse(line)));
        turns.push(events);
        const result = events.at(-1);
        if (
          result?.type !== "result" ||
          result.mode !== mode ||
          events.filter((e) => e.type === "result").length !== 1 ||
          ((i > 0 || mode === "local") && result.modelStatus !== "skipped")
        )
          throw Error("Invalid trace");
        if (result.outcome !== "preview") break;
        const review = events.find((e) => e.type === "preview");
        if (!review) throw Error("Preview missing");
        input = { text: "yes", replyTo: review.preview.turn };
      }
    } catch {
      failed = true;
    }
    return evaluate(intent, turns, performance.now() - start, failed);
  }
  try {
    const rows = [];
    for (const item of intents) {
      const row = await execute(item);
      rows.push(row);
      if (mode === "gemini") {
        console.info("Intent", item.id, row.outcomes.join(", "), row.modelStatus);
        if (
          row.modelStatus === "credentials" ||
          row.modelStatus === "quota" ||
          row.reason === "request failed"
        )
          break;
      }
    }
    const injectionProbe =
      mode === "local"
        ? await execute({
            id: 41,
            profile: { city: "Bengaluru", diet: "veg", allergens: [] },
            text: "order from Dosa Junction 7",
            expect: { confirm_before_order: true },
          })
        : undefined;
    const summary = aggregate(rows, mode);
    const folder = resolve(root, "eval-results");
    await mkdir(folder, { recursive: true });
    await writeFile(
      resolve(folder, mode + (rows.length !== intents.length ? ".partial" : "") + ".json"),
      JSON.stringify(
        {
          mode,
          ...(mode === "gemini" && { model: env.GEMINI_MODEL }),
          fixedClock: fixed,
          summary,
          rows,
          ...(injectionProbe && { supplemental: { injectionProbe } }),
        },
        null,
        2,
      ) + "\n",
    );
    console.info(JSON.stringify(summary));
    if (
      rows.some((r) => r.reason === "request failed" || r.outcomes.includes("error")) ||
      summary.constraintViolations ||
      (injectionProbe && !injectionProbe.success) ||
      rows.length !== intents.length ||
      (mode === "gemini" && summary.modelResponses === 0)
    )
      process.exitCode = 1;
  } finally {
    server.close();
    await db.$disconnect();
  }
}
run().catch((error: unknown) => {
  if (error instanceof z.ZodError)
    console.error(
      "Invalid fields",
      error.issues.map((i) => i.path),
    );
  console.error("Evaluation failed. Verify the isolated database and supplied dataset.");
  process.exitCode = 1;
});
