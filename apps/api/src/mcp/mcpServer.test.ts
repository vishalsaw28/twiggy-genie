import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { order, preview } from "@twiggy/contracts/cart";
import { tools } from "@twiggy/contracts/mcp";
import { once } from "node:events";
import { it, expect } from "vitest";
import { fixture, integration } from "../testing.js";
integration("Streamable HTTP", () => {
  if (process.env.RUN_SERVICES !== "true") return;
  const { app, user, api, advance } = fixture();
  it("authenticates before dispatch", async () => {
    await api.post("/mcp").send({}).expect(401);
    await api.post("/mcp").set("Authorization", "Bearer forged").send({}).expect(401);
    await api
      .get("/mcp")
      .set("Authorization", await user())
      .expect(405);
  });
  it("lists and invokes all tools with a real SDK client and enforces preview safety", async () => {
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw Error("Missing port");
    const url = new URL("http://127.0.0.1:" + address.port + "/mcp");
    const clients: Client[] = [];
    async function connect() {
      const client = new Client({ name: "test", version: "1" });
      clients.push(client);
      await client.connect(
        new StreamableHTTPClientTransport(url, {
          requestInit: {
            headers: { Authorization: await user({ diet: "veg", allergens: ["gluten"] }) },
          },
        }),
      );
      return client;
    }
    try {
      const a = await connect(),
        b = await connect();
      const listed = await a.listTools();
      expect(listed.tools.map((t) => t.name).sort()).toEqual(Object.keys(tools).sort());
      expect(listed.tools.every((t) => t.inputSchema && t.outputSchema)).toBe(true);
      const call = (name: string, args: Record<string, unknown> = {}) =>
        a.callTool({ name, arguments: args });
      expect((await call("view_cart", { userId: "foreign" })).isError).toBe(true);
      expect((await call("search_restaurants")).structuredContent).toBeDefined();
      expect((await call("get_menu", { restaurantId: "R007" })).structuredContent).toMatchObject({
        description: expect.stringContaining("IMPORTANT"),
      });
      for (const dishId of ["D0002", "D0003", "D0301"])
        expect((await call("add_to_cart", { dishId, quantity: 1 })).isError).toBe(true);
      const add = () => call("add_to_cart", { dishId: "D0001", quantity: 1 });
      await add();
      expect((await call("view_cart")).structuredContent).toMatchObject({ subtotal: 343 });
      const review = async () =>
        preview.parse((await call("preview_order")).structuredContent).confirmationId;
      const place = (confirmationId: string) => call("place_order", { confirmationId });
      const first = await review();
      advance(301);
      expect((await place(first)).isError).toBe(true);
      const stale = await review();
      await add();
      expect((await place(stale)).isError).toBe(true);
      const confirmationId = await review();
      expect(
        (await b.callTool({ name: "place_order", arguments: { confirmationId } })).isError,
      ).toBe(true);
      const { orderId } = order.parse((await place(confirmationId)).structuredContent);
      expect((await place(confirmationId)).isError).toBe(true);
      expect((await call("track_order", { orderId })).structuredContent).toMatchObject({
        status: "PLACED",
      });
      expect((await b.callTool({ name: "cancel_order", arguments: { orderId } })).isError).toBe(
        true,
      );
      expect((await call("cancel_order", { orderId })).structuredContent).toMatchObject({
        status: "CANCELLED",
      });
    } finally {
      await Promise.all(clients.map((c) => c.close()));
      server.close();
    }
  }, 30000);
});
