import { afterEach, describe, expect, it, vi } from "vitest";
import { planSearch, type Usage } from "./agentTools.js";

const env = { GEMINI_MODEL: "gemini-3.5-flash-lite", GEMINI_API_KEY: "test-only" };
const usage = (): Usage => ({ modelStatus: "skipped", inputTokens: null, outputTokens: null });

function providerResponse(body: unknown, status = 200) {
  const fetch = vi.fn(async () => Response.json(body, { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function proposal(...args: Record<string, unknown>[]) {
  const parts = args.map((input) => ({
    functionCall: { name: "search_restaurants", args: input },
  }));
  return providerResponse({
    candidates: [{ content: { role: "model", parts }, finishReason: "STOP" }],
    usageMetadata: { promptTokenCount: 42, candidatesTokenCount: 9, totalTokenCount: 51 },
  });
}

describe("search planning through the Google SDK", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("skips the provider without credentials", async () => {
    const fetch = providerResponse({});
    const report = usage();
    const local = { query: "idli" };
    expect(await planSearch({ ...env, GEMINI_API_KEY: undefined }, "idli", local, report)).toEqual(
      local,
    );
    expect(report).toEqual(usage());
    expect(fetch).not.toHaveBeenCalled();
  });

  it("keeps explicit limits and includes provider usage for a single search", async () => {
    const fetch = proposal({
      diet: "nonveg",
      allergens: ["soy"],
      budget: 800,
      maxEta: 30,
      query: "chicken",
    });
    const report = usage();
    const criteria = await planSearch(
      env,
      "veg dosa",
      { diet: "veg", allergens: ["egg"], budget: 250, query: "dosa" },
      report,
    );
    expect(criteria).toEqual({
      diet: "veg",
      allergens: ["soy", "egg"],
      budget: 250,
      maxEta: 30,
      query: "dosa",
    });
    expect(report).toEqual({ modelStatus: "completed", inputTokens: 42, outputTokens: 9 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ city: "Pune" }],
    [{ confirmationId: "invalid" }],
    [{ query: "idli" }, { query: "dosa" }],
  ])("rejects unauthorized or ambiguous proposals", async (...args) => {
    proposal(...args);
    const report = usage();
    await expect(planSearch(env, "idli", {}, report)).rejects.toMatchObject({ code: "MODEL" });
    expect(report.modelStatus).toBe("failed");
  });

  it.each([
    [400, "credentials", "GEMINI_KEY"],
    [403, "credentials", "GEMINI_KEY"],
    [429, "quota", "GEMINI_QUOTA"],
  ] as const)(
    "reports HTTP %i without retry or provider error details",
    async (status, modelStatus, code) => {
      const fetch = providerResponse(
        { error: { code: status, message: "API_KEY_INVALID private details" } },
        status,
      );
      const report = usage();
      await expect(planSearch(env, "idli", {}, report)).rejects.toMatchObject({
        code,
        message: expect.not.stringContaining("private details"),
      });
      expect(report).toEqual({ ...usage(), modelStatus });
      expect(fetch).toHaveBeenCalledTimes(1);
    },
  );
});
