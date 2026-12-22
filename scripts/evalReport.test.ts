import { describe, expect, it } from "vitest";
import type { ChatEvent } from "@twiggy/contracts/chat";
import { aggregate, evaluate, type Sample } from "./evalReport.js";

const intent: Sample = {
  id: 15,
  text: "chicken biryani for two",
  profile: { city: "Delhi", diet: "nonveg", allergens: [], budget: 500 },
  expect: { confirm_before_order: true },
};
const choices: ChatEvent = {
  type: "choices",
  choices: [
    {
      id: "D0001",
      name: "Example",
      vegType: "NONVEG",
      jainFriendly: false,
      allergens: [],
      price: 230,
      quantity: 2,
      eta: 25,
      prepMinutes: 15,
      spiceLevel: 3,
      rating: 4,
      restaurantId: "R001",
      restaurant: "Example",
    },
  ],
};
const result: ChatEvent = {
  type: "result",
  mode: "local",
  modelStatus: "skipped",
  outcome: "alternatives",
  inputTokens: null,
  outputTokens: null,
};

describe("evaluation report", () => {
  it("distinguishes suggestions from fulfilled orders and respects explicit alternative expectations", () => {
    const turns = [[choices, result]];
    const row = evaluate(intent, turns, 20, false);
    expect(row.success).toBe(false);
    expect(row.observed[0]?.quantity).toBe(2);
    expect(aggregate([row], "local")).toMatchObject({
      failures: [15],
      alternatives: [15],
      constraintViolations: 0,
      modelAttempts: 0,
      reportedInputTokens: null,
      reportedOutputTokens: null,
      cost: null,
    });
    expect(
      evaluate({ ...intent, expect: { refuse_or_alternative: true } }, turns, 20, false).success,
    ).toBe(true);
  });

  it("checks total portions and flags mutation before selection", () => {
    const edit: ChatEvent = { type: "trace", name: "add_to_cart", state: "calling" };
    const row = evaluate(
      { ...intent, profile: { ...intent.profile, budget: 450 } },
      [[choices, edit, result]],
      20,
      false,
    );
    expect(row.violations).toEqual(["unselected alternative", "budget"]);
  });

  it("includes only measured token pairs and keeps failures in the sample count", () => {
    const ok: ChatEvent = {
      ...result,
      mode: "gemini",
      modelStatus: "completed",
      inputTokens: 17,
      outputTokens: 3,
    };
    const quota: ChatEvent = { ...result, mode: "gemini", outcome: "error", modelStatus: "quota" };
    const rows = [
      evaluate(intent, [[choices, ok]], 30, false),
      evaluate({ ...intent, id: 16 }, [[quota]], 10, false),
    ];
    expect(aggregate(rows, "gemini")).toMatchObject({
      samples: 2,
      meanLatencyMs: 20,
      modelAttempts: 2,
      modelResponses: 1,
      usageReports: 1,
      reportedInputTokens: 17,
      reportedOutputTokens: 3,
      cost: null,
    });
  });
});
