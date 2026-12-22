import type { RequestHandler, Response } from "express";
import { z } from "zod";
import type { Context } from "../http.js";
import { verify } from "./authService.js";
export function authenticate(ctx: Context): RequestHandler {
  return async (req, res, next) => {
    res.locals.identity = await verify(ctx, req.get("authorization"));
    next();
  };
}
export function identity(res: Response) {
  return z.object({ userId: z.cuid(), bearer: z.string() }).parse(res.locals.identity);
}
