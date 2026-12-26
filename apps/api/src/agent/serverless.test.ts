import { expect, it } from "vitest";
import request from "supertest";
import { event } from "@twiggy/contracts/chat";
import { fixture, integration } from "../testing.js";
import { createApp } from "../createApp.js";
import { beginTurn } from "./chatSession.js";
import { verify } from "../auth/authService.js";

integration("Vercel instances", () => {
  if (process.env.RUN_SERVICES !== "true") return;
  const { ctx, user, advance } = fixture();
  const instance = () =>
    request(createApp({ ...ctx, env: { ...ctx.env, VERCEL: "1", deployed: true } }));

  it("checks readiness and shares auth limits across instances behind one trusted proxy", async () => {
    const a = instance(),
      b = instance();
    await a.get("/ready").expect(200, { ok: true });
    await b.get("/internal/capabilities").expect(200, { demo: true });
    await a.get("/health").set("Origin", "https://untrusted.example.com").expect(403);
    const signIn = (api: ReturnType<typeof instance>, ip = "192.0.2.1") =>
      api.post("/api/auth/login").set("X-Forwarded-For", ip).send({});
    for (let i = 0; i < 12; i++) await signIn(a).expect(400);
    await signIn(b).expect(429);
    await signIn(b, "192.0.2.2").expect(400);
    advance(61);
    await signIn(b).expect(400);
  }, 15000);

  it("keeps turn state across cold starts with no listener and rejects replay and foreign replies", async () => {
    const a = await user(),
      b = await user();
    async function send(bearer: string, text: string, replyTo?: string) {
      const response = await instance()
        .post("/api/chat")
        .set("Authorization", bearer)
        .send({ text, replyTo })
        .expect(200);
      expect(response.text).not.toContain("confirmationId");
      const events = response.text
        .trim()
        .split("\n")
        .map((line) => event.parse(JSON.parse(line)));
      return {
        turn: events.find((e) => e.type === "preview")?.preview.turn,
        order: events.find((e) => e.type === "order")?.order.status,
        outcome: events.find((e) => e.type === "result")?.outcome,
      };
    }
    const first = await send(a, "order 10 dosas");
    expect(first.turn).toBeDefined();
    expect((await send(b, "yes", first.turn)).outcome).toBe("clarify");
    const second = await send(a, "yes", first.turn);
    expect(second.turn).toBeDefined();
    expect(second.order).toBeUndefined();
    expect((await send(a, "yes", second.turn)).order).toBe("PLACED");
    expect((await send(a, "yes", second.turn)).outcome).toBe("clarify");
    advance(120);
    expect((await send(a, "track")).order).toBe("DELIVERED");
  }, 30000);

  it("recovers abandoned turns and rejects writes from the original function", async () => {
    const { userId, bearer } = await verify(ctx, await user());
    const old = await beginTurn(ctx, userId, bearer);
    await expect(beginTurn(ctx, userId, bearer)).rejects.toMatchObject({ code: "BUSY" });
    advance(91);
    const current = await beginTurn(ctx, userId, bearer);
    await expect(old.finish()).rejects.toMatchObject({ code: "STALE" });
    await current.finish();
  });
});
