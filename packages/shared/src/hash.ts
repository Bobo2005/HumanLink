import { createHash } from "node:crypto";
import {
  PolicyRuleFields,
  PolicyRuleFieldsSchema,
  Policy,
  PolicySchema,
} from "./schemas.js";

/**
 * Recursively sorts object keys for deterministic JSON serialization.
 */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  const sortedKeys = Object.keys(record).sort();
  const entries = sortedKeys
    .filter((key) => record[key] !== undefined)
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`);
  return `{${entries.join(",")}}`;
}

/**
 * Computes a prefixed SHA-256 hex digest (`sha256:<64-hex>`).
 */
export function sha256Hex(input: string): string {
  const digest = createHash("sha256").update(input, "utf8").digest("hex");
  return `sha256:${digest}`;
}

/**
 * Computes the deterministic policyHash over all canonical policy rule fields.
 */
export function computePolicyHash(fields: PolicyRuleFields): string {
  const parsed = PolicyRuleFieldsSchema.parse(fields);
  return sha256Hex(canonicalJson(parsed));
}

/**
 * Computes a privacy-preserving actionHash for on-chain receipts.
 */
export function computeActionHash(action: {
  agentId: string;
  payeeId: string;
  amountCcd: number;
  actionDescription: string;
  timestamp: string;
}): string {
  return sha256Hex(canonicalJson(action));
}

/**
 * Builds a validated Policy object, incrementing policyVersion when updating.
 */
export function createPolicyVersion(
  rules: Omit<PolicyRuleFields, "policyVersion" | "updatedAt"> & {
    updatedAt?: string;
  },
  previousPolicy?: Pick<Policy, "policyVersion">
): Policy {
  const fields: PolicyRuleFields = {
    agentId: rules.agentId,
    policyVersion: (previousPolicy?.policyVersion ?? 0) + 1,
    isPaused: rules.isPaused,
    maxAmountCcd: rules.maxAmountCcd,
    verifiedCounterpartyOnly: rules.verifiedCounterpartyOnly,
    requiredZkpAttribute: rules.requiredZkpAttribute,
    updatedAt: rules.updatedAt ?? new Date().toISOString(),
  };

  return PolicySchema.parse({
    ...fields,
    policyHash: computePolicyHash(fields),
  });
}
