import { z } from "zod";
import { allergen } from "@twiggy/contracts/auth";

const cities = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"] as const;

const restaurantSchema = z
  .object({
    id: z.string().regex(/^R\d{3}$/),
    name: z.string().min(1),
    city: z.enum(cities),
    cuisine: z.string().min(1),
    description: z.string(),
    lat: z.number().finite().min(-90).max(90),
    lng: z.number().finite().min(-180).max(180),
    rating: z.number().finite().min(0).max(5),
    open_hours: z.string().regex(/^\d{2}:\d{2}-\d{2}:\d{2}$/),
    is_open: z.boolean(),
    price_band: z.number().int().min(1).max(4),
  })
  .strict();

const dishSchema = z
  .object({
    id: z.string().regex(/^D\d{4}$/),
    restaurant_id: z.string().regex(/^R\d{3}$/),
    name: z.string().min(1),
    veg_type: z.enum(["veg", "egg", "nonveg"]),
    jain_friendly: z.boolean(),
    spice_level: z.number().int().min(0).max(5),
    allergens: z.array(allergen),
    price: z.number().int().positive(),
    prep_minutes: z.number().int().positive(),
    rating: z.number().finite().min(0).max(5),
  })
  .strict();

export const DATASET_EXPECTED_COUNTS = {
  restaurants: 120,
  dishes: 3000,
  dishesPerRestaurant: 25,
} as const;

export type CatalogExpectedCounts = {
  restaurants: number;
  dishes: number;
  dishesPerRestaurant: number;
};

export type SeedRestaurant = z.infer<typeof restaurantSchema>;
export type SeedDish = z.infer<typeof dishSchema>;

export function validateCatalog(
  rawRestaurants: unknown,
  rawDishes: unknown,
  expected: CatalogExpectedCounts = DATASET_EXPECTED_COUNTS,
): { restaurants: SeedRestaurant[]; dishes: SeedDish[] } {
  const restaurants = z.array(restaurantSchema).parse(rawRestaurants);
  const dishes = z.array(dishSchema).parse(rawDishes);

  if (restaurants.length !== expected.restaurants) {
    throw new Error(
      `Expected ${expected.restaurants} restaurants; received ${restaurants.length}.`,
    );
  }

  if (dishes.length !== expected.dishes) {
    throw new Error(`Expected ${expected.dishes} dishes; received ${dishes.length}.`);
  }

  const restaurantIds = new Set<string>();
  for (const restaurant of restaurants) {
    if (restaurantIds.has(restaurant.id)) {
      throw new Error(`Duplicate restaurant ID: ${restaurant.id}.`);
    }
    restaurantIds.add(restaurant.id);
  }

  const dishIds = new Set<string>();
  const dishesPerRestaurant = new Map<string, number>();

  for (const dish of dishes) {
    if (dishIds.has(dish.id)) {
      throw new Error(`Duplicate dish ID: ${dish.id}.`);
    }
    dishIds.add(dish.id);

    if (!restaurantIds.has(dish.restaurant_id)) {
      throw new Error(`Dish ${dish.id} references unknown restaurant ${dish.restaurant_id}.`);
    }

    dishesPerRestaurant.set(
      dish.restaurant_id,
      (dishesPerRestaurant.get(dish.restaurant_id) ?? 0) + 1,
    );
  }

  for (const restaurantId of restaurantIds) {
    const count = dishesPerRestaurant.get(restaurantId) ?? 0;
    if (count !== expected.dishesPerRestaurant) {
      throw new Error(
        `Restaurant ${restaurantId} has ${count} dishes; expected ${expected.dishesPerRestaurant}.`,
      );
    }
  }

  return { restaurants, dishes };
}
