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

export interface PolicyStoreState {
  policies: Record<string, Policy[]>;
  receipts: Record<string, Receipt[]>;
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
