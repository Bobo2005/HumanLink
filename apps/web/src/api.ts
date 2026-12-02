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

const CONNECTED_STORAGE_KEY = "humanlink.connectedAgents.v1";
const WALLET_SESSION_KEY = "humanlink.walletSession.v1";

export type WalletRole = "owner" | "compliance_officer" | "demo" | null;

export type WalletSession = {
  token: string;
  accountAddress: string;
  network: "concordium-testnet";
  expiresAt: string;
};

export type AgentRolesInfo = {
  agentId: string;
  ownerAddress: string | null;
  complianceOfficers: string[];
  yourRole: WalletRole;
  canEdit: boolean;
  canManageRoles: boolean;
};

type ConcordiumBrowserProvider = {
  connect: () => Promise<string | undefined>;
  getMostRecentlySelectedAccount?: () => Promise<string | undefined>;
  signMessage: (accountAddress: string, message: string) => Promise<Record<string, Record<string, string>>>;
};

export function getWalletSession(): WalletSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(WALLET_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WalletSession;
    if (!parsed?.token || !parsed?.accountAddress) return null;
    if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() <= Date.now()) {
      window.localStorage.removeItem(WALLET_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveWalletSession(session: WalletSession): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WALLET_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage errors
  }
}

export function clearWalletSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(WALLET_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

export type ConnectedAgentEntry = {
  agentId: string;
  name?: string;
  ownerKey?: string;
};

export function getConnectedAgents(): Record<string, ConnectedAgentEntry> {
  const fallback: Record<string, ConnectedAgentEntry> = {
    [DEFAULT_AGENT_ID]: { agentId: DEFAULT_AGENT_ID, name: "Demo Agent" },
  };
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(CONNECTED_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, ConnectedAgentEntry>;
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

export function saveConnectedAgent(entry: ConnectedAgentEntry): Record<string, ConnectedAgentEntry> {
  const current = getConnectedAgents();
  const next = {
    ...current,
    [entry.agentId]: {
      ...current[entry.agentId],
      ...entry,
    },
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CONNECTED_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function isAgentConnected(agentId: string): boolean {
  return Boolean(getConnectedAgents()[agentId]);
}

export function getAgentOwnerKey(agentId: string): string | undefined {
  return getConnectedAgents()[agentId]?.ownerKey;
}

function authHeaders(ownerKey?: string): Record<string, string> {
  const session = getWalletSession();
  return {
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
    ...(ownerKey ? { "X-OWNER-KEY": ownerKey } : {}),
  };
}

async function j<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(API_BASE + path, init);
  if (!r.ok) {
    const text = await r.text().catch(() => r.statusText);
    try {
      const parsed = JSON.parse(text) as { error?: string };
      if (parsed?.error) throw new Error(parsed.error);
    } catch (inner) {
      if (inner instanceof Error && inner.message && !text.startsWith("{")) {
        throw inner;
      }
    }
    throw new Error(`API ${r.status}: ${text}`);
  }
  return r.json() as Promise<T>;
}
const getAuth = (ownerKey?: string): RequestInit => ({
  headers: authHeaders(ownerKey),
});
const post = (body: unknown, ownerKey?: string): RequestInit => ({
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    ...authHeaders(ownerKey),
  },
  body: JSON.stringify(body),
});

export async function signInWithConcordiumWallet(): Promise<
  WalletSession & { agents: Array<{ agentId: string; role: "owner" | "compliance_officer" }> }
> {
  const provider =
    typeof window !== "undefined"
      ? (window as Window & { concordium?: ConcordiumBrowserProvider }).concordium
      : undefined;

  if (!provider) {
    throw new Error(
      "Concordium Browser Wallet extension was not detected. Install it for Chrome/Brave and switch to Testnet to sign in."
    );
  }

  const accountAddress =
    (await provider.connect()) || (await provider.getMostRecentlySelectedAccount?.());
  if (!accountAddress) {
    throw new Error("Wallet connection was cancelled.");
  }

  const challenge = await j<{ nonce: string; message: string; expiresAt: string }>(
    "/api/auth/challenge",
    post({ accountAddress })
  );

  const signature = await provider.signMessage(accountAddress, challenge.message);
  if (!signature) {
    throw new Error("Signature request was declined in Concordium Wallet.");
  }

  const verified = await j<
    WalletSession & { agents: Array<{ agentId: string; role: "owner" | "compliance_officer" }> }
  >("/api/auth/verify", post({ accountAddress, nonce: challenge.nonce, signature }));

  saveWalletSession({
    token: verified.token,
    accountAddress: verified.accountAddress,
    network: verified.network,
    expiresAt: verified.expiresAt,
  });

  return verified;
}

export const getAuthMe = () =>
  j<{
    authenticated: boolean;
    accountAddress: string;
    network: string;
    agents: Array<{ agentId: string; role: "owner" | "compliance_officer" }>;
  }>("/api/auth/me", getAuth());

export const getAgentRoles = (agentId: string) =>
  j<AgentRolesInfo>(`/api/agents/${encodeURIComponent(agentId)}/roles`, getAuth(getAgentOwnerKey(agentId)));

export const updateAgentRole = (
  agentId: string,
  body: { action: "add" | "remove" | "claim_owner"; walletAddress?: string }
) =>
  j<{ agentId: string; ownerAddress: string | null; complianceOfficers: string[] }>(
    `/api/agents/${encodeURIComponent(agentId)}/roles`,
    post(body, getAgentOwnerKey(agentId))
  );

export const normalizeAgentId = (v: string) => v.trim().replace(/^vbc-testnet-/, "");
export const listAgents = () =>
  j<{ count: number; agents: AgentSummary[] }>("/api/agents").then((r) => r.agents);
export const registerAgent = (b: RegisterAgentInput) =>
  j<{ agent: AgentInfo; ownerKey: string }>("/api/agents", post(b));
export const verifyAgentOwner = (agentId: string, ownerKey: string) =>
  j<{ ok: boolean; agent: AgentInfo }>("/api/agents/verify-owner", post({ agentId, ownerKey }));
export const getAgent = (id: string) => j<AgentInfo>(`/api/agent/${encodeURIComponent(id)}`);
export const getReceipts = (id: string) =>
  j<{ agentId: string; receipts: Receipt[] }>(`/api/receipts/${encodeURIComponent(id)}`).then((r) => r.receipts);
export const savePolicy = (b: Pick<Policy, "agentId" | "maxAmountCcd" | "verifiedCounterpartyOnly" | "requiredZkpAttribute">) =>
  j<{ policy: Policy; policyHistory: Policy[] }>("/api/policy", post(b, getAgentOwnerKey(b.agentId)));
export const setKillSwitch = (agentId: string, isPaused: boolean) =>
  j<{ policy: Policy; policyHistory: Policy[] }>("/api/kill-switch", post({ agentId, isPaused }, getAgentOwnerKey(agentId)));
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
