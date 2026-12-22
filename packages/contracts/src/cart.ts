import { z } from "zod";
import { address, money } from "./auth.js";
import { dish, dishId, filters, restaurantId, restrictions } from "./catalog.js";
export const empty = z.strictObject({});
export const amount = z.number().int().min(1).max(50);
export const mutation = z.strictObject({
  dishId,
  quantity: amount,
  mode: z.enum(["add", "set", "remove"]).optional(),
  constraints: filters.optional(),
});
export const cart = z.strictObject({
  restaurant: z.strictObject({ id: restaurantId, name: z.string() }).nullable(),
  version: z.number().int(),
  items: z.array(dish.extend({ quantity: amount })),
  subtotal: z.number().int().nonnegative(),
  eta: z.number().int().nonnegative(),
  budget: money,
});
const opaque = z.string().regex(/^[a-zA-Z0-9_-]{43}$/);
export const previewInput = z.strictObject({
  acknowledgement: opaque.optional(),
  constraints: restrictions.optional(),
});
export const preview = z.strictObject({
  cart,
  address,
  confirmationId: opaque,
  requiresAdditionalConfirmation: z.boolean(),
  expiresAt: z.iso.datetime(),
});
export const placeInput = z.strictObject({ confirmationId: opaque });
export const orderInput = z.strictObject({ orderId: z.cuid() });
const status = z.enum([
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
]);
export const order = z.strictObject({
  orderId: z.cuid(),
  status,
  subtotal: money,
  restaurantId,
  items: z.array(
    z.strictObject({ dishId, dishName: z.string(), unitPrice: money, quantity: amount }),
  ),
  history: z.array(z.strictObject({ status, at: z.iso.datetime() })),
});
export type Cart = z.infer<typeof cart>;
export type Preview = z.infer<typeof preview>;
export type Order = z.infer<typeof order>;
