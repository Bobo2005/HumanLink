import { IncomingMessage, Server, ServerResponse, createServer } from "node:http";
import { z } from "zod";
import {
  GuardDependencies,
  getAgentStatus,
  listVerifiedCounterparties,
  payWithGuard,
  requestZkpAttestation,
} from "./guard.js";

const JsonRpcRequestSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number(), z.null()]).optional(),
  method: z.string(),
  params: z.record(z.unknown()).optional(),
});

const AttestationArgsSchema = z.object({
  payeeId: z.string().min(1),
  attribute: z.enum(["jurisdiction:EU_EEA", "age:>=18"]).default("jurisdiction:EU_EEA"),
});

const PayToolArgsSchema = z.object({
  agentId: z.string().optional(),
  payeeId: z.string().min(1),
  amountCcd: z.number(),
  actionDescription: z.string().min(1),
  zkpProof: z.any().optional(),
  resourceUrl: z.string().url().optional(),
});

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const text = Buffer.concat(chunks).toString("utf8").trim();
  return text ? JSON.parse(text) : {};
}

export function createMcpServer(deps?: Partial<GuardDependencies>): Server {
  return createServer(async (req, res) => {
    if (req.method === "OPTIONS") {
      sendJson(res, 204, {});
      return;
    }

    const url = new URL(req.url ?? "/", "http://localhost");
    if (req.method === "GET" && url.pathname === "/health") {
      sendJson(res, 200, { ok: true, service: "humanlink-mcp-server", network: "testnet" });
      return;
    }

    if (req.method !== "POST" || url.pathname !== "/mcp") {
      sendJson(res, 404, { error: "Use POST /mcp or GET /health" });
      return;
    }

    try {
      const rpc = JsonRpcRequestSchema.parse(await readJson(req));
      const id = rpc.id ?? null;

      if (rpc.method === "initialize") {
        sendJson(res, 200, {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: "2024-11-05",
            capabilities: { tools: {} },
            serverInfo: { name: "humanlink-mcp-guard", version: "0.1.0" },
          },
        });
        return;
      }

      if (rpc.method === "tools/list") {
        sendJson(res, 200, {
          jsonrpc: "2.0",
          id,
          result: {
            tools: [
              {
                name: "get_agent_status",
                description:
                  "Get the agent's Verified-by-Concordium status, Kill Switch state, and active policyVersion/policyHash.",
                inputSchema: {
                  type: "object",
                  properties: { agentId: { type: "string" } },
                },
              },
              {
                name: "list_verified_counterparties",
                description:
                  "List CIS-8004 Verified-by-Concordium counterparties available for compliant payments.",
                inputSchema: {
                  type: "object",
                  properties: {},
                },
              },
              {
                name: "request_zkp_attestation",
                description:
                  "Request a trusted Owner-signed Ed25519 Concordium ZKP attribute attestation for a CIS-8004 verified counterparty (never reveals raw PII).",
                inputSchema: {
                  type: "object",
                  required: ["payeeId"],
                  properties: {
                    payeeId: {
                      type: "string",
                      description: "CIS-8004 verified counterparty agentId (e.g. ccd-agent-vendor-01)",
                    },
                    attribute: {
                      type: "string",
                      enum: ["jurisdiction:EU_EEA", "age:>=18"],
                      description: "Built-in Concordium ZKP attribute statement to attest.",
                    },
                  },
                },
              },
              {
                name: "pay_with_guard",
                description:
                  "Run the 4-step fail-closed HumanLink gate (Kill Switch -> CIS-8004 Badge -> Concordium ZKP -> Max Amount) before executing a sponsored x402 payment and writing an on-chain receipt.",
                inputSchema: {
                  type: "object",
                  required: ["payeeId", "amountCcd", "actionDescription"],
                  properties: {
                    agentId: { type: "string" },
                    payeeId: { type: "string" },
                    amountCcd: { type: "number" },
                    actionDescription: { type: "string" },
                    resourceUrl: {
                      type: "string",
                      description: "Optional x402 HTTP 402 protected vendor URL to settle and unlock.",
                    },
                    zkpProof: {
                      type: "object",
                      description:
                        "Signed Concordium ZKP attribute attestation object returned by request_zkp_attestation.",
                    },
                  },
                },
              },
            ],
          },
        });
        return;
      }

      if (rpc.method === "tools/call") {
        const params = rpc.params ?? {};
        const toolName = String(params.name ?? "");
        const args = (params.arguments as Record<string, unknown> | undefined) ?? {};

        if (toolName === "get_agent_status") {
          const agentId = typeof args.agentId === "string" ? args.agentId : "ccd-agent-001";
          const status = getAgentStatus(agentId, deps?.getStore ? { getStore: deps.getStore } : undefined);
          sendJson(res, 200, {
            jsonrpc: "2.0",
            id,
            result: {
              content: [{ type: "text", text: JSON.stringify(status, null, 2) }],
              structuredContent: status,
            },
          });
          return;
        }

        if (toolName === "list_verified_counterparties") {
          const list = listVerifiedCounterparties(
            deps?.listCounterparties ? { listCounterparties: deps.listCounterparties } : undefined
          );
          sendJson(res, 200, {
            jsonrpc: "2.0",
            id,
            result: {
              content: [{ type: "text", text: JSON.stringify(list, null, 2) }],
              structuredContent: list,
            },
          });
          return;
        }

        if (toolName === "request_zkp_attestation") {
          const parsedArgs = AttestationArgsSchema.parse(args);
          const attestation = await requestZkpAttestation(
            parsedArgs,
            deps?.resolveBadge ? { resolveBadge: deps.resolveBadge } : undefined
          );
          sendJson(res, 200, {
            jsonrpc: "2.0",
            id,
            result: {
              isError: !attestation.issued,
              content: [{ type: "text", text: JSON.stringify(attestation, null, 2) }],
              structuredContent: attestation,
            },
          });
          return;
        }

        if (toolName === "pay_with_guard") {
          const parsedArgs = PayToolArgsSchema.parse(args);

          const result = await payWithGuard(
            {
              agentId: parsedArgs.agentId,
              payeeId: parsedArgs.payeeId,
              amountCcd: parsedArgs.amountCcd,
              actionDescription: parsedArgs.actionDescription,
              zkpProof: parsedArgs.zkpProof,
              resourceUrl: parsedArgs.resourceUrl,
            },
            deps
          );

          sendJson(res, 200, {
            jsonrpc: "2.0",
            id,
            result: {
              isError: result.blocked,
              content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
              structuredContent: result,
            },
          });
          return;
        }

        sendJson(res, 200, {
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: `Unknown tool: ${toolName}` },
        });
        return;
      }

      sendJson(res, 200, {
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Method not found: ${rpc.method}` },
      });
    } catch (err) {
      sendJson(res, 400, {
        jsonrpc: "2.0",
        id: null,
        error: {
          code: -32600,
          message: err instanceof Error ? err.message : "Invalid MCP request",
        },
      });
    }
  });
}
