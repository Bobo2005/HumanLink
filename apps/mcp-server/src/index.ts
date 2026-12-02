import "dotenv/config";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createMcpServer } from "./server.js";

export * from "./guard.js";
export * from "./server.js";

const isDirectRun =
  Boolean(process.argv[1]) &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const port = Number(process.env.MCP_SERVER_PORT ?? 3001);
  const server = createMcpServer();
  server.listen(port, () => {
    console.log(`HumanLink MCP Guard Server listening on http://localhost:${port}/mcp`);
  });
}
