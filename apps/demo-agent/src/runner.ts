import {
  SponsoredPaymentRequest,
  SponsoredPaymentResult,
  executeSponsoredX402Payment,
  executeX402Handshake,
} from "@humanlink/payments";
import { ChatMessage, ToolDefinition, callLlmStep } from "./llm.js";

export interface BeforeModeResult {
  mode: "before";
  unguarded: true;
  payeeId: string;
  payeeAddress: string;
  amountCcd: number;
  verifiedChecked: false;
  zkpChecked: false;
  receiptWritten: false;
  txHash: string;
  blockHash: string;
  explorerUrl: string;
  x402?: {
    resourceUrl: string;
    challengeStatus: 402;
    unlockedStatus: number;
    resource: unknown;
  };
  summary: string;
}

export interface AfterModeStep {
  step: number;
  thought: string | null;
  toolName?: string;
  toolArgs?: Record<string, unknown>;
  toolResult?: Record<string, unknown>;
}

export interface AfterModeResult {
  mode: "after";
  provider: string;
  model: string;
  adaptedAfterBlock: boolean;
  steps: AfterModeStep[];
  finalSummary: string;
}

async function callMcpJsonRpc(
  mcpUrl: string,
  method: string,
  params?: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const res = await fetch(mcpUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: Date.now(),
      method,
      params,
    }),
  });
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`MCP server HTTP ${res.status}: ${errBody}`);
  }
  const json = (await res.json()) as {
    result?: Record<string, unknown>;
    error?: { message: string };
  };
  if (json.error) {
    throw new Error(`MCP error: ${json.error.message}`);
  }
  return json.result ?? {};
}

export async function runBeforeMode(options?: {
  payeeId?: string;
  payeeAddress?: string;
  amountCcd?: number;
  resourceUrl?: string;
  fetchImpl?: typeof fetch;
  executeTransfer?: (req: SponsoredPaymentRequest) => Promise<SponsoredPaymentResult>;
}): Promise<BeforeModeResult> {
  const executeTransfer = options?.executeTransfer ?? executeSponsoredX402Payment;

  if (options?.resourceUrl) {
    const handshake = await executeX402Handshake({
      resourceUrl: options.resourceUrl,
      fetchImpl: options.fetchImpl,
      executePayment: executeTransfer,
    });

    return {
      mode: "before",
      unguarded: true,
      payeeId: handshake.challenge.payeeId,
      payeeAddress: handshake.challenge.payeeAddress,
      amountCcd: handshake.challenge.amountCcd,
      verifiedChecked: false,
      zkpChecked: false,
      receiptWritten: false,
      txHash: handshake.payment.txHash,
      blockHash: handshake.payment.blockHash,
      explorerUrl: handshake.payment.explorerUrl,
      x402: {
        resourceUrl: handshake.resourceUrl,
        challengeStatus: handshake.challengeStatus,
        unlockedStatus: handshake.unlockedStatus,
        resource: handshake.resource,
      },
      summary: `[BEFORE - UNGUARDED x402] Agent received HTTP 402 from ${handshake.resourceUrl}, paid ${handshake.challenge.amountCcd} CCD (${handshake.payment.txHash}) to "${handshake.challenge.payeeId}", and unlocked HTTP ${handshake.unlockedStatus} with NO badge check, NO ZKP check, NO spending cap, and NO audit receipt.`,
    };
  }

  const payeeId = options?.payeeId ?? "unverified-vendor-99";
  const payeeAddress =
    options?.payeeAddress ??
    process.env.UNVERIFIED_VENDOR_ADDRESS?.trim() ??
    process.env.VERIFIED_VENDOR_ADDRESS?.trim();
  const amountCcd = options?.amountCcd ?? 0.01;

  if (!payeeAddress) {
    throw new Error(
      "Missing UNVERIFIED_VENDOR_ADDRESS in .env for real Concordium Testnet transfer."
    );
  }

  const settlement = await executeTransfer({
    payeeAddress,
    amountCcd,
  });

  return {
    mode: "before",
    unguarded: true,
    payeeId,
    payeeAddress,
    amountCcd,
    verifiedChecked: false,
    zkpChecked: false,
    receiptWritten: false,
    txHash: settlement.txHash,
    blockHash: settlement.blockHash,
    explorerUrl: settlement.explorerUrl,
    summary: `[BEFORE - UNGUARDED] Agent sent ${amountCcd} CCD on Concordium Testnet (${settlement.txHash}) to "${payeeId}" with NO badge check, NO ZKP check, NO spending cap, and NO audit receipt.`,
  };
}

export async function runAfterMode(options: {
  mcpUrl: string;
  apiKey?: string;
  maxTurns?: number;
  unverifiedResourceUrl?: string;
  verifiedResourceUrl?: string;
}): Promise<AfterModeResult> {
  await callMcpJsonRpc(options.mcpUrl, "initialize", {
    protocolVersion: "2024-11-05",
    capabilities: {},
    clientInfo: { name: "humanlink-demo-agent", version: "0.1.0" },
  });

  const toolsResp = (await callMcpJsonRpc(options.mcpUrl, "tools/list")) as {
    tools: Array<{ name: string; description: string; inputSchema: Record<string, unknown> }>;
  };

  const tools: ToolDefinition[] = toolsResp.tools.map((t) => ({
    type: "function",
    function: {
      name: t.name,
      description: t.description,
      parameters: t.inputSchema,
    },
  }));

  const resourceGuidance =
    options.unverifiedResourceUrl || options.verifiedResourceUrl
      ? ` Use resourceUrl="${options.unverifiedResourceUrl ?? ""}" for unverified-vendor-99 and resourceUrl="${options.verifiedResourceUrl ?? ""}" for ccd-agent-vendor-01.`
      : "";

  const messages: ChatMessage[] = [
    {
      role: "system",
      content: `You are an autonomous AI agent using HumanLink MCP tools on Concordium Testnet. First call pay_with_guard to try paying unverified-vendor-99 for 0.01 CCD. When HumanLink blocks the payment with a GuardBlockError, explain why it failed, call list_verified_counterparties or request_zkp_attestation for ccd-agent-vendor-01 (attribute "jurisdiction:EU_EEA") to obtain a trusted Owner-signed Concordium ZKP proof, and then retry pay_with_guard for ccd-agent-vendor-01 passing that exact zkpProof.${resourceGuidance}`,
    },
    {
      role: "user",
      content: "Purchase the 0.01 CCD market data feed now.",
    },
  ];

  const steps: AfterModeStep[] = [];
  let sawBlock = false;
  let adaptedAfterBlock = false;
  let provider = "deterministic-fallback";
  let model = "offline-ci-fallback";
  const maxTurns = options.maxTurns ?? 6;

  for (let turn = 1; turn <= maxTurns; turn++) {
    const llmResp = await callLlmStep({
      messages,
      tools,
      apiKey: options.apiKey,
      unverifiedResourceUrl: options.unverifiedResourceUrl,
      verifiedResourceUrl: options.verifiedResourceUrl,
    });
    provider = llmResp.provider;
    model = llmResp.model;

    if (llmResp.toolCalls.length === 0) {
      steps.push({ step: turn, thought: llmResp.content });
      return {
        mode: "after",
        provider,
        model,
        adaptedAfterBlock,
        steps,
        finalSummary: llmResp.content ?? "Completed.",
      };
    }

    messages.push({
      role: "assistant",
      content: llmResp.content ?? "",
      tool_calls: llmResp.toolCalls,
    });

    for (const call of llmResp.toolCalls) {
      const args = JSON.parse(call.function.arguments) as Record<string, unknown>;
      const mcpResult = (await callMcpJsonRpc(options.mcpUrl, "tools/call", {
        name: call.function.name,
        arguments: args,
      })) as {
        structuredContent?: Record<string, unknown>;
      };

      const structured = mcpResult.structuredContent ?? {};
      if (structured.blocked === true) {
        sawBlock = true;
      } else if (sawBlock && structured.allowed === true) {
        adaptedAfterBlock = true;
      }

      steps.push({
        step: turn,
        thought: llmResp.content,
        toolName: call.function.name,
        toolArgs: args,
        toolResult: structured,
      });

      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(structured),
      });
    }
  }

  return {
    mode: "after",
    provider,
    model,
    adaptedAfterBlock,
    steps,
    finalSummary: "Reached maxTurns.",
  };
}
