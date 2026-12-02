import {
  GuardBlockError,
  GuardBlockErrorSchema,
  Policy,
  Receipt,
  computeActionHash,
} from "@humanlink/shared";
import {
  BadgeResolutionResult,
  RegisteredAgentRecord,
  SupportedZkpAttribute,
  VerificationSource,
  ZkpAttributeProofPayload,
  createTestnetAttributeProof,
  listRegisteredAgents,
  resolveAgentBadgeLive,
  verifyZkpAttributeProof,
} from "@humanlink/concordium";
import {
  X402PaymentChallenge,
  redeemX402Resource,
  requestX402Challenge,
  writeOnChainReceipt,
} from "@humanlink/payments";
import { AgentOverview, PolicyStore } from "@humanlink/api";

export interface PayWithGuardInput {
  agentId?: string;
  payeeId: string;
  amountCcd: number;
  actionDescription: string;
  zkpProof?: ZkpAttributeProofPayload | null;
  resourceUrl?: string;
}

export interface PayWithGuardSuccess {
  blocked: false;
  allowed: true;
  sponsoredTx: true;
  gasPaidByUser: 0;
  policyVersion: number;
  policyHash: string;
  verificationSource?: VerificationSource;
  receipt: Receipt;
  explorerUrl: string;
  x402?: {
    resourceUrl: string;
    challengeStatus: 402;
    unlockedStatus: number;
    resource: unknown;
  };
}

export type PayWithGuardResult = PayWithGuardSuccess | GuardBlockError;

export type BadgeResolverFn = (
  agentIdOrWallet: string
) =>
  | Pick<BadgeResolutionResult, "active" | "verifiedByConcordium" | "record"> & {
      verificationSource?: VerificationSource;
    }
  | Promise<
      Pick<BadgeResolutionResult, "active" | "verifiedByConcordium" | "record"> & {
        verificationSource?: VerificationSource;
      }
    >;

export interface GuardDependencies {
  getStore: () => PolicyStore;
  resolveBadge?: BadgeResolverFn;
  listCounterparties?: () => RegisteredAgentRecord[];
  verifyZkp?: typeof verifyZkpAttributeProof;
  writeReceipt?: typeof writeOnChainReceipt;
  fetchImpl?: typeof fetch;
}

function makeBlockError(
  code: GuardBlockError["code"],
  reason: string,
  policy: Policy,
  remediationHint: string,
  audit?: { receipt?: Receipt; explorerUrl?: string }
): GuardBlockError {
  return GuardBlockErrorSchema.parse({
    blocked: true,
    code,
    reason,
    policyVersion: policy.policyVersion,
    policyHash: policy.policyHash,
    remediationHint,
    ...(audit?.receipt ? { receipt: audit.receipt } : {}),
    ...(audit?.explorerUrl ? { explorerUrl: audit.explorerUrl } : {}),
  });
}

export function getAgentStatus(
  agentId = "ccd-agent-001",
  deps?: Pick<GuardDependencies, "getStore">
): AgentOverview {
  const store = deps?.getStore() ?? new PolicyStore();
  return store.getAgentState(agentId);
}

export function listVerifiedCounterparties(
  deps?: Pick<GuardDependencies, "listCounterparties">
): {
  network: "testnet";
  contractAddress: string;
  counterparties: Array<{
    agentId: string;
    name: string;
    badgeId: string;
    walletAddress: string;
    verifiedByConcordium: boolean;
    explorerContractUrl: string;
    supportedZkpAttributes: SupportedZkpAttribute[];
  }>;
} {
  const listFn = deps?.listCounterparties ?? listRegisteredAgents;
  const agents = listFn().filter((a) => a.role === "counterparty" && a.verifiedByConcordium);
  return {
    network: "testnet",
    contractAddress: agents[0]?.contractAddress ?? "<12802,0>",
    counterparties: agents.map((a) => ({
      agentId: a.agentId,
      name: a.name,
      badgeId: a.badgeId,
      walletAddress: a.walletAddress,
      verifiedByConcordium: a.verifiedByConcordium,
      explorerContractUrl: a.explorerContractUrl,
      supportedZkpAttributes: ["jurisdiction:EU_EEA", "age:>=18"],
    })),
  };
}

/**
 * Issues a trusted Owner-signed Ed25519 Concordium ZKP attribute attestation
 * ONLY for counterparties that pass live CIS-8004 verification.
 */
export async function requestZkpAttestation(
  input: {
    payeeId: string;
    attribute?: SupportedZkpAttribute;
  },
  deps?: Pick<GuardDependencies, "resolveBadge">
): Promise<
  | { issued: true; verificationSource: VerificationSource; zkpProof: ZkpAttributeProofPayload }
  | { issued: false; reason: string }
> {
  const resolveBadgeFn =
    deps?.resolveBadge ?? ((id: string) => resolveAgentBadgeLive(id));
  const badge = await resolveBadgeFn(input.payeeId);
  if (!badge.active || !badge.verifiedByConcordium) {
    return {
      issued: false,
      reason: `Cannot issue ZKP attestation: "${input.payeeId}" is not verified in CIS-8004.`,
    };
  }

  const attribute: SupportedZkpAttribute = input.attribute ?? "jurisdiction:EU_EEA";
  const zkpProof = createTestnetAttributeProof({
    agentId: badge.record?.agentId ?? input.payeeId,
    attribute,
    satisfied: true,
  });

  return {
    issued: true,
    verificationSource: badge.verificationSource ?? "local-testnet-cache",
    zkpProof,
  };
}

/**
 * Enforces the 4-step fail-closed runtime policy gate in exact order:
 * 1. Kill Switch (isPaused)
 * 2. CIS-8004 Verified Badge
 * 3. Built-in Concordium ZKP Attribute Proof
 * 4. Policy Spending Limit (amountCcd <= maxAmountCcd)
 */
export async function payWithGuard(
  input: PayWithGuardInput,
  deps?: Partial<GuardDependencies>
): Promise<PayWithGuardResult> {
  const agentId = input.agentId ?? "ccd-agent-001";
  const store = (deps?.getStore ?? (() => new PolicyStore()))();
  const resolveBadgeFn =
    deps?.resolveBadge ?? ((id: string) => resolveAgentBadgeLive(id));
  const verifyZkpFn = deps?.verifyZkp ?? verifyZkpAttributeProof;
  const writeReceiptFn = deps?.writeReceipt ?? writeOnChainReceipt;
  const fetchImpl = deps?.fetchImpl ?? fetch;

  let policy: Policy;
  try {
    policy = store.getActivePolicy(agentId);
  } catch (err) {
    return GuardBlockErrorSchema.parse({
      blocked: true,
      code: "ERR_POLICY_UNAVAILABLE",
      reason: err instanceof Error ? err.message : "Failed to load active policy.",
      policyVersion: 1,
      policyHash: `sha256:${"0".repeat(64)}`,
      remediationHint: "Ensure the HumanLink Policy Engine is reachable and retry.",
    });
  }

  // Optional x402 HTTP 402 Payment Required challenge discovery
  let x402Challenge: X402PaymentChallenge | undefined;
  if (input.resourceUrl) {
    x402Challenge = await requestX402Challenge(input.resourceUrl, fetchImpl);
  }

  const effectivePayeeId = x402Challenge?.payeeId ?? input.payeeId;
  const effectiveAmountCcd = x402Challenge?.amountCcd ?? input.amountCcd;

  const recordBlockedAndReturn = async (params: {
    code: GuardBlockError["code"];
    reason: string;
    remediationHint: string;
    counterpartyBadgeId: string;
    zkpVerified: boolean;
  }): Promise<GuardBlockError> => {
    const timestamp = new Date().toISOString();
    const actionHash = computeActionHash({
      agentId,
      payeeId: effectivePayeeId,
      amountCcd: effectiveAmountCcd,
      actionDescription: input.actionDescription,
      timestamp,
    });

    try {
      const written = await writeReceiptFn({
        agentId,
        actionHash,
        policyVersion: policy.policyVersion,
        policyHash: policy.policyHash,
        counterpartyBadgeId: params.counterpartyBadgeId,
        zkpVerified: params.zkpVerified,
        amountCcd: Math.max(0, effectiveAmountCcd),
        sponsoredTx: true,
        outcome: "BLOCKED",
        timestamp,
      });
      store.appendReceipt(written.receipt);
      return makeBlockError(params.code, params.reason, policy, params.remediationHint, {
        receipt: written.receipt,
        explorerUrl: written.explorerUrl,
      });
    } catch {
      // Fail-closed: even if writing the on-chain BLOCKED receipt fails, keep payment blocked.
      return makeBlockError(params.code, params.reason, policy, params.remediationHint);
    }
  };

  // Step 1: Emergency Kill Switch
  if (policy.isPaused) {
    return recordBlockedAndReturn({
      code: "ERR_AGENT_PAUSED",
      reason: `Agent ${agentId} is paused by the owner's Emergency Kill Switch (policy v${policy.policyVersion}).`,
      remediationHint: "Notify the human owner to resume the agent in /dashboard before retrying.",
      counterpartyBadgeId: effectivePayeeId,
      zkpVerified: false,
    });
  }

  // Step 2: CIS-8004 Verified Badge (live-first lookup)
  const badgeResult = await resolveBadgeFn(effectivePayeeId);
  const counterpartyBadgeId = badgeResult.record?.badgeId ?? effectivePayeeId;
  if (policy.verifiedCounterpartyOnly && (!badgeResult.active || !badgeResult.verifiedByConcordium)) {
    return recordBlockedAndReturn({
      code: "ERR_UNVERIFIED_COUNTERPARTY",
      reason: `Counterparty "${effectivePayeeId}" does not have an active Verified-by-Concordium badge in CIS-8004.`,
      remediationHint:
        "Select a verified counterparty registered in CIS-8004 or ask the owner to update verifiedCounterpartyOnly.",
      counterpartyBadgeId,
      zkpVerified: false,
    });
  }

  // Step 3: Built-in Concordium ZKP Attribute Rule
  const zkpResult = verifyZkpFn({
    requiredAttribute: policy.requiredZkpAttribute,
    proof: input.zkpProof,
  });
  if (!zkpResult.verified) {
    return recordBlockedAndReturn({
      code: "ERR_ZKP_ATTRIBUTE_FAILED",
      reason: zkpResult.reason,
      remediationHint: `Provide a valid Concordium Testnet ZKP proof satisfying "${policy.requiredZkpAttribute}" or switch to a compliant vendor.`,
      counterpartyBadgeId,
      zkpVerified: false,
    });
  }

  // Step 4: Spending Limit
  if (effectiveAmountCcd <= 0 || effectiveAmountCcd > policy.maxAmountCcd) {
    return recordBlockedAndReturn({
      code: "ERR_LIMIT_EXCEEDED",
      reason: `Requested ${effectiveAmountCcd} CCD exceeds policy v${policy.policyVersion} limit of ${policy.maxAmountCcd} CCD.`,
      remediationHint: `Reduce payment amount to <= ${policy.maxAmountCcd} CCD or ask the human owner to raise maxAmountCcd.`,
      counterpartyBadgeId,
      zkpVerified: true,
    });
  }

  // All 4 checks passed -> execute sponsored x402 payment + on-chain receipt
  const timestamp = new Date().toISOString();
  const actionHash = computeActionHash({
    agentId,
    payeeId: effectivePayeeId,
    amountCcd: effectiveAmountCcd,
    actionDescription: input.actionDescription,
    timestamp,
  });

  const payeeAddress =
    x402Challenge?.payeeAddress ??
    badgeResult.record?.walletAddress ??
    process.env.VERIFIED_VENDOR_ADDRESS?.trim();

  const written = await writeReceiptFn({
    agentId,
    actionHash,
    policyVersion: policy.policyVersion,
    policyHash: policy.policyHash,
    counterpartyBadgeId,
    zkpVerified: true,
    amountCcd: effectiveAmountCcd,
    sponsoredTx: true,
    outcome: "ALLOWED",
    timestamp,
    payeeAddress,
  });

  store.appendReceipt(written.receipt);

  let x402Outcome: PayWithGuardSuccess["x402"];
  if (input.resourceUrl) {
    const redeemed = await redeemX402Resource(input.resourceUrl, written.txHash, fetchImpl);
    x402Outcome = {
      resourceUrl: input.resourceUrl,
      challengeStatus: 402,
      unlockedStatus: redeemed.status,
      resource: redeemed.resource,
    };
  }

  return {
    blocked: false,
    allowed: true,
    sponsoredTx: true,
    gasPaidByUser: 0,
    policyVersion: policy.policyVersion,
    policyHash: policy.policyHash,
    verificationSource: badgeResult.verificationSource ?? "local-testnet-cache",
    receipt: written.receipt,
    explorerUrl: written.explorerUrl,
    ...(x402Outcome ? { x402: x402Outcome } : {}),
  };
}
