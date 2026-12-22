import { Router } from "express";
import { mutation, previewInput, placeInput, orderInput, empty } from "@twiggy/contracts/cart";
import { identity } from "../auth/authMiddleware.js";
import { viewCart, changeCart } from "../commerce/cartService.js";
import { parse, type Context } from "../http.js";
import { previewOrder, placeOrder, track, cancel } from "./orderService.js";
export function orderRoutes(ctx: Context) {
  const router = Router();
  router.get("/cart", async (_req, res) => {
    res.json(await viewCart(ctx, identity(res).userId));
  });
  router.post("/cart/items", async (req, res) => {
    res.json(await changeCart(ctx, identity(res).userId, parse(mutation, req.body)));
  });
  router.post("/orders/preview", async (req, res) => {
    res.json(
      await previewOrder(
        ctx,
        identity(res).userId,
        parse(previewInput, req.body ?? {}).acknowledgement,
      ),
    );
  });
  router.post("/orders", async (req, res) => {
    res
      .status(201)
      .json(
        await placeOrder(ctx, identity(res).userId, parse(placeInput, req.body).confirmationId),
      );
  });
  router.get("/orders/:orderId", async (req, res) => {
    res.json(await track(ctx.db, identity(res).userId, parse(orderInput, req.params).orderId));
  });
  router.post("/orders/:orderId/cancel", async (req, res) => {
    parse(empty, req.body ?? {});
    res.json(await cancel(ctx, identity(res).userId, parse(orderInput, req.params).orderId));
  });
  return router;
}
