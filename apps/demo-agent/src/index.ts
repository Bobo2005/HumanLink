import "dotenv/config";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runAfterMode, runBeforeMode } from "./runner.js";

export * from "./llm.js";
export * from "./runner.js";

async function main(): Promise<void> {
  const modeArg = process.argv.find((a) => a.startsWith("--mode="));
  const mode = modeArg ? modeArg.split("=")[1] : "after";
  const apiBaseUrl = (process.env.POLICY_STORE_URL ?? "http://127.0.0.1:3002").replace(/\/$/, "");

  if (mode === "before") {
    const res = await runBeforeMode({
      resourceUrl: `${apiBaseUrl}/vendor/unverified-feed`,
    });
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  const mcpPort = process.env.MCP_SERVER_PORT ?? "3001";
  const mcpUrl = process.env.MCP_SERVER_URL ?? `http://127.0.0.1:${mcpPort}/mcp`;
  const res = await runAfterMode({
    mcpUrl,
    unverifiedResourceUrl: `${apiBaseUrl}/vendor/unverified-feed`,
    verifiedResourceUrl: `${apiBaseUrl}/vendor/market-data`,
  });
  console.error(`[HumanLink Demo Agent] Provider: ${res.provider} (${res.model})`);
  console.log(JSON.stringify(res, null, 2));
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main().catch((err) => {
    console.error("demo-agent failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
