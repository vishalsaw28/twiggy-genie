import type { Dish, Restaurant } from "@prisma/client";
import { allergies, type Profile } from "@twiggy/contracts/auth";
import {
  dish,
  restaurant,
  menu,
  results,
  type Filters,
  type Restrictions,
} from "@twiggy/contracts/catalog";
import { readProfile } from "../auth/authService.js";
import { parse, Problem, type Context } from "../http.js";

const rank = ["nonveg", "eggetarian", "veg", "jain"] as const;
export function tighten(a: Restrictions, b: Restrictions) {
  const diet =
    rank[Math.max(rank.indexOf(a.diet ?? "nonveg"), rank.indexOf(b.diet ?? "nonveg"))] ?? "jain";
  return {
    diet,
    budget: Math.min(a.budget ?? 1000000, b.budget ?? 1000000),
    allergens: [
      ...new Set([...parse(allergies, a.allergens ?? []), ...parse(allergies, b.allergens ?? [])]),
    ],
    maxEta: Math.min(a.maxEta ?? 1000000, b.maxEta ?? 1000000),
  };
}
export function isOpen(r: Pick<Restaurant, "isOpen" | "openHours">, now: Date) {
  if (!r.isOpen || !/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(r.openHours))
    return false;
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const start = minutes(r.openHours.slice(0, 5)),
    end = minutes(r.openHours.slice(6));
  const local = (now.getUTCHours() * 60 + now.getUTCMinutes() + 330) % 1440;
  return start > end ? local >= start || local < end : local >= start && local < end;
}
type Point = { latitude: number; longitude: number };
export function travel(a: Point, b: Point, speed: number) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((a.latitude - b.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(((a.longitude - b.longitude) * rad) / 2) ** 2;
  return Math.ceil((2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h))) * 60) / speed);
}
export function restaurantInfo(r: Restaurant, now: Date) {
  const { id, name, city, cuisine, description, openHours, rating, priceBand } = r;
  return restaurant.parse({
    id,
    name,
    city,
    cuisine,
    description,
    openHours,
    rating,
    priceBand,
    isOpen: isOpen(r, now),
  });
}
export function describe(d: Dish, r: Restaurant, p: Profile, speed: number) {
  const { id, name, price, allergens, vegType, jainFriendly, spiceLevel, rating, prepMinutes } = d;
  const parsed = dish.safeParse({
    id,
    name,
    price,
    allergens,
    vegType,
    jainFriendly,
    spiceLevel,
    rating,
    prepMinutes,
    eta: prepMinutes + travel(p.address, r, speed),
  });
  if (!parsed.success || d.restaurantId !== r.id)
    throw new Problem(409, "METADATA", "Dish information is incomplete. Choose a different dish.");
  return parsed.data;
}
export function checkDish(d: ReturnType<typeof describe>, r: Restaurant, p: Profile, f: Filters) {
  const rules = tighten(p, f);
  if (
    (rules.diet === "jain" && !d.jainFriendly) ||
    (rules.diet !== "nonveg" && d.vegType === "NONVEG") ||
    (["veg", "jain"].includes(rules.diet) && d.vegType === "EGG")
  )
    throw new Problem(409, "DIET", "This dish does not match your diet.");
  if (
    d.allergens.some((a) => rules.allergens.includes(a)) ||
    (rules.allergens.includes("egg") && d.vegType === "EGG")
  )
    throw new Problem(409, "ALLERGEN", "This dish conflicts with your allergen restrictions.");
  if (d.price > rules.budget) throw new Problem(409, "BUDGET", "This dish exceeds your budget.");
  if (
    d.eta > rules.maxEta ||
    d.price > (f.maxPrice ?? Infinity) ||
    d.spiceLevel < (f.minSpice ?? 0) ||
    d.spiceLevel > (f.maxSpice ?? 5) ||
    r.rating < (f.minRating ?? 0) ||
    (f.cuisine && r.cuisine.toLowerCase() !== f.cuisine.toLowerCase()) ||
    (f.query && !d.name.toLowerCase().includes(f.query.toLowerCase())) ||
    (f.restaurantName && r.name.toLowerCase() !== f.restaurantName.toLowerCase()) ||
    (f.city && r.city !== f.city)
  )
    throw new Problem(409, "FILTER", "Dish does not meet the requested filters.");
}
function safeMenu(ctx: Context, p: Profile, r: Restaurant & { dishes: Dish[] }, f: Filters) {
  tighten(p, f);
  const dishes = r.dishes.flatMap((item) => {
    try {
      const view = describe(item, r, p, ctx.env.TRAVEL_SPEED_KMH);
      checkDish(view, r, p, f);
      return [view];
    } catch (e) {
      if (e instanceof Problem && e.status === 409) return [];
      throw e;
    }
  });
  return menu.parse({ ...restaurantInfo(r, ctx.now()), dishes });
}
export async function search(ctx: Context, userId: string, f: Filters) {
  const profile = await readProfile(ctx.db, userId);
  tighten(profile, f);
  const rows = await ctx.db.restaurant.findMany({
    where: { city: f.city ?? profile.address.city, isOpen: true },
    include: { dishes: true },
    orderBy: [{ rating: "desc" }, { id: "asc" }],
  });
  return results.parse({
    restaurants: rows.flatMap((r) => {
      const { dishes, ...info } = safeMenu(ctx, profile, r, f);
      return info.isOpen && dishes.length
        ? [
            {
              ...info,
              eta: Math.min(...dishes.map((d) => d.eta)),
              fromPrice: Math.min(...dishes.map((d) => d.price)),
              matches: dishes.length,
            },
          ]
        : [];
    }),
  });
}
export async function getMenu(ctx: Context, userId: string, f: Filters & { restaurantId: string }) {
  const row = await ctx.db.restaurant.findUnique({
    where: { id: f.restaurantId },
    include: { dishes: { orderBy: [{ rating: "desc" }, { id: "asc" }] } },
  });
  if (!row) throw new Problem(404, "RESTAURANT", "Restaurant not found.");
  return safeMenu(ctx, await readProfile(ctx.db, userId), row, f);
}
