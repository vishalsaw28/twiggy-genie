import { expect, it } from "vitest";
import { menu, results } from "@twiggy/contracts/catalog";
import { fixture, integration } from "../testing.js";
import { isOpen, travel } from "./catalogService.js";
it("checks both availability signals and overnight IST boundaries", () => {
  const row = { openHours: "18:00-02:00", isOpen: true };
  const at = (time: string) => new Date("2026-01-01T" + time + ":00+05:30");
  expect(isOpen(row, at("18:00"))).toBe(true);
  expect(isOpen(row, at("01:59"))).toBe(true);
  expect(isOpen(row, at("02:00"))).toBe(false);
  expect(isOpen({ ...row, isOpen: false }, at("22:00"))).toBe(false);
  expect(isOpen({ ...row, openHours: "25:00-33:00" }, at("22:00"))).toBe(false);
  expect(travel({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 }, 20)).toBe(334);
});
integration("Catalog", () => {
  if (process.env.RUN_SERVICES !== "true") return;
  const { api, user } = fixture();
  it("combines menu filters, travel time and profile diet", async () => {
    const a = await user({ diet: "veg" });
    const r = await api
      .get("/api/restaurants/R001/menu?diet=nonveg&minSpice=4")
      .set("Authorization", a)
      .expect(200);
    const dishes = menu.parse(r.body).dishes;
    expect(dishes.every((d) => d.vegType === "VEG" && d.spiceLevel >= 4)).toBe(true);
    const first = dishes.find((d) => d.id === "D0001");
    expect(first?.eta).toBe(
      10 +
        travel(
          { latitude: 13.04221, longitude: 77.61355 },
          { latitude: 12.9716, longitude: 77.5946 },
          20,
        ),
    );
    const matches = await api
      .get("/api/restaurants?cuisine=South%20Indian&minRating=4.5&maxPrice=343&maxEta=50")
      .set("Authorization", a)
      .expect(200);
    const list = results.parse(matches.body).restaurants;
    expect(list.some((r) => r.id === "R001")).toBe(true);
    expect(
      list.every(
        (r) =>
          r.rating >= 4.5 &&
          r.fromPrice <= 343 &&
          r.eta <= 50 &&
          r.isOpen &&
          r.city === "Bengaluru",
      ),
    ).toBe(true);
    await api.get("/api/restaurants/R999/menu").set("Authorization", a).expect(404);
    await api.get("/api/restaurants?allergens=unknown").set("Authorization", a).expect(400);
  });
});
