import "dotenv/config";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PolicyStore, createApiServer } from "@humanlink/api";
import { createMcpServer } from "./server.js";

/**
 * Combined Render/single-port HTTP server that mounts BOTH:
 * - Policy Engine & Audit REST API (/api/*)
 * - HumanLink MCP Guard Server (POST /mcp)
 * sharing the exact same PolicyStore instance on process.env.PORT.
 */
export function createCombinedServer(store = new PolicyStore()) {
  const apiServer = createApiServer(store);
  const mcpServer = createMcpServer({ getStore: () => store });

  return createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (req.method === "GET" && url.pathname === "/health") {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(
        JSON.stringify({
          ok: true,
          services: ["humanlink-api", "humanlink-mcp-server"],
          network: "testnet",
        })
      );
      return;
    }

    if (url.pathname === "/mcp") {
      mcpServer.emit("request", req, res);
      return;
    }

    apiServer.emit("request", req, res);
  });
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const port = Number(process.env.PORT ?? process.env.API_PORT ?? 3002);
  const server = createCombinedServer();
  server.listen(port, () => {
    console.log(
      `HumanLink Combined Server (API + MCP) listening on http://localhost:${port} (/api/* and /mcp)`
    );
  });
}
