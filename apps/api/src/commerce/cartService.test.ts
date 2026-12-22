import { expect, it } from "vitest";
import { cart } from "@twiggy/contracts/cart";
import { fixture, integration } from "../testing.js";
integration("Cart", () => {
  if (process.env.RUN_SERVICES !== "true") return;
  const { api, user } = fixture();
  const add = (
    a: string,
    dishId: string,
    quantity = 1,
    constraints: Record<string, unknown> = {},
  ) => api.post("/api/cart/items").set("Authorization", a).send({ dishId, quantity, constraints });
  it("rejects closed, unknown and unsafe dishes, invalid quantities and attempts to override diet", async () => {
    const a = await user({ diet: "veg", allergens: ["tree nuts"] });
    await add(a, "D0301").expect(409);
    await add(a, "D9999").expect(404);
    await add(a, "D0002", 1, { diet: "nonveg" }).expect(409);
    await add(a, "D0003").expect(409);
    await add(a, "D0001", 1, { diet: "jain" }).expect(409);
    await add(a, "D0001", 1, { maxEta: 1 }).expect(409);
    for (const n of [-1, 0, 1.5, 51]) await add(a, "D0001", n).expect(400);
    await add(a, "D0001", 1, { budget: 500, allergens: ["wheat"] }).expect(200);
    await add(a, "D0001", 1, { budget: 1000 }).expect(409);
    await add(a, "D0151").expect(409);
    const b = await user({ budget: 340 });
    await add(b, "D0001", 1, { budget: 400 }).expect(409);
    expect(
      cart.parse((await api.get("/api/cart").set("Authorization", b)).body).items,
    ).toHaveLength(0);
    expect(cart.parse((await api.get("/api/cart").set("Authorization", a)).body).subtotal).toBe(
      343,
    );
  });
  it("serializes simultaneous first adds", async () => {
    const a = await user();
    await Promise.all([add(a, "D0001").expect(200), add(a, "D0001").expect(200)]);
    expect(cart.parse((await api.get("/api/cart").set("Authorization", a)).body).subtotal).toBe(
      686,
    );
  });
});
