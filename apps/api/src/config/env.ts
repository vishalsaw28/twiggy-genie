import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";

const envPath = resolve(process.cwd(), "../../.env");
if (!process.env.VERCEL && existsSync(envPath)) process.loadEnvFile(envPath);
const origin = z.url({ protocol: /^https?$/ }).refine((v) => new URL(v).origin === v);
const deploymentHost = z.hostname().optional();
const environmentSchema = z
  .object({
    VERCEL: z.enum(["0", "1"]).optional(),
    VERCEL_ENV: z.enum(["development", "preview", "production"]).optional(),
    VERCEL_URL: deploymentHost,
    VERCEL_BRANCH_URL: deploymentHost,
    VERCEL_PROJECT_PRODUCTION_URL: deploymentHost,
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DATABASE_URL: z
      .string()
      .url()
      .regex(/^postgres(ql)?:\/\//),
    JWT_SECRET: z
      .string()
      .min(32)
      .refine((v) => !v.startsWith("replace-this")),
    GEMINI_MODEL: z
      .string()
      .regex(/^gemini-[a-zA-Z0-9.-]+$/)
      .default("gemini-3.5-flash-lite"),
    GEMINI_API_KEY: z
      .string()
      .trim()
      .optional()
      .transform((value) => value || undefined),
    WEB_ORIGIN: origin.optional(),
    EVAL_TOKEN_ENDPOINT_ENABLED: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    TRAVEL_SPEED_KMH: z.coerce.number().positive().default(20),
  })
  .transform((env, ctx) => {
    const deployed = env.VERCEL === "1" && env.VERCEL_ENV !== "development";
    const origins = new Set<string>();
    if (env.WEB_ORIGIN) origins.add(env.WEB_ORIGIN);
    if (deployed) {
      for (const host of [
        env.VERCEL_URL,
        env.VERCEL_BRANCH_URL,
        env.VERCEL_ENV === "production" && env.VERCEL_PROJECT_PRODUCTION_URL,
      ])
        if (host) origins.add("https://" + host);
      if (!origins.size || [...origins].some((value) => !value.startsWith("https://")))
        ctx.addIssue({
          code: "custom",
          path: ["WEB_ORIGIN"],
          message: "An HTTPS origin is required.",
        });
      const db = new URL(env.DATABASE_URL);
      if (
        /^(localhost|127\..*|\[::1\]|0\.0\.0\.0|postgres)$/i.test(db.hostname) ||
        db.searchParams.get("sslmode") === "disable"
      )
        ctx.addIssue({
          code: "custom",
          path: ["DATABASE_URL"],
          message: "Use a remote TLS database.",
        });
    } else if (!origins.size) origins.add("http://localhost:3000");
    return { ...env, deployed, origins };
  });

export type AppEnvironment = z.infer<typeof environmentSchema>;

export function getEnvironment(input: NodeJS.ProcessEnv = process.env): AppEnvironment {
  const parsed = environmentSchema.safeParse({
    ...input,
    API_PORT: input.VERCEL === "1" ? (input.PORT ?? input.API_PORT) : input.API_PORT,
  });
  if (!parsed.success)
    throw new Error(
      "Invalid environment variables " +
        parsed.error.issues.map((i) => i.path.join(".")).join(", "),
    );
  return parsed.data;
}
