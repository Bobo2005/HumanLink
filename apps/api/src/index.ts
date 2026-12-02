import "dotenv/config";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PolicyStore } from "./policy-store.js";
import { createApiServer } from "./server.js";

export * from "./policy-store.js";
export * from "./server.js";

const isDirectRun =
  Boolean(process.argv[1]) &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const port = Number(process.env.PORT ?? process.env.API_PORT ?? 3002);
  const store = new PolicyStore();
  const server = createApiServer(store);
  server.listen(port, () => {
    console.log(`HumanLink Policy Engine API listening on http://localhost:${port}`);
  });
}
