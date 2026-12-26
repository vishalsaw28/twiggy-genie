import { describe, expect, it } from "vitest";
import { getEnvironment } from "./env.js";

const validEnvironment = {
  DATABASE_URL: "postgresql://twiggy:local@localhost:5432/twiggy",
  JWT_SECRET: "local-development-secret-that-is-long-enough",
};

describe("getEnvironment", () => {
  const hosted = {
    ...validEnvironment,
    VERCEL: "1",
    VERCEL_ENV: "preview",
    VERCEL_URL: "twiggy-123.vercel.app",
    VERCEL_BRANCH_URL: "twiggy-git-main.vercel.app",
    VERCEL_PROJECT_PRODUCTION_URL: "twiggy.example.com",
    DATABASE_URL: "postgresql://example.test/twiggy?sslmode=require",
  };
  it("allows only exact deployed origins and keeps production separate from previews", () => {
    const preview = getEnvironment(hosted);
    expect([...preview.origins]).toEqual([
      "https://twiggy-123.vercel.app",
      "https://twiggy-git-main.vercel.app",
    ]);
    expect(preview.EVAL_TOKEN_ENDPOINT_ENABLED).toBe(false);
    const prod = getEnvironment({
      ...hosted,
      VERCEL_ENV: "production",
      WEB_ORIGIN: "https://orders.example.com",
    });
    expect(prod.origins.has("https://orders.example.com")).toBe(true);
    expect(prod.origins.has("https://twiggy.example.com")).toBe(true);
    expect(prod.origins.has("http://localhost:3000")).toBe(false);
  });
  it("rejects local deployment settings without logging credentials", () => {
    for (const WEB_ORIGIN of [
      "http://localhost:3000",
      "https://orders.example.com/chat",
      "https://user:password@example.com",
    ]) {
      expect(() => getEnvironment({ ...hosted, WEB_ORIGIN })).toThrow(
        /^Invalid environment variables WEB_ORIGIN$/,
      );
    }
    expect(() =>
      getEnvironment({ ...hosted, DATABASE_URL: validEnvironment.DATABASE_URL }),
    ).toThrow(/^Invalid environment variables DATABASE_URL$/);
  });
  it("applies safe development defaults and parses configured values", () => {
    const environment = getEnvironment({
      ...validEnvironment,
      API_PORT: "4100",
      EVAL_TOKEN_ENDPOINT_ENABLED: "true",
      TRAVEL_SPEED_KMH: "24",
    });

    expect(environment.API_PORT).toBe(4100);
    expect(environment.EVAL_TOKEN_ENDPOINT_ENABLED).toBe(true);
    expect(environment.TRAVEL_SPEED_KMH).toBe(24);
    expect(environment.NODE_ENV).toBe("development");
  });

  it("rejects missing database configuration and weak JWT secrets", () => {
    expect(() => getEnvironment({ JWT_SECRET: validEnvironment.JWT_SECRET })).toThrow();
    expect(() =>
      getEnvironment({
        DATABASE_URL: validEnvironment.DATABASE_URL,
        JWT_SECRET: "too-short",
      }),
    ).toThrow();
  });

  it("rejects malformed database URLs and invalid boolean settings", () => {
    expect(() =>
      getEnvironment({
        ...validEnvironment,
        DATABASE_URL: "http://localhost/database",
      }),
    ).toThrow();
    expect(() =>
      getEnvironment({
        ...validEnvironment,
        EVAL_TOKEN_ENDPOINT_ENABLED: "sometimes",
      }),
    ).toThrow();
  });
});
