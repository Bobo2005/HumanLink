import { IncomingMessage, Server, ServerResponse, createServer } from "node:http";
import { TransactionHash } from "@concordium/web-sdk";
import { createTestnetClient, resolveAgentBadge } from "@humanlink/concordium";
import { ReadReceiptResult, readOnChainReceipt } from "@humanlink/payments";
import { z } from "zod";
import { PolicyStore } from "./policy-store.js";

export interface PaymentTxVerificationResult {
  verified: boolean;
  txHash: string;
  blockHash?: string;
  transactionType?: string;
  explorerUrl?: string;
  reason?: string;
}

export interface ApiServerOptions {
  verifyPaymentTx?: (txHash: string) => Promise<PaymentTxVerificationResult>;
  verifyReceiptOnChain?: (txHash: string) => Promise<ReadReceiptResult>;
}

const DEFAULT_VERIFIED_VENDOR_ADDR = "3Bt2cjgdcM9CoBxMPNvJS7AULPyfxTJVnND3CTFYnYRyYptnYa";
const DEFAULT_UNVERIFIED_VENDOR_ADDR = "3Nfv3stEqBvpTPwRuQTWE4B8NnkjbcAot9fNmgmfjRGdhdhnoz";

async function defaultVerifyPaymentTx(txHash: string): Promise<PaymentTxVerificationResult> {
  const cleanHash = txHash.trim();
  if (!/^[a-fA-F0-9]{64}$/.test(cleanHash)) {
    return {
      verified: false,
      txHash: cleanHash,
      reason: "Invalid Concordium transaction hash format.",
    };
  }

  try {
    const receipt = await readOnChainReceipt(cleanHash);
    return {
      verified: receipt.finalized,
      txHash: receipt.txHash,
      blockHash: receipt.blockHash,
      transactionType: receipt.transactionType,
      explorerUrl: receipt.explorerUrl,
    };
  } catch {
    // Fallback for plain Transfer (e.g., Before mode unguarded transfer without HumanLink memo)
    try {
      const client = createTestnetClient();
      const status = await client.getBlockItemStatus(TransactionHash.fromHexString(cleanHash));
      if (status.status === "finalized") {
        const summary = status.outcome.summary as unknown as Record<string, unknown>;
        return {
          verified: true,
          txHash: cleanHash,
          blockHash: status.outcome.blockHash.toString(),
          transactionType: String(summary.transactionType ?? "transfer"),
          explorerUrl: `https://ccdexplorer.io/testnet/transaction/${cleanHash}`,
        };
      }
      return {
        verified: false,
        txHash: cleanHash,
        reason: `Transaction ${cleanHash} is not finalized on Concordium Testnet (status: ${status.status}).`,
      };
    } catch (err) {
      return {
        verified: false,
        txHash: cleanHash,
        reason: err instanceof Error ? err.message : "Failed to verify transaction on Concordium Testnet.",
      };
    }
  }
}

const UpdatePolicyBodySchema = z.object({
  agentId: z.string().min(1).default("ccd-agent-001"),
  maxAmountCcd: z.number().nonnegative().optional(),
  verifiedCounterpartyOnly: z.boolean().optional(),
  requiredZkpAttribute: z.string().min(1).optional(),
  isPaused: z.boolean().optional(),
});

const KillSwitchBodySchema = z.object({
  agentId: z.string().min(1).default("ccd-agent-001"),
  isPaused: z.boolean(),
});

function sendJson(
  res: ServerResponse,
  statusCode: number,
  body: unknown,
  extraHeaders?: Record<string, string>
): void {
  const payload = JSON.stringify(body, null, 2);
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-PAYMENT-TX, X-402-PAYMENT-PROOF",
    ...extraHeaders,
  });
  res.end(payload);
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) {
    return {};
  }
  return JSON.parse(raw);
}

function normalizeApiPath(rawPath: string): string {
  let normalized = rawPath.replace(/\/{2,}/g, "/");
  if (normalized.startsWith("/api/api/") || normalized === "/api/api") {
    normalized = normalized.slice(4);
  }
  if (/^\/(agent|receipts|audit-bundle|policy|kill-switch)(\/|$)/.test(normalized)) {
    return `/api${normalized}`;
  }
  return normalized;
}

export function createApiServer(
  store = new PolicyStore(),
  options?: ApiServerOptions
): Server {
  const verifyPaymentTx = options?.verifyPaymentTx ?? defaultVerifyPaymentTx;
  const verifyReceiptOnChain = options?.verifyReceiptOnChain ?? ((txHash: string) => readOnChainReceipt(txHash));

  return createServer(async (req, res) => {
    if (req.method === "OPTIONS") {
      sendJson(res, 204, {});
      return;
    }

    const url = new URL(req.url ?? "/", "http://localhost");
    const path = normalizeApiPath(url.pathname);

    try {
      if (req.method === "GET" && path === "/health") {
        sendJson(res, 200, { ok: true, service: "humanlink-api", network: "testnet" });
        return;
      }

      if (req.method === "GET" && path === "/.well-known/agent.json") {
        const overview = store.getAgentState("ccd-agent-001");
        const mcpPort = process.env.MCP_SERVER_PORT ?? "3001";
        const publicBase = (process.env.PUBLIC_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
        const card = overview.agentCard ?? {
          agentId: overview.agentId,
          name: "HumanLink Primary Agent",
          badgeId: overview.badgeId,
          verifiedByConcordium: overview.verifiedByConcordium,
          network: "testnet" as const,
          mcpEndpoint: `http://localhost:${mcpPort}/mcp`,
          a2aEndpoint: `${publicBase}/.well-known/agent.json`,
          walletAddress: process.env.AGENT_WALLET_ADDRESS?.trim() ?? "",
          policyVersion: overview.activePolicy.policyVersion,
          policyHash: overview.activePolicy.policyHash,
          updatedAt: overview.activePolicy.updatedAt,
        };
        sendJson(res, 200, {
          ...card,
          policyVersion: overview.activePolicy.policyVersion,
          policyHash: overview.activePolicy.policyHash,
          isPaused: overview.activePolicy.isPaused,
          updatedAt: overview.activePolicy.updatedAt,
          cis8004Contract: "<12802,0>",
          explorerContractUrl: "https://ccdexplorer.io/testnet/contract/12802/0",
          x402Enabled: true,
        });
        return;
      }

      if (req.method === "GET" && path.startsWith("/api/receipts/verify/")) {
        const txHash = decodeURIComponent(path.slice("/api/receipts/verify/".length)).trim();
        if (!/^[a-fA-F0-9]{64}$/.test(txHash)) {
          sendJson(res, 400, {
            verified: false,
            error: "Invalid Concordium transaction hash format.",
          });
          return;
        }
        try {
          const decoded = await verifyReceiptOnChain(txHash);
          sendJson(res, 200, {
            verified: true,
            finalized: decoded.finalized,
            txHash: decoded.txHash,
            blockHash: decoded.blockHash,
            transactionType: decoded.transactionType,
            explorerUrl: decoded.explorerUrl,
            onChainPayload: decoded.payload,
          });
        } catch (err) {
          sendJson(res, 404, {
            verified: false,
            txHash,
            error:
              err instanceof Error
                ? err.message
                : "Could not decode HumanLink receipt from Concordium Testnet.",
          });
        }
        return;
      }

      if (req.method === "GET" && path.startsWith("/api/agent/")) {
        const agentId = decodeURIComponent(path.slice("/api/agent/".length)).trim();
        if (!agentId) {
          sendJson(res, 400, { error: "Missing agentId" });
          return;
        }
        sendJson(res, 200, store.getAgentState(agentId));
        return;
      }

      if (req.method === "GET" && path.startsWith("/api/receipts/")) {
        const agentId = decodeURIComponent(path.slice("/api/receipts/".length)).trim();
        if (!agentId) {
          sendJson(res, 400, { error: "Missing agentId" });
          return;
        }
        const receipts = store.getReceipts(agentId);
        sendJson(res, 200, { agentId, count: receipts.length, receipts });
        return;
      }

      if (req.method === "GET" && path.startsWith("/api/audit-bundle/")) {
        const agentId = decodeURIComponent(path.slice("/api/audit-bundle/".length)).trim();
        if (!agentId) {
          sendJson(res, 400, { error: "Missing agentId" });
          return;
        }
        const bundle = store.getAuditBundle(agentId);
        sendJson(res, 200, bundle, {
          "Content-Disposition": `attachment; filename="humanlink-audit-${agentId}.json"`,
        });
        return;
      }

      if (req.method === "POST" && path === "/api/policy") {
        const body = UpdatePolicyBodySchema.parse(await readJsonBody(req));
        const updated = store.updatePolicy(body);
        sendJson(res, 200, updated);
        return;
      }

      if (req.method === "POST" && path === "/api/kill-switch") {
        const body = KillSwitchBodySchema.parse(await readJsonBody(req));
        const updated = store.toggleKillSwitch(body.agentId, body.isPaused);
        sendJson(res, 200, updated);
        return;
      }

      if (
        req.method === "GET" &&
        (path === "/vendor/market-data" || path === "/vendor/unverified-feed")
      ) {
        const isVerifiedVendor = path === "/vendor/market-data";
        const payeeId = isVerifiedVendor ? "ccd-agent-vendor-01" : "unverified-vendor-99";
        const badgeRecord = isVerifiedVendor ? resolveAgentBadge(payeeId).record : undefined;
        const payeeAddress = isVerifiedVendor
          ? badgeRecord?.walletAddress ||
            process.env.VERIFIED_VENDOR_ADDRESS?.trim() ||
            DEFAULT_VERIFIED_VENDOR_ADDR
          : process.env.UNVERIFIED_VENDOR_ADDRESS?.trim() || DEFAULT_UNVERIFIED_VENDOR_ADDR;
        const amountCcd = 0.01;

        const challengePayload = {
          error: "Payment Required",
          protocol: "x402" as const,
          network: "concordium-testnet" as const,
          payeeId,
          payeeAddress,
          amountCcd,
          currency: "CCD" as const,
          memoRequired: isVerifiedVendor,
        };

        const rawHeader =
          req.headers["x-payment-tx"] ?? req.headers["x-402-payment-proof"];
        const txHash = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;

        if (!txHash || !txHash.trim()) {
          sendJson(res, 402, challengePayload, {
            "WWW-Authenticate": `x402 network="concordium-testnet", payee="${payeeId}", amount="${amountCcd} CCD"`,
          });
          return;
        }

        const verification = await verifyPaymentTx(txHash.trim());
        if (!verification.verified) {
          sendJson(res, 402, {
            ...challengePayload,
            error: verification.reason ?? "Payment proof not verified on Concordium Testnet",
          });
          return;
        }

        sendJson(res, 200, {
          vendor: payeeId,
          verifiedVendor: isVerifiedVendor,
          protocol: "x402",
          network: "concordium-testnet",
          settledTxHash: verification.txHash,
          verifiedOnChain: true,
          explorerUrl:
            verification.explorerUrl ??
            `https://ccdexplorer.io/testnet/transaction/${verification.txHash}`,
          data: {
            pair: "CCD/EUR",
            spotPrice: 0.0042,
            volume24hEur: 1482500,
            source: isVerifiedVendor
              ? "EU-Regulated Concordium Market Oracle"
              : "Unverified Third-Party Feed",
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      sendJson(res, 404, { error: `Route not found: ${req.method} ${path}` });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Bad Request";
      sendJson(res, 400, { error: message });
    }
  });
}
