import { z } from "zod";

export const Sha256HashSchema = z
  .string()
  .regex(/^sha256:[a-f0-9]{64}$/, "Expected sha256:<64-hex> digest");

export const IsoTimestampSchema = z.string().datetime({ offset: true });

export const PolicyRuleFieldsSchema = z.object({
  agentId: z.string().min(1),
  policyVersion: z.number().int().positive(),
  isPaused: z.boolean(),
  maxAmountCcd: z.number().nonnegative(),
  verifiedCounterpartyOnly: z.boolean(),
  requiredZkpAttribute: z.string().min(1),
  updatedAt: IsoTimestampSchema,
});

export const PolicySchema = PolicyRuleFieldsSchema.extend({
  policyHash: Sha256HashSchema,
});

export type PolicyRuleFields = z.infer<typeof PolicyRuleFieldsSchema>;
export type Policy = z.infer<typeof PolicySchema>;

export const ReceiptOutcomeSchema = z.enum(["ALLOWED", "BLOCKED"]);
export type ReceiptOutcome = z.infer<typeof ReceiptOutcomeSchema>;

export const ReceiptSchema = z.object({
  receiptId: z.string().min(1),
  agentId: z.string().min(1),
  actionHash: Sha256HashSchema,
  policyVersion: z.number().int().positive(),
  policyHash: Sha256HashSchema,
  counterpartyBadgeId: z.string().min(1),
  zkpVerified: z.boolean(),
  amountCcd: z.number().nonnegative(),
  sponsoredTx: z.boolean(),
  outcome: ReceiptOutcomeSchema,
  txHash: z.string().min(1),
  explorerUrl: z.string().url(),
  timestamp: IsoTimestampSchema,
});

export type Receipt = z.infer<typeof ReceiptSchema>;

export const AgentCardSchema = z.object({
  agentId: z.string().min(1),
  name: z.string().min(1),
  badgeId: z.string().min(1),
  verifiedByConcordium: z.boolean(),
  network: z.literal("testnet"),
  mcpEndpoint: z.string().url(),
  a2aEndpoint: z.string().url().optional(),
  walletAddress: z.string().min(1),
  policyVersion: z.number().int().positive(),
  policyHash: Sha256HashSchema,
  updatedAt: IsoTimestampSchema,
});

export type AgentCard = z.infer<typeof AgentCardSchema>;

export const GuardBlockCodeSchema = z.enum([
  "ERR_AGENT_PAUSED",
  "ERR_UNVERIFIED_COUNTERPARTY",
  "ERR_ZKP_ATTRIBUTE_FAILED",
  "ERR_LIMIT_EXCEEDED",
  "ERR_POLICY_UNAVAILABLE",
]);

export type GuardBlockCode = z.infer<typeof GuardBlockCodeSchema>;

export const GuardBlockErrorSchema = z.object({
  blocked: z.literal(true),
  code: GuardBlockCodeSchema,
  reason: z.string().min(1),
  policyVersion: z.number().int().positive(),
  policyHash: Sha256HashSchema,
  remediationHint: z.string().min(1),
  receipt: ReceiptSchema.optional(),
  explorerUrl: z.string().url().optional(),
});

export type GuardBlockError = z.infer<typeof GuardBlockErrorSchema>;

export const AuditBundleSchema = z.object({
  standard: z.literal("EU_AI_ACT_ARTICLE_12"),
  network: z.literal("testnet"),
  exportedAt: IsoTimestampSchema,
  agent: z.object({
    agentId: z.string().min(1),
    badgeId: z.string().min(1),
    verifiedByConcordium: z.boolean(),
  }),
  policyHistory: z.array(PolicySchema).min(1),
  receipts: z.array(ReceiptSchema),
});

export type AuditBundle = z.infer<typeof AuditBundleSchema>;
