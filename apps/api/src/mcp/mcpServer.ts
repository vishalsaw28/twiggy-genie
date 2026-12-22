import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { RequestHandler } from "express";
import { identity } from "../auth/authMiddleware.js";
import type { Context } from "../http.js";
import { registerCommerce } from "./toolHandlers.js";
export function mcpEndpoint(ctx: Context): RequestHandler {
  return async (req, res) => {
    if (req.method !== "POST") {
      res.set("Allow", "POST").sendStatus(405);
      return;
    }
    const server = new McpServer({ name: "twiggy-genie", version: "1.0.0" });
    registerCommerce(server, ctx, identity(res).userId);
    const transport = new StreamableHTTPServerTransport({
      enableJsonResponse: true,
    });
    res.once("close", () => void server.close());
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  };
}
