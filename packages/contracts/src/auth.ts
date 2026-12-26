import { z } from "zod";
export const city = z.enum(["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"]);
export const diet = z.enum(["veg", "jain", "eggetarian", "nonveg"]);
export const allergen = z.enum([
  "peanut",
  "tree_nut",
  "dairy",
  "soy",
  "gluten",
  "egg",
  "shellfish",
]);
const aliases: Record<string, string[]> = {
  peanuts: ["peanut"],
  groundnut: ["peanut"],
  groundnuts: ["peanut"],
  nuts: ["peanut", "tree_nut"],
  nut: ["peanut", "tree_nut"],
  tree_nuts: ["tree_nut"],
  milk: ["dairy"],
  lactose: ["dairy"],
  eggs: ["egg"],
  soya: ["soy"],
  wheat: ["gluten"],
  shrimp: ["shellfish"],
  prawn: ["shellfish"],
  prawns: ["shellfish"],
};
export function normalizeAllergens(input: string[]) {
  return [
    ...new Set(
      input.flatMap((value) => {
        const name = value.trim().toLowerCase().replace(/[ -]+/g, "_");
        return Object.hasOwn(aliases, name) ? (aliases[name] ?? []) : [name];
      }),
    ),
  ];
}
export const allergies = z
  .array(z.string().trim().min(1).max(30))
  .max(20)
  .transform(normalizeAllergens)
  .pipe(z.array(allergen));
export const money = z.number().int().positive().max(1000000);
export const address = z.strictObject({
  line1: z.string().trim().min(3).max(200),
  city,
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
export const evalProfile = z.strictObject({ diet, allergens: allergies, budget: money, city });
export const preferences = evalProfile.omit({ city: true }).extend({ address });
export const login = z.strictObject({
  email: z.email().max(254).toLowerCase(),
  password: z.string().min(10).max(128),
});
export const register = login.extend(preferences.shape);
export const profile = preferences.extend({ email: z.email().nullable() });
export const profilePatch = preferences.partial().refine((value) => Object.keys(value).length > 0);
export const token = z.strictObject({ token: z.string().min(1) });
export const capabilities = z.strictObject({ demo: z.boolean() });
export const errorResponse = z.strictObject({ error: z.string(), code: z.string() });
export type Preferences = z.infer<typeof preferences>;
export type Profile = z.infer<typeof profile>;
