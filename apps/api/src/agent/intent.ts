import { allergies } from "@twiggy/contracts/auth";
import { filters, type Filters } from "@twiggy/contracts/catalog";
import { Problem } from "../http.js";
const words = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];
export function count(value: string) {
  return /^\d+$/.test(value) ? Number(value) : words.indexOf(value);
}
export const quantityWord = "(\\d+|" + words.join("|") + ")";
export function interpret(text: string) {
  const s = text
    .toLowerCase()
    .replace(/(\d),(?=\d{3})/g, "$1")
    .replace(/biryanis/g, "biryani")
    .replace(/dosas/g, "dosa");
  const f: Filters = {};
  const matches = s.match(
    /\b(?:under|below|within|max(?:imum)?|up to|budget(?: of)?)\s*(?:₹|rs\.?|inr)?\s*(\d+)\b(?!\s*min)/,
  );
  if (matches?.[1]) f.budget = Number(matches[1]) - (/^(under|below)/.test(matches[0]) ? 1 : 0);
  const time = s.match(/(\d+)\s*min/);
  if (time?.[1]) f.maxEta = Number(time[1]);
  if (/\bjain\b/.test(s)) f.diet = "jain";
  else if (
    /\b(veg|vegetarian|no meat)\b/.test(s) &&
    !s.includes("non-veg") &&
    !s.includes("non veg")
  )
    f.diet = "veg";
  else if (/eggetarian/.test(s)) f.diet = "eggetarian";
  if (/mild|not spicy|low spice|light/.test(s)) f.maxSpice = 2;
  else if (/spicy|hot food/.test(s)) f.minSpice = 4;
  const exclude = /\b(no |without |avoid |allerg|free of |exclude )|[- ]free\b/.test(s);
  if (exclude) {
    const mentions =
      s.match(
        /\b(peanuts?|groundnuts?|tree[ _-]nuts?|nuts?|eggs?|dairy|milk|lactose|soy|soya|gluten|wheat|shellfish|shrimp|prawns?)\b/g,
      ) ?? [];
    f.allergens = allergies.parse(mentions);
    if (
      (!mentions.length && !s.includes("no meat")) ||
      /\b(sesame|fish allergy|garlic|onion|mushroom|mustard|celery|cashew|almond|walnut|coconut|corn)\w*/.test(
        s,
      )
    )
      throw new Problem(
        409,
        "ALLERGEN",
        "I can’t verify that exclusion from the available ingredient data.",
      );
  }
  if (/vegan|cross.contact|cross.contamin|guarantee|gluten allergy safe|nut.safe/.test(s))
    throw new Problem(
      409,
      "UNVERIFIED",
      "I can only check listed ingredients. I can’t verify that safety requirement.",
    );
  for (const cuisine of [
    "South Indian",
    "North Indian",
    "Chinese",
    "Desserts",
    "Street Food",
    "Seafood",
    "Healthy",
  ]) {
    if (s.includes(cuisine.toLowerCase().replace(/s$/, ""))) f.cuisine = cuisine;
  }
  const dish = s
    .split(" from ")[0]
    ?.match(
      /\b(mysore masala dosa|masala dosa|chicken biryani|paneer biryani|egg biryani|prawn curry|egg fried rice|fried rice|veg dum biryani|dosa|chettinad chicken|upma|idli|medu vada|lemon rice|manchurian|kung pao chicken|chilli paneer|hakka noodles|noodles|biryani|pav bhaji|vada pav|pani puri|dabeli|bhel puri|kathi roll|sprouts chaat|khichdi|salad|chicken bowl|rasmalai|custard|chikki|gulab jamun|brownie|jeera rice|chole bhature|dal makhani|paratha|rogan josh|butter chicken|paneer butter masala|kadai paneer|thali|fish fry|crab masala|paneer|chicken|pizza|burger|pasta|sushi)\b/,
    );
  if (dish) f.query = dish[0];
  const name = s.match(/\bfrom ([\w ]+?)(?:,|$)/)?.[1];
  if (name) f.restaurantName = name.trim();
  const number = s.match(
    new RegExp("(?:^|order |add |get |for |want )" + quantityWord + "\\b(?!\\s*(?:min|rs|rupee))"),
  )?.[1];
  const quantity = number ? count(number) : 1;
  if (quantity < 1 || quantity > 50 || /\d+\.\d+|(?:order|add|get)\s+-\d+/.test(s))
    throw new Problem(409, "QUANTITY", "Choose 1 to 50 whole portions.");
  const browsing =
    /\b(show|find|suggest|browse|recommend|options|list|menu)\b/.test(s) && !s.includes("order ");
  return {
    criteria: filters.parse(f),
    quantity,
    browsing,
    meaningful: !!(
      f.query ||
      f.diet ||
      f.cuisine ||
      f.restaurantName ||
      f.maxSpice ||
      f.minSpice ||
      /\b(lunch|dinner|breakfast|snack|food)\b/.test(s)
    ),
  };
}
