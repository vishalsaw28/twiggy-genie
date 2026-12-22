import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { errorResponse } from "@twiggy/contracts/auth";
import type { PrismaClient } from "@prisma/client";
import type { AppEnvironment } from "./config/env.js";

export type Context = { db: PrismaClient; env: AppEnvironment; now: () => Date };
export class Problem extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success)
    throw new Problem(
      400,
      "INVALID_INPUT",
      "Check " + (result.error.issues[0]?.path.join(".") || "request fields") + ".",
    );
  return result.data;
}
export function handleError(error: unknown, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) {
    next(error);
    return;
  }
  const problem =
    error instanceof Problem
      ? error
      : error instanceof SyntaxError
        ? new Problem(400, "INVALID_JSON", "Invalid JSON.")
        : error instanceof Error && "status" in error && error.status === 413
          ? new Problem(413, "TOO_LARGE", "Request too large.")
          : new Problem(500, "INTERNAL", "Something went wrong. Please retry.");
  if (problem.status === 401) res.set("WWW-Authenticate", "Bearer");
  res
    .status(problem.status)
    .json(errorResponse.parse({ code: problem.code, error: problem.message }));
}
