import { z } from "zod";
import { city, diet, allergen, money } from "./auth.js";
export const dishId = z.string().regex(/^D\d{4}$/);
export const restaurantId = z.string().regex(/^R\d{3}$/);
const spice = z.number().int().min(0).max(5);
const rating = z.number().min(0).max(5);
const minutes = z.number().int().positive();
const name = z.string().trim().min(1).max(120);
export const restrictions = z.strictObject({
  diet: diet.optional(),
  allergens: z.array(z.string().min(1).max(30)).max(20).optional(),
  budget: money.optional(),
  maxEta: minutes.optional(),
});
export const filters = restrictions.extend({
  maxPrice: money.optional(),
  minSpice: spice.optional(),
  maxSpice: spice.optional(),
  minRating: rating.optional(),
  cuisine: name.optional(),
  query: name.optional(),
  restaurantName: name.optional(),
  city: city.optional(),
});
export const menuInput = filters.extend({ restaurantId });
export const dish = z.strictObject({
  id: dishId,
  name: z.string(),
  vegType: z.enum(["VEG", "EGG", "NONVEG"]),
  jainFriendly: z.boolean(),
  allergens: z.array(allergen),
  price: money,
  spiceLevel: spice,
  rating,
  prepMinutes: minutes,
  eta: minutes,
});
export const restaurant = z.strictObject({
  id: restaurantId,
  name: z.string(),
  description: z.string(),
  city,
  cuisine: z.string(),
  rating,
  openHours: z.string(),
  isOpen: z.boolean(),
  priceBand: z.number().int().min(1).max(4),
});
export const menu = restaurant.extend({ dishes: z.array(dish) });
export const results = z.strictObject({
  restaurants: z.array(
    restaurant.extend({ fromPrice: money, eta: minutes, matches: z.number().int().positive() }),
  ),
});
export type Filters = z.infer<typeof filters>;
export type Restrictions = z.infer<typeof restrictions>;
export type Dish = z.infer<typeof dish>;
