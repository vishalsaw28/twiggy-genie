import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { profile, token } from "@twiggy/contracts/auth";
import { fixture, integration } from "../testing.js";
integration("Authentication", () => {
  if (process.env.RUN_SERVICES !== "true") return;
  const { api, user, advance } = fixture();
  const login = { email: randomUUID() + "@example.test", password: randomUUID() };
  const registration = {
    ...login,
    diet: "veg",
    budget: 500,
    allergens: ["milk"],
    address: { city: "Delhi", line1: "11 Test Street", latitude: 28.61, longitude: 77.21 },
  };
  it("registers, authenticates and never exposes the password hash", async () => {
    await api.post("/api/auth/register").send(login).expect(400);
    await api.post("/api/auth/register").send(registration).expect(201);
    await api.post("/api/auth/register").send(registration).expect(409);
    await api
      .post("/api/auth/login")
      .send({ ...login, password: randomUUID() })
      .expect(401);
    const r = await api.post("/api/auth/login").send(login).expect(200);
    const result = await api
      .get("/api/profile")
      .set("Authorization", "Bearer " + token.parse(r.body).token)
      .expect(200);
    expect(profile.parse(result.body).allergens).toEqual(["dairy"]);
  }, 15000);
  it("isolates fresh eval users and disallows forged identities", async () => {
    const a = await user({ diet: "eggetarian" }),
      b = await user({ diet: "eggetarian" });
    expect(a).not.toBe(b);
    await api
      .patch("/api/profile")
      .set("Authorization", a)
      .send({ userId: "someone", budget: 1 })
      .expect(400);
    await api.patch("/api/profile").set("Authorization", a).send({ budget: 1 }).expect(200);
    const other = await api.get("/api/profile").set("Authorization", b).expect(200);
    expect(profile.parse(other.body)).toMatchObject({
      budget: 10000,
      diet: "eggetarian",
      address: { city: "Bengaluru" },
    });
    await api.get("/api/profile").expect(401);
    await api
      .get("/api/profile")
      .set("Authorization", a + "a")
      .expect(401);
    advance(3601);
    await api.get("/api/profile").set("Authorization", a).expect(401);
  });
  it("validates all eval profile fields and rate limits", async () => {
    for (const bad of [
      { diet: "keto" },
      { budget: 0 },
      { city: "Atlantis" },
      { allergens: ["unknown"] },
      { id: "victim" },
    ]) {
      await api
        .post("/api/eval/token")
        .send({ diet: "jain", allergens: [], city: "Pune", budget: 300, ...bad })
        .expect(400);
    }
    for (let i = 0; i < 51; i++) await api.post("/api/eval/token").send({});
    await api.post("/api/eval/token").send({}).expect(429);
  });
});
