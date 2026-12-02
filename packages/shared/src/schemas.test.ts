import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  AgentCardSchema,
  AuditBundleSchema,
  GuardBlockErrorSchema,
  PolicyRuleFields,
  ReceiptSchema,
  canonicalJson,
  computeActionHash,
  computePolicyHash,
  createPolicyVersion,
} from "./index.js";

const basePolicyFields: PolicyRuleFields = {
  agentId: "ccd-agent-001",
  policyVersion: 1,
  isPaused: false,
  maxAmountCcd: 10,
  verifiedCounterpartyOnly: true,
  requiredZkpAttribute: "jurisdiction:EU_EEA",
  updatedAt: "2026-11-25T09:00:00Z",
};

describe("canonicalJson & computePolicyHash", () => {
  it("produces identical hashes regardless of property insertion order", () => {
    const reordered: PolicyRuleFields = {
      updatedAt: basePolicyFields.updatedAt,
      requiredZkpAttribute: basePolicyFields.requiredZkpAttribute,
      verifiedCounterpartyOnly: basePolicyFields.verifiedCounterpartyOnly,
      maxAmountCcd: basePolicyFields.maxAmountCcd,
      isPaused: basePolicyFields.isPaused,
      policyVersion: basePolicyFields.policyVersion,
      agentId: basePolicyFields.agentId,
    };

    assert.equal(canonicalJson(basePolicyFields), canonicalJson(reordered));
    assert.equal(computePolicyHash(basePolicyFields), computePolicyHash(reordered));
  });

  it("changes policyHash deterministically whenever any policy field changes", () => {
    const baseHash = computePolicyHash(basePolicyFields);
    assert.match(baseHash, /^sha256:[a-f0-9]{64}$/);

    const mutations: Array<[string, Partial<PolicyRuleFields>]> = [
      ["agentId", { agentId: "ccd-agent-002" }],
      ["policyVersion", { policyVersion: 2 }],
      ["isPaused", { isPaused: true }],
      ["maxAmountCcd", { maxAmountCcd: 5 }],
      ["verifiedCounterpartyOnly", { verifiedCounterpartyOnly: false }],
      ["requiredZkpAttribute", { requiredZkpAttribute: "age:>=18" }],
      ["updatedAt", { updatedAt: "2026-11-25T09:01:00Z" }],
    ];

    const seenHashes = new Set<string>([baseHash]);
    for (const [field, patch] of mutations) {
      const mutatedHash = computePolicyHash({ ...basePolicyFields, ...patch });
      assert.notEqual(
        mutatedHash,
        baseHash,
        `Expected policyHash to change when ${field} changes`
      );
      assert.equal(
        seenHashes.has(mutatedHash),
        false,
        `Expected unique policyHash for mutation of ${field}`
      );
      seenHashes.add(mutatedHash);
    }
  });

  it("increments policyVersion and updates policyHash via createPolicyVersion", () => {
    const v1 = createPolicyVersion({
      agentId: "ccd-agent-001",
      isPaused: false,
      maxAmountCcd: 10,
      verifiedCounterpartyOnly: true,
      requiredZkpAttribute: "jurisdiction:EU_EEA",
      updatedAt: "2026-11-25T09:00:00Z",
    });

    const v2 = createPolicyVersion(
      {
        agentId: "ccd-agent-001",
        isPaused: true,
        maxAmountCcd: 10,
        verifiedCounterpartyOnly: true,
        requiredZkpAttribute: "jurisdiction:EU_EEA",
        updatedAt: "2026-11-25T09:05:00Z",
      },
      v1
    );

    assert.equal(v1.policyVersion, 1);
    assert.equal(v2.policyVersion, 2);
    assert.notEqual(v1.policyHash, v2.policyHash);
  });
});

describe("Zod schemas validation", () => {
  it("validates Receipt, AgentCard, GuardBlockError, and AuditBundle", () => {
    const v1 = createPolicyVersion({
      agentId: "ccd-agent-001",
      isPaused: false,
      maxAmountCcd: 10,
      verifiedCounterpartyOnly: true,
      requiredZkpAttribute: "jurisdiction:EU_EEA",
      updatedAt: "2026-11-25T09:00:00Z",
    });

    const actionHash = computeActionHash({
      agentId: "ccd-agent-001",
      payeeId: "ccd-agent-vendor-01",
      amountCcd: 2.5,
      actionDescription: "Pay market data API",
      timestamp: "2026-11-25T09:05:00Z",
    });

    const receipt = ReceiptSchema.parse({
      receiptId: "rcpt_001",
      agentId: "ccd-agent-001",
      actionHash,
      policyVersion: v1.policyVersion,
      policyHash: v1.policyHash,
      counterpartyBadgeId: "ccd-agent-vendor-01",
      zkpVerified: true,
      amountCcd: 2.5,
      sponsoredTx: true,
      outcome: "ALLOWED",
      txHash: "0xabc123",
      explorerUrl: "https://ccdexplorer.io/testnet/transaction/0xabc123",
      timestamp: "2026-11-25T09:05:00Z",
    });

    const card = AgentCardSchema.parse({
      agentId: "ccd-agent-001",
      name: "HumanLink Demo Agent",
      badgeId: "badge-001",
      verifiedByConcordium: true,
      network: "testnet",
      mcpEndpoint: "https://mcp.humanlink.local",
      walletAddress: "3abc...",
      policyVersion: v1.policyVersion,
      policyHash: v1.policyHash,
      updatedAt: v1.updatedAt,
    });

    const blockError = GuardBlockErrorSchema.parse({
      blocked: true,
      code: "ERR_AGENT_PAUSED",
      reason: "Agent paused by Emergency Kill Switch.",
      policyVersion: v1.policyVersion,
      policyHash: v1.policyHash,
      remediationHint: "Ask the human owner to resume the agent in /dashboard.",
    });

    const bundle = AuditBundleSchema.parse({
      standard: "EU_AI_ACT_ARTICLE_12",
      network: "testnet",
      exportedAt: "2026-11-25T09:10:00Z",
      agent: {
        agentId: card.agentId,
        badgeId: card.badgeId,
        verifiedByConcordium: card.verifiedByConcordium,
      },
      policyHistory: [v1],
      receipts: [receipt],
    });

    assert.equal(blockError.code, "ERR_AGENT_PAUSED");
    assert.equal(bundle.receipts.length, 1);
  });

  it("rejects invalid policyHash format", () => {
    assert.throws(() =>
      AgentCardSchema.parse({
        agentId: "ccd-agent-001",
        name: "Invalid Card",
        badgeId: "badge-001",
        verifiedByConcordium: true,
        network: "testnet",
        mcpEndpoint: "https://mcp.humanlink.local",
        walletAddress: "3abc...",
        policyVersion: 1,
        policyHash: "not-a-sha256",
        updatedAt: "2026-11-25T09:00:00Z",
      })
    );
  });
});
