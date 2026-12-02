import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  AgentCard,
  AgentCardSchema,
  AuditBundle,
  AuditBundleSchema,
  Policy,
  PolicySchema,
  Receipt,
  createPolicyVersion,
} from "@humanlink/shared";
import { resolveAgentBadge } from "@humanlink/concordium";

export type AgentRole = "owner" | "compliance_officer";

export interface AgentAccessControl {
  ownerAddress?: string;
  complianceOfficers: string[];
}

export interface PolicyStoreState {
  policies: Record<string, Policy[]>;
  receipts: Record<string, Receipt[]>;
  ownerKeys?: Record<string, string>;
  roles?: Record<string, AgentAccessControl>;
}

export interface AgentOverview {
  agentId: string;
  badgeId: string;
  verifiedByConcordium: boolean;
  network: "testnet";
  agentCard: AgentCard | null;
  activePolicy: Policy;
  policyHistory: Policy[];
}

export interface UpdatePolicyInput {
  agentId: string;
  maxAmountCcd?: number;
  verifiedCounterpartyOnly?: boolean;
  requiredZkpAttribute?: string;
  isPaused?: boolean;
}

const DEFAULT_POLICY_STATE_PATH = join(
  process.cwd(),
  ".local-wallets",
  "policy-state.local.json"
);

const BOOTSTRAP_POLICY_STATE_PATH = join(
  process.cwd(),
  "data",
  "policy-state.json"
);

export class PolicyStore {
  private readonly statePath: string;
  private readonly agentCardPath: string;
  private state: PolicyStoreState;

  constructor(options?: { statePath?: string; agentCardPath?: string }) {
    this.statePath = options?.statePath ?? DEFAULT_POLICY_STATE_PATH;
    this.agentCardPath = options?.agentCardPath ?? join(process.cwd(), "agent-card.json");
    this.state = this.loadState();
  }

  private loadState(): PolicyStoreState {
    if (existsSync(this.statePath)) {
      return JSON.parse(readFileSync(this.statePath, "utf8")) as PolicyStoreState;
    }
    if (
      this.statePath === DEFAULT_POLICY_STATE_PATH &&
      existsSync(BOOTSTRAP_POLICY_STATE_PATH)
    ) {
      return JSON.parse(readFileSync(BOOTSTRAP_POLICY_STATE_PATH, "utf8")) as PolicyStoreState;
    }
    return { policies: {}, receipts: {} };
  }

  private saveState(): void {
    const dir = dirname(this.statePath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(this.statePath, JSON.stringify(this.state, null, 2));
  }

  private ensureInitialPolicy(agentId: string): Policy[] {
    const existing = this.state.policies[agentId];
    if (existing && existing.length > 0) {
      return existing;
    }

    const v1 = createPolicyVersion({
      agentId,
      isPaused: false,
      maxAmountCcd: 10,
      verifiedCounterpartyOnly: true,
      requiredZkpAttribute: "jurisdiction:EU_EEA",
    });

    this.state.policies[agentId] = [v1];
    this.saveState();
    return this.state.policies[agentId];
  }

  private readAgentCard(agentId: string): AgentCard | null {
    if (!existsSync(this.agentCardPath)) {
      return null;
    }
    try {
      const parsed = AgentCardSchema.parse(
        JSON.parse(readFileSync(this.agentCardPath, "utf8"))
      );
      return parsed.agentId === agentId ? parsed : null;
    } catch {
      return null;
    }
  }

  private syncAgentCard(policy: Policy): AgentCard | null {
    const existing = this.readAgentCard(policy.agentId);
    if (!existing) {
      return null;
    }
    const updated = AgentCardSchema.parse({
      ...existing,
      policyVersion: policy.policyVersion,
      policyHash: policy.policyHash,
      updatedAt: policy.updatedAt,
    });
    writeFileSync(this.agentCardPath, JSON.stringify(updated, null, 2));
    return updated;
  }

  getActivePolicy(agentId: string): Policy {
    this.state = this.loadState();
    const history = this.ensureInitialPolicy(agentId);
    return history[history.length - 1];
  }

  getPolicyHistory(agentId: string): Policy[] {
    this.state = this.loadState();
    return [...this.ensureInitialPolicy(agentId)];
  }

  getAgentState(agentId: string): AgentOverview {
    this.state = this.loadState();
    const history = this.ensureInitialPolicy(agentId);
    const activePolicy = history[history.length - 1];
    const badge = resolveAgentBadge(agentId);
    const agentCard = this.readAgentCard(agentId);

    return {
      agentId,
      badgeId: badge.record?.badgeId ?? agentCard?.badgeId ?? "UNVERIFIED",
      verifiedByConcordium: badge.verifiedByConcordium || Boolean(agentCard?.verifiedByConcordium),
      network: "testnet",
      agentCard,
      activePolicy,
      policyHistory: [...history],
    };
  }

  updatePolicy(input: UpdatePolicyInput): {
    policy: Policy;
    policyHistory: Policy[];
    agentCard: AgentCard | null;
  } {
    this.state = this.loadState();
    const history = this.ensureInitialPolicy(input.agentId);
    const current = history[history.length - 1];

    const nextPolicy = createPolicyVersion(
      {
        agentId: input.agentId,
        isPaused: input.isPaused ?? current.isPaused,
        maxAmountCcd: input.maxAmountCcd ?? current.maxAmountCcd,
        verifiedCounterpartyOnly:
          input.verifiedCounterpartyOnly ?? current.verifiedCounterpartyOnly,
        requiredZkpAttribute: input.requiredZkpAttribute ?? current.requiredZkpAttribute,
      },
      current
    );

    const validated = PolicySchema.parse(nextPolicy);
    history.push(validated);
    this.state.policies[input.agentId] = history;
    this.saveState();

    const agentCard = this.syncAgentCard(validated);
    return {
      policy: validated,
      policyHistory: [...history],
      agentCard,
    };
  }

  toggleKillSwitch(agentId: string, isPaused: boolean): {
    policy: Policy;
    policyHistory: Policy[];
    agentCard: AgentCard | null;
  } {
    return this.updatePolicy({ agentId, isPaused });
  }

  appendReceipt(receipt: Receipt): void {
    this.state = this.loadState();
    const list = this.state.receipts[receipt.agentId] ?? [];
    list.unshift(receipt);
    this.state.receipts[receipt.agentId] = list;
    this.saveState();
  }

  getReceipts(agentId: string): Receipt[] {
    this.state = this.loadState();
    return [...(this.state.receipts[agentId] ?? [])];
  }

  listAgentIds(): string[] {
    this.state = this.loadState();
    return Object.keys(this.state.policies);
  }

  hasAgent(agentId: string): boolean {
    this.state = this.loadState();
    return Boolean(this.state.policies[agentId]?.length);
  }

  hasOwnerKey(agentId: string): boolean {
    this.state = this.loadState();
    return Boolean(this.state.ownerKeys?.[agentId]);
  }

  issueOwnerKey(agentId: string): string {
    this.state = this.loadState();
    const rawKey = `hl_own_${randomBytes(24).toString("hex")}`;
    const hash = createHash("sha256").update(rawKey).digest("hex");
    this.state.ownerKeys = { ...(this.state.ownerKeys ?? {}), [agentId]: hash };
    this.saveState();
    return rawKey;
  }

  verifyOwnerKey(agentId: string, providedKey?: string): boolean {
    this.state = this.loadState();
    const expectedHash = this.state.ownerKeys?.[agentId];
    if (!expectedHash) {
      return true;
    }
    if (!providedKey || !providedKey.trim()) {
      return false;
    }
    const providedHash = createHash("sha256").update(providedKey.trim()).digest("hex");
    const a = Buffer.from(expectedHash, "hex");
    const b = Buffer.from(providedHash, "hex");
    if (a.length !== b.length) {
      return false;
    }
    return timingSafeEqual(a, b);
  }

  getAgentAccess(agentId: string): AgentAccessControl {
    this.state = this.loadState();
    const existing = this.state.roles?.[agentId];
    return {
      ownerAddress: existing?.ownerAddress,
      complianceOfficers: [...(existing?.complianceOfficers ?? [])],
    };
  }

  hasAccessControl(agentId: string): boolean {
    this.state = this.loadState();
    return Boolean(this.state.ownerKeys?.[agentId] || this.state.roles?.[agentId]?.ownerAddress);
  }

  setAgentOwner(agentId: string, ownerAddress: string): AgentAccessControl {
    this.state = this.loadState();
    const current = this.state.roles?.[agentId] ?? { complianceOfficers: [] };
    const updated: AgentAccessControl = {
      ownerAddress: ownerAddress.trim(),
      complianceOfficers: current.complianceOfficers.filter((w) => w !== ownerAddress.trim()),
    };
    this.state.roles = { ...(this.state.roles ?? {}), [agentId]: updated };
    this.saveState();
    return updated;
  }

  addComplianceOfficer(agentId: string, walletAddress: string): AgentAccessControl {
    this.state = this.loadState();
    const clean = walletAddress.trim();
    const current = this.state.roles?.[agentId] ?? { complianceOfficers: [] };
    const officers = new Set(current.complianceOfficers);
    if (clean && clean !== current.ownerAddress) {
      officers.add(clean);
    }
    const updated: AgentAccessControl = {
      ownerAddress: current.ownerAddress,
      complianceOfficers: Array.from(officers),
    };
    this.state.roles = { ...(this.state.roles ?? {}), [agentId]: updated };
    this.saveState();
    return updated;
  }

  removeComplianceOfficer(agentId: string, walletAddress: string): AgentAccessControl {
    this.state = this.loadState();
    const clean = walletAddress.trim();
    const current = this.state.roles?.[agentId] ?? { complianceOfficers: [] };
    const updated: AgentAccessControl = {
      ownerAddress: current.ownerAddress,
      complianceOfficers: current.complianceOfficers.filter((w) => w !== clean),
    };
    this.state.roles = { ...(this.state.roles ?? {}), [agentId]: updated };
    this.saveState();
    return updated;
  }

  getRoleForWallet(agentId: string, walletAddress?: string): AgentRole | null {
    if (!walletAddress) return null;
    const clean = walletAddress.trim();
    if (!clean) return null;
    const access = this.getAgentAccess(agentId);
    if (access.ownerAddress === clean) return "owner";
    if (access.complianceOfficers.includes(clean)) return "compliance_officer";
    return null;
  }

  listAgentsForWallet(walletAddress: string): Array<{ agentId: string; role: AgentRole }> {
    this.state = this.loadState();
    const clean = walletAddress.trim();
    const results: Array<{ agentId: string; role: AgentRole }> = [];
    for (const [agentId, access] of Object.entries(this.state.roles ?? {})) {
      if (access.ownerAddress === clean) {
        results.push({ agentId, role: "owner" });
      } else if (access.complianceOfficers.includes(clean)) {
        results.push({ agentId, role: "compliance_officer" });
      }
    }
    return results;
  }

  getAuditBundle(agentId: string): AuditBundle {
    const overview = this.getAgentState(agentId);
    const receipts = this.getReceipts(agentId);
    return AuditBundleSchema.parse({
      standard: "EU_AI_ACT_ARTICLE_12",
      network: "testnet",
      exportedAt: new Date().toISOString(),
      agent: {
        agentId: overview.agentId,
        badgeId: overview.badgeId,
        verifiedByConcordium: overview.verifiedByConcordium,
      },
      policyHistory: overview.policyHistory,
      receipts,
    });
  }
}
