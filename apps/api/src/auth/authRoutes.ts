import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { evalProfile, login, profilePatch, register, token } from "@twiggy/contracts/auth";
import { parse, type Context } from "../http.js";
import { authenticate, identity } from "./authMiddleware.js";
import { createEvalUser, signIn, signUp, readProfile, editProfile } from "./authService.js";
export function authRoutes(ctx: Context) {
  const router = Router();
  const limit = (max: number) =>
    rateLimit({
      windowMs: 60000,
      limit: max,
      standardHeaders: true,
      legacyHeaders: false,
      message: { code: "RATE_LIMIT", error: "Please try again in a minute." },
    });
  router.use("/auth", limit(12));
  router.post("/auth/register", async (req, res) => {
    res.status(201).json(token.parse(await signUp(ctx, parse(register, req.body))));
  });
  router.post("/auth/login", async (req, res) => {
    res.json(token.parse(await signIn(ctx, parse(login, req.body))));
  });
  if (ctx.env.EVAL_TOKEN_ENDPOINT_ENABLED)
    router.post("/eval/token", limit(50), async (req, res) => {
      res.json(token.parse(await createEvalUser(ctx, parse(evalProfile, req.body))));
    });
  router
    .route("/profile")
    .all(authenticate(ctx))
    .get(async (_req, res) => {
      res.json(await readProfile(ctx.db, identity(res).userId));
    })
    .patch(async (req, res) => {
      res.json(await editProfile(ctx, identity(res).userId, parse(profilePatch, req.body)));
    });
  return router;
}
