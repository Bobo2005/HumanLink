const RAW_API_BASE: string =
  import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || "http://localhost:3002";
export const API_BASE: string = RAW_API_BASE.trim().replace(/\/+$/, "").replace(/\/api$/, "");
export const DEFAULT_AGENT_ID = "ccd-agent-001";
export const CIS_8004_URL = "https://ccdexplorer.io/testnet/contract/12802/0";

export type Policy = {
  agentId: string; policyVersion: number; policyHash: string; isPaused: boolean;
  maxAmountCcd: number; verifiedCounterpartyOnly: boolean;
  requiredZkpAttribute: "jurisdiction:EU_EEA" | "age:>=18"; updatedAt: string;
};
export type AgentInfo = {
  agentId: string; badgeId: string; verifiedByConcordium: boolean; network: string;
  agentCard: unknown; activePolicy: Policy; policyHistory: Policy[];
};
export type AgentSummary = {
  agentId: string;
  name: string;
  badgeId: string;
  verifiedByConcordium: boolean;
  walletAddress?: string;
  isPaused: boolean;
  policyVersion: number;
  maxAmountCcd: number;
  requiredZkpAttribute: Policy["requiredZkpAttribute"];
};
export type RegisterAgentInput = {
  agentId: string;
  name?: string;
  walletAddress?: string;
  maxAmountCcd: number;
  verifiedCounterpartyOnly: boolean;
  requiredZkpAttribute: Policy["requiredZkpAttribute"];
};
export type Receipt = {
  receiptId: string; agentId: string; actionHash: string; policyVersion: number; policyHash: string;
  counterpartyBadgeId: string; zkpVerified: boolean; amountCcd: number; sponsoredTx: boolean;
  outcome: "ALLOWED" | "BLOCKED"; txHash: string; explorerUrl: string; timestamp: string;
};

async function j<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(API_BASE + path, init);
  if (!r.ok) throw new Error(`API ${r.status}: ${await r.text().catch(() => r.statusText)}`);
  return r.json() as Promise<T>;
}
const post = (body: unknown): RequestInit => ({
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});

export const normalizeAgentId = (v: string) => v.trim().replace(/^vbc-testnet-/, "");
export const listAgents = () =>
  j<{ count: number; agents: AgentSummary[] }>("/api/agents").then((r) => r.agents);
export const registerAgent = (b: RegisterAgentInput) =>
  j<{ agent: AgentInfo }>("/api/agents", post(b));
export const getAgent = (id: string) => j<AgentInfo>(`/api/agent/${encodeURIComponent(id)}`);
export const getReceipts = (id: string) =>
  j<{ agentId: string; receipts: Receipt[] }>(`/api/receipts/${encodeURIComponent(id)}`).then((r) => r.receipts);
export const savePolicy = (b: Pick<Policy, "agentId" | "maxAmountCcd" | "verifiedCounterpartyOnly" | "requiredZkpAttribute">) =>
  j<{ policy: Policy; policyHistory: Policy[] }>("/api/policy", post(b));
export const setKillSwitch = (agentId: string, isPaused: boolean) =>
  j<{ policy: Policy; policyHistory: Policy[] }>("/api/kill-switch", post({ agentId, isPaused }));
export type OnChainVerifyResult = {
  verified: boolean;
  finalized?: boolean;
  txHash: string;
  blockHash?: string;
  transactionType?: string;
  explorerUrl?: string;
  error?: string;
  onChainPayload?: {
    hl: 1;
    ag: string;
    ah: string;
    pv: number;
    ph: string;
    cb: string;
    zkp: 0 | 1;
    amt: number;
    sp: 0 | 1;
    out: "ALLOWED" | "BLOCKED";
    ts: number;
  };
};

export const auditBundleUrl = (id: string) => `${API_BASE}/api/audit-bundle/${encodeURIComponent(id)}`;
export const agentCardUrl = () => `${API_BASE}/.well-known/agent.json`;
export const mcpEndpointUrl = () => `${API_BASE}/mcp`;
export const verifyReceiptOnChain = (txHash: string) =>
  j<OnChainVerifyResult>(`/api/receipts/verify/${encodeURIComponent(txHash)}`);
