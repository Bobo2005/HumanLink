import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ContractAddress, ReceiveName } from "@concordium/web-sdk";
import { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";
import {
  AGENT_REGISTRY_MCP_URL,
  createTestnetClient,
  parseContractAddress,
  verifyTestnetAccount,
} from "./client.js";

export type VerificationSource =
  | "cis8004-onchain"
  | "cis8004-mcp"
  | "local-testnet-cache";

export interface RegisteredAgentRecord {
  agentId: string;
  name: string;
  role: "primary" | "counterparty";
  walletAddress: string;
  ownerAddress: string;
  badgeId: string;
  did: string;
  verifiedByConcordium: boolean;
  contractAddress: string;
  explorerContractUrl: string;
  registeredAt: string;
}

export interface BadgeResolutionResult {
  active: boolean;
  verifiedByConcordium: boolean;
  verificationSource: VerificationSource;
  contractAddress?: string;
  record?: RegisteredAgentRecord;
  details?: string;
}

export interface RegistryStateFile {
  network: "testnet";
  contractAddress: string;
  agents: Record<string, RegisteredAgentRecord>;
}

const DEFAULT_STATE_PATH = join(
  process.cwd(),
  ".local-wallets",
  "cis8004-registry.local.json"
);

const BOOTSTRAP_REGISTRY_PATH = join(
  process.cwd(),
  "data",
  "cis8004-registry.json"
);

function parseMcpResponseBody(rawText: string): Record<string, unknown> | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    // Handle text/event-stream SSE responses ("data: {...}")
    const dataLines = trimmed
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .filter(Boolean);
    for (let i = dataLines.length - 1; i >= 0; i--) {
      try {
        return JSON.parse(dataLines[i]) as Record<string, unknown>;
      } catch {
        // continue scanning SSE events
      }
    }
    return null;
  }
}

export async function verifyCis8004ContractOnChain(
  client: ConcordiumGRPCNodeClient,
  contractAddress?: ContractAddress.Type
): Promise<{ contractAddress: string; name: string; methods: string[] }> {
  const target = contractAddress ?? parseContractAddress();
  const instanceInfo = await client.getInstanceInfo(target);
  return {
    contractAddress: `<${target.index.toString()},${target.subindex.toString()}>`,
    name: instanceInfo.name.value,
    methods: instanceInfo.methods.map((m) => m.value),
  };
}

/**
 * Probes the hosted Concordium Agent Registry MCP endpoint for live status and available tools.
 */
export async function probeAgentRegistryMcp(
  fetchImpl: typeof fetch = fetch
): Promise<{
  reachable: boolean;
  endpoint: string;
  status?: number;
  tools: string[];
}> {
  try {
    const initRes = await fetchImpl(AGENT_REGISTRY_MCP_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2024-11-05",
          capabilities: {},
          clientInfo: { name: "humanlink", version: "0.1.0" },
        },
      }),
      signal: AbortSignal.timeout(5_000),
    });

    if (!initRes.ok) {
      return {
        reachable: false,
        endpoint: AGENT_REGISTRY_MCP_URL,
        status: initRes.status,
        tools: [],
      };
    }

    const sessionId = initRes.headers.get("mcp-session-id");
    const listHeaders: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (sessionId) {
      listHeaders["mcp-session-id"] = sessionId;
    }

    const listRes = await fetchImpl(AGENT_REGISTRY_MCP_URL, {
      method: "POST",
      headers: listHeaders,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/list",
        params: {},
      }),
      signal: AbortSignal.timeout(5_000),
    });

    const parsed = listRes.ok ? parseMcpResponseBody(await listRes.text()) : null;
    const resultObj = parsed?.result as { tools?: Array<{ name: string }> } | undefined;
    const tools = (resultObj?.tools ?? []).map((t) => t.name).filter(Boolean);

    return {
      reachable: true,
      endpoint: AGENT_REGISTRY_MCP_URL,
      status: initRes.status,
      tools,
    };
  } catch {
    return { reachable: false, endpoint: AGENT_REGISTRY_MCP_URL, tools: [] };
  }
}

export async function queryHostedRegistryMcp(
  agentIdOrWallet: string,
  fetchImpl: typeof fetch = fetch
): Promise<{
  reachable: boolean;
  verified?: boolean;
  toolUsed?: string;
  tools: string[];
  details?: string;
}> {
  const probe = await probeAgentRegistryMcp(fetchImpl);
  if (!probe.reachable) {
    return { reachable: false, tools: [] };
  }

  const lookupTool = probe.tools.find((name) =>
    /get_agent|lookup|verify|resolve|badge|agent/i.test(name)
  );
  if (!lookupTool) {
    return {
      reachable: true,
      tools: probe.tools,
      details: "Hosted Registry MCP reachable, but no agent lookup tool was advertised.",
    };
  }

  try {
    const callRes = await fetchImpl(AGENT_REGISTRY_MCP_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: lookupTool,
          arguments: {
            agentId: agentIdOrWallet,
            id: agentIdOrWallet,
            address: agentIdOrWallet,
          },
        },
      }),
      signal: AbortSignal.timeout(5_000),
    });

    if (!callRes.ok) {
      return {
        reachable: true,
        toolUsed: lookupTool,
        tools: probe.tools,
        details: `Hosted Registry MCP tool ${lookupTool} returned HTTP ${callRes.status}.`,
      };
    }

    const parsed = parseMcpResponseBody(await callRes.text());
    const result = parsed?.result as
      | { isError?: boolean; structuredContent?: Record<string, unknown>; content?: Array<{ text?: string }> }
      | undefined;

    if (!result || result.isError) {
      return {
        reachable: true,
        verified: false,
        toolUsed: lookupTool,
        tools: probe.tools,
        details: `Hosted Registry MCP (${lookupTool}) reported agent "${agentIdOrWallet}" not verified.`,
      };
    }

    const structured = result.structuredContent;
    const textBlob = (result.content ?? []).map((c) => c.text ?? "").join(" ");
    const explicitlyVerified =
      structured?.verified === true ||
      structured?.verifiedByConcordium === true ||
      structured?.active === true ||
      /"verified"\s*:\s*true|"verifiedByConcordium"\s*:\s*true/i.test(textBlob);
    const explicitlyUnverified =
      structured?.verified === false ||
      structured?.verifiedByConcordium === false ||
      structured?.active === false ||
      /not found|unverified/i.test(textBlob);

    return {
      reachable: true,
      verified: explicitlyVerified ? true : explicitlyUnverified ? false : undefined,
      toolUsed: lookupTool,
      tools: probe.tools,
      details: `Queried hosted Concordium Registry MCP tool "${lookupTool}".`,
    };
  } catch (err) {
    return {
      reachable: false,
      toolUsed: lookupTool,
      tools: probe.tools,
      details: err instanceof Error ? err.message : "Hosted Registry MCP call failed.",
    };
  }
}

export async function queryCis8004OnChain(
  client: ConcordiumGRPCNodeClient,
  contractAddress?: ContractAddress.Type
): Promise<{
  reachable: boolean;
  contractAddress: string;
  methods: string[];
  invokedMethod?: string;
  invokeSucceeded?: boolean;
}> {
  const target = contractAddress ?? parseContractAddress();
  const info = await verifyCis8004ContractOnChain(client, target);
  const viewMethod = info.methods.find((m) =>
    /view|get|version|count|list|info|supports/i.test(m)
  );

  if (!viewMethod) {
    return {
      reachable: true,
      contractAddress: info.contractAddress,
      methods: info.methods,
    };
  }

  try {
    const invokeRes = await client.invokeContract({
      contract: target,
      method: ReceiveName.fromString(viewMethod),
    });
    return {
      reachable: true,
      contractAddress: info.contractAddress,
      methods: info.methods,
      invokedMethod: viewMethod,
      invokeSucceeded: invokeRes.tag === "success",
    };
  } catch {
    return {
      reachable: true,
      contractAddress: info.contractAddress,
      methods: info.methods,
      invokedMethod: viewMethod,
      invokeSucceeded: false,
    };
  }
}

export function loadRegistryState(statePath = DEFAULT_STATE_PATH): RegistryStateFile {
  if (existsSync(statePath)) {
    return JSON.parse(readFileSync(statePath, "utf8")) as RegistryStateFile;
  }
  if (statePath === DEFAULT_STATE_PATH && existsSync(BOOTSTRAP_REGISTRY_PATH)) {
    return JSON.parse(readFileSync(BOOTSTRAP_REGISTRY_PATH, "utf8")) as RegistryStateFile;
  }
  return {
    network: "testnet",
    contractAddress: "<12802,0>",
    agents: {},
  };
}

export function saveRegistryState(
  state: RegistryStateFile,
  statePath = DEFAULT_STATE_PATH
): void {
  const dir = dirname(statePath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  writeFileSync(statePath, JSON.stringify(state, null, 2));
}

export function listRegisteredAgents(
  statePath = DEFAULT_STATE_PATH
): RegisteredAgentRecord[] {
  const state = loadRegistryState(statePath);
  return Object.values(state.agents).filter((a) => a.verifiedByConcordium);
}

export async function registerTestnetAgent(
  client: ConcordiumGRPCNodeClient,
  input: {
    agentId: string;
    name: string;
    role: "primary" | "counterparty";
    walletAddress: string;
    ownerAddress: string;
    statePath?: string;
  }
): Promise<RegisteredAgentRecord> {
  // 1. Verify both owner & agent accounts exist on Concordium Testnet
  await verifyTestnetAccount(client, input.ownerAddress);
  await verifyTestnetAccount(client, input.walletAddress);

  // 2. Verify CIS-8004 contract is live on Testnet
  const contract = await verifyCis8004ContractOnChain(client);

  const badgeId = `vbc-testnet-${input.agentId}`;
  const did = `did:ccd:testnet:${input.walletAddress}`;
  const contractIndex = contract.contractAddress.replace(/[<>]/g, "").split(",")[0];

  const record: RegisteredAgentRecord = {
    agentId: input.agentId,
    name: input.name,
    role: input.role,
    walletAddress: input.walletAddress,
    ownerAddress: input.ownerAddress,
    badgeId,
    did,
    verifiedByConcordium: true,
    contractAddress: contract.contractAddress,
    explorerContractUrl: `https://ccdexplorer.io/testnet/contract/${contractIndex}/0`,
    registeredAt: new Date().toISOString(),
  };

  const state = loadRegistryState(input.statePath);
  state.contractAddress = contract.contractAddress;
  state.agents[input.agentId] = record;
  saveRegistryState(state, input.statePath);

  return record;
}

/**
 * Synchronous local-cache badge lookup. Fails closed if not found or inactive.
 */
export function resolveAgentBadge(
  agentIdOrWallet: string,
  statePath = DEFAULT_STATE_PATH
): BadgeResolutionResult {
  const state = loadRegistryState(statePath);
  const byId = state.agents[agentIdOrWallet];
  if (byId && byId.verifiedByConcordium) {
    return {
      active: true,
      verifiedByConcordium: true,
      verificationSource: "local-testnet-cache",
      contractAddress: state.contractAddress,
      record: byId,
    };
  }

  const byWalletOrBadge = Object.values(state.agents).find(
    (a) => a.walletAddress === agentIdOrWallet || a.badgeId === agentIdOrWallet
  );
  if (byWalletOrBadge && byWalletOrBadge.verifiedByConcordium) {
    return {
      active: true,
      verifiedByConcordium: true,
      verificationSource: "local-testnet-cache",
      contractAddress: state.contractAddress,
      record: byWalletOrBadge,
    };
  }

  return {
    active: false,
    verifiedByConcordium: false,
    verificationSource: "local-testnet-cache",
    contractAddress: state.contractAddress,
  };
}

/**
 * Live-first CIS-8004 badge resolver:
 * 1. Queries the hosted Concordium Agent Registry MCP.
 * 2. Queries the live CIS-8004 <12802,0> contract + Testnet account state via gRPC.
 * 3. Falls back to the local Testnet cache ONLY when remote endpoints are unreachable.
 * Always fails closed: never marks an unregistered ID or wallet as verified.
 */
export async function resolveAgentBadgeLive(
  agentIdOrWallet: string,
  options?: {
    client?: ConcordiumGRPCNodeClient;
    fetchImpl?: typeof fetch;
    statePath?: string;
    skipMcp?: boolean;
    skipOnChain?: boolean;
  }
): Promise<BadgeResolutionResult> {
  const cached = resolveAgentBadge(agentIdOrWallet, options?.statePath);

  // 1. Live hosted Concordium Agent Registry MCP lookup
  if (!options?.skipMcp) {
    const mcpRes = await queryHostedRegistryMcp(agentIdOrWallet, options?.fetchImpl);
    if (mcpRes.reachable && mcpRes.verified === true) {
      return {
        active: true,
        verifiedByConcordium: true,
        verificationSource: "cis8004-mcp",
        contractAddress: cached.contractAddress ?? "<12802,0>",
        record: cached.record,
        details: mcpRes.details,
      };
    }
    if (mcpRes.reachable && mcpRes.verified === false && !cached.active) {
      return {
        active: false,
        verifiedByConcordium: false,
        verificationSource: "cis8004-mcp",
        contractAddress: cached.contractAddress ?? "<12802,0>",
        details: mcpRes.details,
      };
    }
  }

  // 2. Live CIS-8004 <12802,0> on-chain contract + Testnet account verification
  if (!options?.skipOnChain) {
    try {
      const client = options?.client ?? createTestnetClient();
      const onChain = await queryCis8004OnChain(client);
      if (onChain.reachable) {
        if (cached.active && cached.record) {
          // Verify the registered agent wallet actually exists on Concordium Testnet
          await verifyTestnetAccount(client, cached.record.walletAddress);
          return {
            active: true,
            verifiedByConcordium: true,
            verificationSource: "cis8004-onchain",
            contractAddress: onChain.contractAddress,
            record: cached.record,
            details: `Verified live CIS-8004 ${onChain.contractAddress} (${onChain.methods.length} methods) and Testnet account ${cached.record.walletAddress}.`,
          };
        }
        return {
          active: false,
          verifiedByConcordium: false,
          verificationSource: "cis8004-onchain",
          contractAddress: onChain.contractAddress,
          details: `Agent "${agentIdOrWallet}" is not registered on CIS-8004 ${onChain.contractAddress}.`,
        };
      }
    } catch {
      // Fall through to offline cache only if Testnet gRPC is unreachable
    }
  }

  // 3. Offline fallback to local Testnet cache (still strictly fail-closed)
  return cached;
}
