import { z } from "zod";
import { cart, order, preview } from "./cart.js";
import { dish, restaurantId } from "./catalog.js";
import { tools } from "./mcp.js";
export const message = z.strictObject({
  text: z.string().trim().min(1).max(600),
  replyTo: z.uuid().optional(),
});
export const review = preview.omit({ confirmationId: true }).extend({ turn: z.uuid() });
export const choice = dish.extend({ restaurantId, restaurant: z.string() });
export const event = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("trace"),
    name: z.enum(toolsKeys()),
    state: z.enum(["calling", "done", "error"]),
  }),
  z.strictObject({ type: z.literal("text"), text: z.string() }),
  z.strictObject({ type: z.literal("cart"), cart }),
  z.strictObject({ type: z.literal("preview"), preview: review }),
  z.strictObject({ type: z.literal("order"), order }),
  z.strictObject({ type: z.literal("choices"), choices: z.array(choice) }),
  z.strictObject({
    type: z.literal("result"),
    mode: z.enum(["local", "gemini"]),
    outcome: z.enum(["clarify", "refuse", "options", "preview", "placed", "updated", "error"]),
    inputTokens: z.number(),
    outputTokens: z.number(),
  }),
]);
function toolsKeys() {
  return Object.keys(tools).filter((v): v is keyof typeof tools => Object.hasOwn(tools, v));
}
export type ChatMessage = z.infer<typeof message>;
export type ChatEvent = z.infer<typeof event>;
export type Choice = z.infer<typeof choice>;
export type Review = z.infer<typeof review>;
