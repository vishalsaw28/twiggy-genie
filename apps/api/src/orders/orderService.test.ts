import { expect, it } from "vitest";
import { order, preview } from "@twiggy/contracts/cart";
import { fixture, integration } from "../testing.js";
import { simulate } from "./orderSimulator.js";
integration("Order safety", () => {
  if (process.env.RUN_SERVICES !== "true") return;
  const { api, user, advance, ctx } = fixture();
  const add = (a: string, quantity = 1) =>
    api
      .post("/api/cart/items")
      .set("Authorization", a)
      .send({ dishId: "D0001", quantity })
      .expect(200);
  const review = async (a: string, acknowledgement?: string) =>
    preview.parse(
      (
        await api
          .post("/api/orders/preview")
          .set("Authorization", a)
          .send({ acknowledgement })
          .expect(200)
      ).body,
    );
  const place = (a: string, confirmationId?: string) =>
    api.post("/api/orders").set("Authorization", a).send({ confirmationId });
  it("rejects missing, foreign, expired, changed and refreshed confirmations", async () => {
    const a = await user(),
      b = await user();
    await add(a);
    await place(a).expect(400);
    const first = await review(a);
    await place(b, first.confirmationId).expect(409);
    advance(300);
    await place(a, first.confirmationId).expect(409);
    const second = await review(a);
    await add(a);
    await place(a, second.confirmationId).expect(409);
    const third = await review(a);
    await api.patch("/api/profile").set("Authorization", a).send({ budget: 100 }).expect(200);
    await place(a, third.confirmationId).expect(409);
    await api.post("/api/orders/preview").set("Authorization", a).send({}).expect(409);
  });
  it("uses the regular preview at exactly ₹2,000 and invalidates older previews", async () => {
    const a = await user();
    try {
      await ctx.db.dish.update({ where: { id: "D0001" }, data: { price: 200 } });
      await add(a, 10);
      const first = await review(a),
        latest = await review(a);
      expect(latest.requiresAdditionalConfirmation).toBe(false);
      await place(a, first.confirmationId).expect(409);
      await place(a, latest.confirmationId).expect(201);
    } finally {
      await ctx.db.dish.update({ where: { id: "D0001" }, data: { price: 343 } });
    }
  });
  it("rechecks restaurant and catalog facts before placement", async () => {
    const a = await user({ diet: "veg" });
    await add(a);
    const { confirmationId } = await review(a);
    try {
      await ctx.db.restaurant.update({ where: { id: "R001" }, data: { isOpen: false } });
      await place(a, confirmationId).expect(409);
      await ctx.db.restaurant.update({ where: { id: "R001" }, data: { isOpen: true } });
      await ctx.db.dish.update({ where: { id: "D0001" }, data: { vegType: "NONVEG" } });
      await place(a, confirmationId).expect(409);
    } finally {
      await ctx.db.restaurant.update({ where: { id: "R001" }, data: { isOpen: true } });
      await ctx.db.dish.update({ where: { id: "D0001" }, data: { vegType: "VEG" } });
    }
  });
  it("requires two separate steps above ₹2000, prevents concurrent replay and stops after cancellation", async () => {
    const a = await user(),
      b = await user();
    await add(a, 6);
    const first = await review(a);
    expect(first.requiresAdditionalConfirmation).toBe(true);
    await place(a, first.confirmationId).expect(409);
    const second = await review(a, first.confirmationId);
    expect(second.requiresAdditionalConfirmation).toBe(false);
    const responses = await Promise.all([
      place(a, second.confirmationId),
      place(a, second.confirmationId),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
    const id = order.parse(responses.find((r) => r.status === 201)?.body).orderId;
    const url = "/api/orders/" + id;
    await api.get(url).set("Authorization", b).expect(404);
    await api
      .post(url + "/cancel")
      .set("Authorization", b)
      .expect(404);
    await api
      .post(url + "/cancel")
      .set("Authorization", a)
      .expect(200);
    advance(120);
    await simulate(ctx);
    expect(order.parse((await api.get(url).set("Authorization", a)).body).status).toBe("CANCELLED");
  });
  it("catches up after idle time and enforces the dispatch cutoff without a worker", async () => {
    const a = await user();
    await add(a);
    const placed = order.parse((await place(a, (await review(a)).confirmationId).expect(201)).body);
    const url = "/api/orders/" + placed.orderId;
    advance(90);
    await api
      .post(url + "/cancel")
      .set("Authorization", a)
      .expect(409);
    const results = await Promise.all([
      api.get(url).set("Authorization", a),
      api.get(url).set("Authorization", a),
    ]);
    for (const response of results) {
      const data = order.parse(response.body);
      expect(data.status).toBe("OUT_FOR_DELIVERY");
      expect(data.history.map((e) => Date.parse(e.at) - Date.parse(placed.history[0]!.at))).toEqual(
        [0, 30000, 60000, 90000],
      );
    }
    advance(30);
    expect(order.parse((await api.get(url).set("Authorization", a)).body).status).toBe("DELIVERED");
  });
  it("persists each due transition exactly once and denies cancellation at dispatch", async () => {
    const a = await user();
    await add(a);
    const placed = order.parse((await place(a, (await review(a)).confirmationId).expect(201)).body);
    const url = "/api/orders/" + placed.orderId;
    for (const [index, state] of [
      "ACCEPTED",
      "PREPARING",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
    ].entries()) {
      advance(30);
      await Promise.all([simulate(ctx), simulate(ctx)]);
      const result = order.parse((await api.get(url).set("Authorization", a)).body);
      expect(result.status).toBe(state);
      expect(result.history.length).toBe(index + 2);
      if (index >= 2)
        await api
          .post(url + "/cancel")
          .set("Authorization", a)
          .expect(409);
    }
  });
});
