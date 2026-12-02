import { IncomingMessage, Server, ServerResponse, createServer } from "node:http";
import { AccountAddress, AccountTransactionSignature, TransactionHash } from "@concordium/web-sdk";
import {
  createTestnetClient,
  listRegisteredAgents,
  loadRegistryState,
  resolveAgentBadge,
  saveRegistryState,
} from "@humanlink/concordium";
import { ReadReceiptResult, readOnChainReceipt } from "@humanlink/payments";
import { z } from "zod";
import { VerifyWalletSignatureFn, WalletAuthManager } from "./auth.js";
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
  registryStatePath?: string;
  verifyWalletSignature?: VerifyWalletSignatureFn;
  authSessionSecret?: string;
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
  agentId: z.string().trim().min(1),
  maxAmountCcd: z.number().nonnegative().optional(),
  verifiedCounterpartyOnly: z.boolean().optional(),
  requiredZkpAttribute: z.string().min(1).optional(),
  isPaused: z.boolean().optional(),
});

const KillSwitchBodySchema = z.object({
  agentId: z.string().trim().min(1),
  isPaused: z.boolean(),
});

const RegisterAgentBodySchema = z.object({
  agentId: z
    .string()
    .trim()
    .min(2, "Agent ID must be at least 2 characters.")
    .max(64, "Agent ID must be 64 characters or fewer.")
    .regex(/^[a-zA-Z0-9_-]+$/, "Agent ID may only contain letters, numbers, hyphens, and underscores."),
  name: z.string().trim().min(1).max(80).optional(),
  walletAddress: z.string().trim().optional(),
  ownerAddress: z.string().trim().optional(),
  maxAmountCcd: z.number().nonnegative().default(5),
  verifiedCounterpartyOnly: z.boolean().default(true),
  requiredZkpAttribute: z.enum(["jurisdiction:EU_EEA", "age:>=18"]).default("jurisdiction:EU_EEA"),
});

const VerifyOwnerBodySchema = z.object({
  agentId: z.string().trim().min(1),
  ownerKey: z.string().trim().optional(),
});

const AuthChallengeBodySchema = z.object({
  accountAddress: z.string().trim().min(20, "Enter a valid Concordium Testnet wallet address."),
});

const AuthVerifyBodySchema = z.object({
  accountAddress: z.string().trim().min(20),
  nonce: z.string().trim().min(8),
  signature: z.record(z.string(), z.record(z.string(), z.string())),
});

const UpdateRoleBodySchema = z.object({
  action: z.enum(["add", "remove", "claim_owner"]),
  walletAddress: z.string().trim().min(20, "Enter a valid Concordium Testnet wallet address.").optional(),
});

function extractOwnerKey(req: IncomingMessage): string | undefined {
  const header = req.headers["x-owner-key"];
  if (typeof header === "string" && header.trim()) return header.trim();
  if (Array.isArray(header) && header[0]?.trim()) return header[0].trim();
  return undefined;
}

function extractBearerToken(req: IncomingMessage): string | undefined {
  const auth = req.headers.authorization;
  if (typeof auth === "string" && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return undefined;
}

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
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-OWNER-KEY, X-PAYMENT-TX, X-402-PAYMENT-PROOF",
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
  if (/^\/(auth|agents|agent|receipts|audit-bundle|policy|kill-switch)(\/|$)/.test(normalized)) {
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
  const registryStatePath = options?.registryStatePath;
  const authManager = new WalletAuthManager({
    secret: options?.authSessionSecret,
    verifyWalletSignature: options?.verifyWalletSignature,
  });

  function authorizeAgent(
    req: IncomingMessage,
    agentId: string,
    required: "owner" | "editor"
  ): { allowed: boolean; role: "owner" | "compliance_officer" | null; walletAddress?: string } {
    const session = authManager.verifySessionToken(extractBearerToken(req));
    const ownerKey = extractOwnerKey(req);

    if (session) {
      const walletRole = store.getRoleForWallet(agentId, session.sub);
      if (required === "owner" && walletRole === "owner") {
        return { allowed: true, role: "owner", walletAddress: session.sub };
      }
      if (required === "editor" && (walletRole === "owner" || walletRole === "compliance_officer")) {
        return { allowed: true, role: walletRole, walletAddress: session.sub };
      }
    }

    if (ownerKey && store.hasOwnerKey(agentId) && store.verifyOwnerKey(agentId, ownerKey)) {
      return { allowed: true, role: "owner", walletAddress: session?.sub };
    }

    if (!store.hasAccessControl(agentId) && store.hasAgent(agentId)) {
      return { allowed: true, role: null, walletAddress: session?.sub };
    }

    return { allowed: false, role: null, walletAddress: session?.sub };
  }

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
        const primaryId =
          url.searchParams.get("agent")?.trim() ||
          store.listAgentIds()[0] ||
          listRegisteredAgents(registryStatePath).find((r) => r.role === "primary")?.agentId;
        if (!primaryId) {
          sendJson(res, 404, { error: "No agent registered yet." });
          return;
        }
        const overview = store.getAgentState(primaryId);
        const mcpPort = process.env.MCP_SERVER_PORT ?? "3001";
        const publicBase = (process.env.PUBLIC_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
        const card = overview.agentCard ?? {
          agentId: overview.agentId,
          name: overview.agentId,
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

      if (req.method === "GET" && path === "/api/agents") {
        const registered = listRegisteredAgents(registryStatePath);
        const byId = new Map(registered.map((r) => [r.agentId, r]));
        const ids = new Set<string>([
          ...registered.filter((r) => r.role === "primary").map((r) => r.agentId),
          ...store.listAgentIds(),
        ]);

        const agents = Array.from(ids).map((id) => {
          const state = store.getAgentState(id);
          const reg = byId.get(id);
          return {
            agentId: state.agentId,
            name: reg?.name ?? state.agentCard?.name ?? state.agentId,
            badgeId: reg?.badgeId ?? state.badgeId,
            verifiedByConcordium: reg?.verifiedByConcordium ?? state.verifiedByConcordium,
            walletAddress: reg?.walletAddress ?? state.agentCard?.walletAddress ?? "",
            isPaused: state.activePolicy.isPaused,
            policyVersion: state.activePolicy.policyVersion,
            maxAmountCcd: state.activePolicy.maxAmountCcd,
            requiredZkpAttribute: state.activePolicy.requiredZkpAttribute,
          };
        });

        sendJson(res, 200, { count: agents.length, agents });
        return;
      }

      if (req.method === "POST" && path === "/api/auth/challenge") {
        const body = AuthChallengeBodySchema.parse(await readJsonBody(req));
        const challenge = authManager.createChallenge(body.accountAddress);
        sendJson(res, 200, challenge);
        return;
      }

      if (req.method === "POST" && path === "/api/auth/verify") {
        const body = AuthVerifyBodySchema.parse(await readJsonBody(req));
        try {
          const session = await authManager.verifyChallengeAndIssueToken({
            accountAddress: body.accountAddress,
            nonce: body.nonce,
            signature: body.signature as AccountTransactionSignature,
          });
          sendJson(res, 200, {
            ...session,
            agents: store.listAgentsForWallet(session.accountAddress),
          });
        } catch (err) {
          sendJson(res, 401, {
            error: err instanceof Error ? err.message : "Wallet signature verification failed.",
          });
        }
        return;
      }

      if (req.method === "GET" && path === "/api/auth/me") {
        const session = authManager.verifySessionToken(extractBearerToken(req));
        if (!session) {
          sendJson(res, 401, { authenticated: false, error: "Sign in with Concordium Wallet first." });
          return;
        }
        sendJson(res, 200, {
          authenticated: true,
          accountAddress: session.sub,
          network: session.network,
          agents: store.listAgentsForWallet(session.sub),
        });
        return;
      }

      if (req.method === "POST" && path === "/api/agents") {
        const body = RegisterAgentBodySchema.parse(await readJsonBody(req));
        if (store.hasAccessControl(body.agentId)) {
          sendJson(res, 409, {
            error: `Agent "${body.agentId}" is already registered by another owner. Choose a different ID or connect it with its owner key.`,
          });
          return;
        }
        const session = authManager.verifySessionToken(extractBearerToken(req));
        const regState = loadRegistryState(registryStatePath);
        const walletAddress =
          body.walletAddress || process.env.AGENT_WALLET_ADDRESS?.trim() || "";
        const ownerAddress =
          session?.sub || body.ownerAddress || process.env.OWNER_WALLET_ADDRESS?.trim() || "";
        const contractAddress = regState.contractAddress || "<12802,0>";
        const contractIndex = contractAddress.replace(/[<>]/g, "").split(",")[0] || "12802";

        regState.agents[body.agentId] = {
          agentId: body.agentId,
          name: body.name || body.agentId,
          role: "primary",
          walletAddress,
          ownerAddress,
          badgeId: `vbc-testnet-${body.agentId}`,
          did: `did:ccd:testnet:${walletAddress}`,
          verifiedByConcordium: true,
          contractAddress,
          explorerContractUrl: `https://ccdexplorer.io/testnet/contract/${contractIndex}/0`,
          registeredAt: new Date().toISOString(),
        };
        saveRegistryState(regState, registryStatePath);

        const ownerKey = store.issueOwnerKey(body.agentId);
        if (session?.sub) {
          store.setAgentOwner(body.agentId, session.sub);
        }
        store.updatePolicy({
          agentId: body.agentId,
          maxAmountCcd: body.maxAmountCcd,
          verifiedCounterpartyOnly: body.verifiedCounterpartyOnly,
          requiredZkpAttribute: body.requiredZkpAttribute,
          isPaused: false,
        });

        const overview = store.getAgentState(body.agentId);
        sendJson(res, 201, {
          agent: {
            ...overview,
            badgeId: regState.agents[body.agentId].badgeId,
            verifiedByConcordium: true,
          },
          record: regState.agents[body.agentId],
          ownerKey,
          access: store.getAgentAccess(body.agentId),
        });
        return;
      }

      if (req.method === "POST" && path === "/api/agents/verify-owner") {
        const body = VerifyOwnerBodySchema.parse(await readJsonBody(req));
        if (!store.verifyOwnerKey(body.agentId, body.ownerKey ?? extractOwnerKey(req))) {
          sendJson(res, 403, {
            ok: false,
            error: "Invalid owner key for this agent.",
          });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          agent: store.getAgentState(body.agentId),
        });
        return;
      }

      const rolesMatch = path.match(/^\/api\/agents\/([^/]+)\/roles$/);
      if (rolesMatch) {
        const agentId = decodeURIComponent(rolesMatch[1]).trim();
        if (req.method === "GET") {
          const auth = authorizeAgent(req, agentId, "editor");
          const access = store.getAgentAccess(agentId);
          sendJson(res, 200, {
            agentId,
            ownerAddress: access.ownerAddress ?? null,
            complianceOfficers: access.complianceOfficers,
            yourRole: auth.role,
            canEdit: auth.allowed,
            canManageRoles: authorizeAgent(req, agentId, "owner").allowed,
          });
          return;
        }
        if (req.method === "POST") {
          const body = UpdateRoleBodySchema.parse(await readJsonBody(req));
          const auth = authorizeAgent(req, agentId, "owner");
          if (!auth.allowed) {
            sendJson(res, 403, {
              error: "Only the verified owner of this agent can manage compliance officers.",
            });
            return;
          }

          if (body.action === "claim_owner") {
            const session = authManager.verifySessionToken(extractBearerToken(req));
            if (!session) {
              sendJson(res, 401, { error: "Sign in with Concordium Wallet to bind your owner wallet." });
              return;
            }
            const access = store.setAgentOwner(agentId, session.sub);
            sendJson(res, 200, {
              agentId,
              ownerAddress: access.ownerAddress ?? null,
              complianceOfficers: access.complianceOfficers,
            });
            return;
          }

          if (!body.walletAddress) {
            sendJson(res, 400, { error: "Wallet address is required." });
            return;
          }
          // Validate Concordium base58 wallet address
          AccountAddress.fromBase58(body.walletAddress);

          const access =
            body.action === "add"
              ? store.addComplianceOfficer(agentId, body.walletAddress)
              : store.removeComplianceOfficer(agentId, body.walletAddress);
          sendJson(res, 200, {
            agentId,
            ownerAddress: access.ownerAddress ?? null,
            complianceOfficers: access.complianceOfficers,
          });
          return;
        }
      }

      if (req.method === "GET" && path.startsWith("/api/agent/")) {
        const agentId = decodeURIComponent(path.slice("/api/agent/".length)).trim();
        if (!agentId) {
          sendJson(res, 400, { error: "Missing agentId" });
          return;
        }
        const registered = resolveAgentBadge(agentId, registryStatePath);
        if (!store.hasAgent(agentId) && !registered.active) {
          sendJson(res, 404, { error: `Agent "${agentId}" was not found.` });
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
        const auth = authorizeAgent(req, body.agentId, "editor");
        if (!auth.allowed) {
          sendJson(res, 403, {
            error:
              "Only the verified owner or an authorized compliance officer can edit this agent's rules. Sign in with Concordium Wallet or connect with the owner key.",
          });
          return;
        }
        const updated = store.updatePolicy(body);
        sendJson(res, 200, updated);
        return;
      }

      if (req.method === "POST" && path === "/api/kill-switch") {
        const body = KillSwitchBodySchema.parse(await readJsonBody(req));
        const auth = authorizeAgent(req, body.agentId, "editor");
        if (!auth.allowed) {
          sendJson(res, 403, {
            error:
              "Only the verified owner or an authorized compliance officer can trigger the Emergency Kill Switch. Sign in with Concordium Wallet or connect with the owner key.",
          });
          return;
        }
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
