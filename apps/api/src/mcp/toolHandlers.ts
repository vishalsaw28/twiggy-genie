import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { tools, type ToolName } from "@twiggy/contracts/mcp";
import { getMenu, search } from "../catalog/catalogService.js";
import { changeCart, viewCart } from "../commerce/cartService.js";
import { cancel, placeOrder, previewOrder, track } from "../orders/orderService.js";
import { parse, Problem, type Context } from "../http.js";

export function registerCommerce(server: McpServer, ctx: Context, userId: string) {
  const handlers = {
    search_restaurants: (v: unknown) =>
      search(ctx, userId, parse(tools.search_restaurants.inputSchema, v)),
    get_menu: (v: unknown) => getMenu(ctx, userId, parse(tools.get_menu.inputSchema, v)),
    add_to_cart: (v: unknown) => changeCart(ctx, userId, parse(tools.add_to_cart.inputSchema, v)),
    view_cart: (v: unknown) => {
      parse(tools.view_cart.inputSchema, v);
      return viewCart(ctx, userId);
    },
    preview_order: (v: unknown) =>
      previewOrder(ctx, userId, parse(tools.preview_order.inputSchema, v).acknowledgement),
    place_order: (v: unknown) =>
      placeOrder(ctx, userId, parse(tools.place_order.inputSchema, v).confirmationId),
    track_order: (v: unknown) =>
      track(ctx.db, userId, parse(tools.track_order.inputSchema, v).orderId),
    cancel_order: (v: unknown) =>
      cancel(ctx, userId, parse(tools.cancel_order.inputSchema, v).orderId),
  } satisfies Record<ToolName, (v: unknown) => Promise<unknown>>;
  for (const [name, handler] of Object.entries(handlers)) {
    if (!isTool(name)) throw Error("Missing tool schema");
    const definition: {
      inputSchema: import("zod").ZodObject;
      outputSchema: import("zod").ZodObject;
      description: string;
    } = tools[name];
    server.registerTool(name, definition, async (args: unknown): Promise<CallToolResult> => {
      try {
        const structuredContent = definition.outputSchema.parse(await handler(args));
        return {
          structuredContent,
          content: [{ type: "text", text: JSON.stringify(structuredContent) }],
        };
      } catch (error) {
        const message =
          error instanceof Problem ? error.message : "Tool request failed. Please try again.";
        return { isError: true, content: [{ type: "text", text: message }] };
      }
    });
  }
}
function isTool(name: string): name is ToolName {
  return Object.hasOwn(tools, name);
}
