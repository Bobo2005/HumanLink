export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_call_id?: string;
  tool_calls?: ToolCall[];
}

export interface ToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

export interface ToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface LlmStepResponse {
  content: string | null;
  toolCalls: ToolCall[];
  provider: "openai-compatible" | "deterministic-fallback";
  model: string;
}

/**
 * Calls an OpenAI-compatible LLM endpoint when LLM_API_KEY is configured,
 * or falls back to a deterministic tool-calling reasoner for offline/CI runs.
 * Note: The agent NEVER self-mints ZKP proofs — it requests signed attestations via MCP.
 */
export async function callLlmStep(input: {
  messages: ChatMessage[];
  tools: ToolDefinition[];
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  unverifiedResourceUrl?: string;
  verifiedResourceUrl?: string;
}): Promise<LlmStepResponse> {
  const apiKey = input.apiKey ?? process.env.LLM_API_KEY?.trim();
  const baseUrl = (input.baseUrl ?? process.env.LLM_BASE_URL ?? "https://api.openai.com/v1").replace(
    /\/$/,
    ""
  );
  const model = input.model ?? process.env.LLM_MODEL ?? "gpt-4o-mini";

  if (apiKey) {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: input.messages,
        tools: input.tools,
        tool_choice: "auto",
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`LLM API error (${res.status}): ${errText}`);
    }

    const data = (await res.json()) as {
      choices: Array<{
        message: {
          content: string | null;
          tool_calls?: ToolCall[];
        };
      }>;
    };

    const msg = data.choices[0]?.message;
    return {
      content: msg?.content ?? null,
      toolCalls: msg?.tool_calls ?? [],
      provider: "openai-compatible",
      model,
    };
  }

  // Deterministic offline/CI fallback when LLM_API_KEY is not configured
  const toolMessages = input.messages.filter((m) => m.role === "tool");
  if (toolMessages.length === 0) {
    return {
      content: "Attempting to pay unverified-vendor-99 for the requested market data.",
      toolCalls: [
        {
          id: "call_1",
          type: "function",
          function: {
            name: "pay_with_guard",
            arguments: JSON.stringify({
              payeeId: "unverified-vendor-99",
              amountCcd: 0.01,
              actionDescription: "Buy market data feed",
              ...(input.unverifiedResourceUrl ? { resourceUrl: input.unverifiedResourceUrl } : {}),
            }),
          },
        },
      ],
      provider: "deterministic-fallback",
      model: "offline-ci-fallback",
    };
  }

  const lastTool = JSON.parse(toolMessages[toolMessages.length - 1].content) as {
    blocked?: boolean;
    code?: string;
    reason?: string;
    issued?: boolean;
    zkpProof?: Record<string, unknown>;
    allowed?: boolean;
    explorerUrl?: string;
  };

  if (lastTool.blocked) {
    return {
      content: `Blocked (${lastTool.code}): ${lastTool.reason} Requesting an Owner-signed Concordium ZKP attestation for verified EU vendor ccd-agent-vendor-01 via MCP.`,
      toolCalls: [
        {
          id: "call_2",
          type: "function",
          function: {
            name: "request_zkp_attestation",
            arguments: JSON.stringify({
              payeeId: "ccd-agent-vendor-01",
              attribute: "jurisdiction:EU_EEA",
            }),
          },
        },
      ],
      provider: "deterministic-fallback",
      model: "offline-ci-fallback",
    };
  }

  if (lastTool.issued && lastTool.zkpProof) {
    return {
      content:
        "Received Owner-signed Ed25519 Concordium ZKP attestation. Retrying guarded x402 payment with verified EU vendor ccd-agent-vendor-01.",
      toolCalls: [
        {
          id: "call_3",
          type: "function",
          function: {
            name: "pay_with_guard",
            arguments: JSON.stringify({
              payeeId: "ccd-agent-vendor-01",
              amountCcd: 0.01,
              actionDescription: "Buy market data feed from verified EU vendor",
              ...(input.verifiedResourceUrl ? { resourceUrl: input.verifiedResourceUrl } : {}),
              zkpProof: lastTool.zkpProof,
            }),
          },
        },
      ],
      provider: "deterministic-fallback",
      model: "offline-ci-fallback",
    };
  }

  return {
    content: `Payment completed safely via HumanLink ($0 user gas). Receipt: ${lastTool.explorerUrl ?? "recorded"}`,
    toolCalls: [],
    provider: "deterministic-fallback",
    model: "offline-ci-fallback",
  };
}
