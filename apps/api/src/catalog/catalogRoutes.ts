import { Router } from "express";
import { filters, menuInput } from "@twiggy/contracts/catalog";
import { identity } from "../auth/authMiddleware.js";
import { parse, type Context } from "../http.js";
import { search, getMenu } from "./catalogService.js";
function query(raw: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(raw).map(([k, v]) => {
      if (typeof v === "string") {
        if (
          ["budget", "maxEta", "maxPrice", "minSpice", "maxSpice", "minRating"].includes(k) &&
          /^\d+(\.\d+)?$/.test(v)
        )
          return [k, Number(v)];
        if (k === "allergens") return [k, v.split(",")];
      }
      return [k, v];
    }),
  );
}
export function catalogRoutes(ctx: Context) {
  const router = Router();
  router.get("/restaurants", async (req, res) => {
    res.json(await search(ctx, identity(res).userId, parse(filters, query(req.query))));
  });
  router.get("/restaurants/:id/menu", async (req, res) => {
    const args = parse(filters, query(req.query));
    res.json(
      await getMenu(
        ctx,
        identity(res).userId,
        parse(menuInput, { ...args, restaurantId: req.params.id }),
      ),
    );
  });
  return router;
}
