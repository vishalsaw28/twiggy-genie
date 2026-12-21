import { describe, expect, it } from "vitest";
import { getEnvironment } from "./env.js";

const validEnvironment = {
  DATABASE_URL: "postgresql://twiggy:local@localhost:5432/twiggy",
  JWT_SECRET: "local-development-secret-that-is-long-enough",
};

describe("getEnvironment", () => {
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
