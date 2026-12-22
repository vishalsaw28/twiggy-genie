import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";

const envPath = resolve(process.cwd(), "../../.env");
if (existsSync(envPath)) process.loadEnvFile(envPath);
const environmentSchema = z.object({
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
  WEB_ORIGIN: z.string().url().default("http://localhost:3000"),
  EVAL_TOKEN_ENDPOINT_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  TRAVEL_SPEED_KMH: z.coerce.number().positive().default(20),
});

export type AppEnvironment = z.infer<typeof environmentSchema>;

export function getEnvironment(input: NodeJS.ProcessEnv = process.env): AppEnvironment {
  return environmentSchema.parse(input);
}
