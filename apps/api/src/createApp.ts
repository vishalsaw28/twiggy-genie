import { catalogRoutes } from "./catalog/catalogRoutes.js";
import { orderRoutes } from "./orders/orderRoutes.js";
import { authenticate } from "./auth/authMiddleware.js";
import { mcpEndpoint } from "./mcp/mcpServer.js";
import { chatRoutes } from "./agent/chatService.js";
import express from "express";
import { capabilities } from "@twiggy/contracts/auth";
import { authRoutes } from "./auth/authRoutes.js";
import { handleError, type Context } from "./http.js";
export function createApp(ctx: Context) {
  const app = express();
  app.disable("x-powered-by");
  if (ctx.env.deployed) app.set("trust proxy", 1);
  app.use((req, res, next) => {
    res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    const origin = req.get("origin");
    if (origin && !ctx.env.origins.has(origin)) {
      res.status(403).json({ code: "ORIGIN", error: "Origin denied." });
      return;
    }
    if (origin)
      res.vary("Origin").set({
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Headers": "Authorization,Content-Type,MCP-Protocol-Version",
        "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS",
      });
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });
  app.use(express.json({ limit: "32kb" }));
  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });
  app.get("/internal/capabilities", (_req, res) => {
    res.json(capabilities.parse({ demo: ctx.env.EVAL_TOKEN_ENDPOINT_ENABLED }));
  });
  app.get("/ready", async (_req, res) => {
    await ctx.db.$queryRaw`SELECT 1`;
    res.json({ ok: true });
  });
  app.use("/api", authRoutes(ctx));
  app.all("/mcp", authenticate(ctx), mcpEndpoint(ctx));
  app.use("/api", authenticate(ctx), catalogRoutes(ctx), orderRoutes(ctx), chatRoutes(ctx));
  app.use(handleError);
  return app;
}
