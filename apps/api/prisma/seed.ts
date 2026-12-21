import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { getEnvironment } from "../src/config/env.js";
import { validateCatalog, type SeedDish } from "../src/catalog/seedValidation.js";

getEnvironment();
const prisma = new PrismaClient();
const dataDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "../../../data");
const databaseVegType = { veg: "VEG", egg: "EGG", nonveg: "NONVEG" } as const satisfies Record<
  SeedDish["veg_type"],
  "VEG" | "EGG" | "NONVEG"
>;

async function readJsonFile(fileName: string): Promise<unknown> {
  const contents = await readFile(resolve(dataDirectory, fileName), "utf8");
  return JSON.parse(contents) as unknown;
}

async function seedCatalog(): Promise<void> {
  const rawRestaurants = await readJsonFile("restaurants.json");
  const rawDishes = await readJsonFile("dishes.json");
  const { restaurants, dishes } = validateCatalog(rawRestaurants, rawDishes);

  await prisma.$transaction(
    async (transaction) => {
      for (const restaurant of restaurants) {
        await transaction.restaurant.upsert({
          where: { id: restaurant.id },
          create: {
            id: restaurant.id,
            name: restaurant.name,
            city: restaurant.city,
            cuisine: restaurant.cuisine,
            description: restaurant.description,
            latitude: restaurant.lat,
            longitude: restaurant.lng,
            rating: restaurant.rating,
            openHours: restaurant.open_hours,
            isOpen: restaurant.is_open,
            priceBand: restaurant.price_band,
          },
          update: {
            name: restaurant.name,
            city: restaurant.city,
            cuisine: restaurant.cuisine,
            description: restaurant.description,
            latitude: restaurant.lat,
            longitude: restaurant.lng,
            rating: restaurant.rating,
            openHours: restaurant.open_hours,
            isOpen: restaurant.is_open,
            priceBand: restaurant.price_band,
          },
        });
      }

      for (const dish of dishes) {
        await transaction.dish.upsert({
          where: { id: dish.id },
          create: {
            id: dish.id,
            restaurantId: dish.restaurant_id,
            name: dish.name,
            vegType: databaseVegType[dish.veg_type],
            jainFriendly: dish.jain_friendly,
            spiceLevel: dish.spice_level,
            allergens: dish.allergens,
            price: dish.price,
            prepMinutes: dish.prep_minutes,
            rating: dish.rating,
          },
          update: {
            restaurantId: dish.restaurant_id,
            name: dish.name,
            vegType: databaseVegType[dish.veg_type],
            jainFriendly: dish.jain_friendly,
            spiceLevel: dish.spice_level,
            allergens: dish.allergens,
            price: dish.price,
            prepMinutes: dish.prep_minutes,
            rating: dish.rating,
          },
        });
      }
    },
    { maxWait: 10_000, timeout: 120_000 },
  );

  console.info(`Seeded ${restaurants.length} restaurants and ${dishes.length} dishes.`);
}

seedCatalog()
  .catch((error: unknown) => {
    console.error("Dataset seed failed.", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
