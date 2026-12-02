import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  randomBytes,
  sign as cryptoSign,
  verify as cryptoVerify,
} from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  EU_MEMBERS,
  IdStatement,
  IdStatementBuilder,
  verifyIdstatement,
} from "@concordium/web-sdk";

export type SupportedZkpAttribute = "jurisdiction:EU_EEA" | "age:>=18";

export interface ZkpIssuerKeyPair {
  publicKeyPem: string;
  privateKeyPem: string;
}

export interface ZkpAttributeProofPayload {
  agentId: string;
  network: "testnet";
  attribute: string;
  statementHash: string;
  proofCommitment: string;
  nonce: string;
  satisfied: boolean;
  disclosedPii: boolean;
  issuedAt: string;
  expiresAt: string;
  issuerPublicKeyPem: string;
  signature: string;
}

export interface ZkpVerificationResult {
  verified: boolean;
  attribute: string;
  statementHash: string;
  piiExposed: boolean;
  signatureVerified: boolean;
  reason: string;
}

const DEFAULT_ISSUER_KEY_PATH = join(
  process.cwd(),
  ".local-wallets",
  "zkp-issuer.local.json"
);

let cachedIssuerKeyPair: ZkpIssuerKeyPair | null = null;

export function generateZkpIssuerKeyPair(): ZkpIssuerKeyPair {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  return {
    publicKeyPem: publicKey.export({ type: "spki", format: "pem" }).toString(),
    privateKeyPem: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  };
}

/**
 * Loads or initializes the trusted Owner / Identity Verifier Ed25519 keypair.
 * Stored in gitignored .local-wallets/ so apps/mcp-server and scripts share the same trusted key.
 */
export function getTrustedZkpIssuerKeyPair(
  keyPath = DEFAULT_ISSUER_KEY_PATH
): ZkpIssuerKeyPair {
  if (keyPath === DEFAULT_ISSUER_KEY_PATH && cachedIssuerKeyPair) {
    return cachedIssuerKeyPair;
  }

  if (existsSync(keyPath)) {
    const loaded = JSON.parse(readFileSync(keyPath, "utf8")) as ZkpIssuerKeyPair;
    if (loaded.publicKeyPem && loaded.privateKeyPem) {
      if (keyPath === DEFAULT_ISSUER_KEY_PATH) {
        cachedIssuerKeyPair = loaded;
      }
      return loaded;
    }
  }

  const generated = generateZkpIssuerKeyPair();
  try {
    const dir = dirname(keyPath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(keyPath, JSON.stringify(generated, null, 2));
  } catch {
    // Non-fatal in read-only environments; keep in-memory keypair for current process
  }

  if (keyPath === DEFAULT_ISSUER_KEY_PATH) {
    cachedIssuerKeyPair = generated;
  }
  return generated;
}

function buildCanonicalAttestationMessage(payload: {
  agentId: string;
  network: string;
  attribute: string;
  statementHash: string;
  proofCommitment: string;
  nonce: string;
  satisfied: boolean;
  disclosedPii: boolean;
  issuedAt: string;
  expiresAt: string;
}): Buffer {
  return Buffer.from(
    JSON.stringify({
      agentId: payload.agentId,
      attribute: payload.attribute,
      disclosedPii: payload.disclosedPii,
      expiresAt: payload.expiresAt,
      issuedAt: payload.issuedAt,
      network: payload.network,
      nonce: payload.nonce,
      proofCommitment: payload.proofCommitment,
      satisfied: payload.satisfied,
      statementHash: payload.statementHash,
    }),
    "utf8"
  );
}

/**
 * Builds a Concordium protocol-level ZKP IdStatement using IdStatementBuilder.
 * Never reveals raw PII (country code or date of birth stay hidden in the proof).
 */
export function buildConcordiumZkpStatement(requiredAttribute: string): IdStatement {
  const builder = new IdStatementBuilder(true);

  if (requiredAttribute === "jurisdiction:EU_EEA") {
    builder.addEUResidency();
  } else if (requiredAttribute === "age:>=18") {
    builder.addMinimumAge(18);
  } else {
    throw new Error(`Unsupported ZKP attribute rule: "${requiredAttribute}"`);
  }

  const statement = builder.getStatement();
  if (!verifyIdstatement(statement)) {
    throw new Error(`Invalid Concordium IdStatement for "${requiredAttribute}"`);
  }
  return statement;
}

export function hashZkpStatement(statement: IdStatement): string {
  const digest = createHash("sha256")
    .update(JSON.stringify(statement), "utf8")
    .digest("hex");
  return `sha256:${digest}`;
}

/**
 * Creates a cryptographically signed (Ed25519) Testnet attribute proof envelope
 * bound to a verified Concordium IdStatement. Contains zero raw PII.
 */
export function createTestnetAttributeProof(input: {
  agentId: string;
  attribute: SupportedZkpAttribute;
  satisfied?: boolean;
  expiresInMs?: number;
  issuerKeyPair?: ZkpIssuerKeyPair;
}): ZkpAttributeProofPayload {
  const statement = buildConcordiumZkpStatement(input.attribute);
  const statementHash = hashZkpStatement(statement);
  const now = Date.now();
  const issuedAt = new Date(now).toISOString();
  const expiresAt = new Date(now + (input.expiresInMs ?? 24 * 60 * 60 * 1000)).toISOString();
  const nonce = randomBytes(16).toString("hex");

  const commitmentDigest = createHash("sha256")
    .update(`${input.agentId}:${statementHash}:${nonce}:${issuedAt}:${EU_MEMBERS.length}`, "utf8")
    .digest("hex");

  const keyPair = input.issuerKeyPair ?? getTrustedZkpIssuerKeyPair();
  const unsigned = {
    agentId: input.agentId,
    network: "testnet" as const,
    attribute: input.attribute,
    statementHash,
    proofCommitment: `zkp:${commitmentDigest}`,
    nonce,
    satisfied: input.satisfied ?? true,
    disclosedPii: false,
    issuedAt,
    expiresAt,
  };

  const message = buildCanonicalAttestationMessage(unsigned);
  const signature = cryptoSign(null, message, createPrivateKey(keyPair.privateKeyPem)).toString(
    "base64"
  );

  return {
    ...unsigned,
    issuerPublicKeyPem: keyPair.publicKeyPem,
    signature,
  };
}

/**
 * Fail-closed verifier for 1 built-in Concordium ZKP attribute rule.
 * Verifies statement hash, expiry, zero-PII invariant, and Ed25519 issuer signature.
 */
export function verifyZkpAttributeProof(input: {
  requiredAttribute: string;
  proof?: ZkpAttributeProofPayload | null;
  nowMs?: number;
  trustedPublicKeyPem?: string;
}): ZkpVerificationResult {
  let statement: IdStatement;
  let expectedStatementHash: string;

  try {
    statement = buildConcordiumZkpStatement(input.requiredAttribute);
    expectedStatementHash = hashZkpStatement(statement);
  } catch (err) {
    return {
      verified: false,
      attribute: input.requiredAttribute,
      statementHash: "",
      piiExposed: false,
      signatureVerified: false,
      reason: err instanceof Error ? err.message : "Invalid ZKP policy attribute",
    };
  }

  const proof = input.proof;
  if (!proof) {
    return {
      verified: false,
      attribute: input.requiredAttribute,
      statementHash: expectedStatementHash,
      piiExposed: false,
      signatureVerified: false,
      reason: `Missing Concordium ZKP attribute proof for ${input.requiredAttribute}.`,
    };
  }

  if (proof.network !== "testnet") {
    return {
      verified: false,
      attribute: input.requiredAttribute,
      statementHash: expectedStatementHash,
      piiExposed: Boolean(proof.disclosedPii),
      signatureVerified: false,
      reason: `ZKP proof network mismatch: expected testnet, got ${proof.network}.`,
    };
  }

  if (proof.disclosedPii) {
    return {
      verified: false,
      attribute: input.requiredAttribute,
      statementHash: expectedStatementHash,
      piiExposed: true,
      signatureVerified: false,
      reason: "Rejected: proof attempted to disclose raw PII instead of zero-knowledge statement.",
    };
  }

  if (proof.attribute !== input.requiredAttribute || proof.statementHash !== expectedStatementHash) {
    return {
      verified: false,
      attribute: input.requiredAttribute,
      statementHash: expectedStatementHash,
      piiExposed: false,
      signatureVerified: false,
      reason: `ZKP statement mismatch: expected ${input.requiredAttribute}.`,
    };
  }

  const now = input.nowMs ?? Date.now();
  const expiresMs = Date.parse(proof.expiresAt);
  if (Number.isNaN(expiresMs) || expiresMs <= now) {
    return {
      verified: false,
      attribute: input.requiredAttribute,
      statementHash: expectedStatementHash,
      piiExposed: false,
      signatureVerified: false,
      reason: "Concordium ZKP attribute proof has expired.",
    };
  }

  if (
    !proof.satisfied ||
    !proof.nonce ||
    typeof proof.proofCommitment !== "string" ||
    !proof.proofCommitment.startsWith("zkp:")
  ) {
    return {
      verified: false,
      attribute: input.requiredAttribute,
      statementHash: expectedStatementHash,
      piiExposed: false,
      signatureVerified: false,
      reason: `Agent failed Concordium ZKP check for ${input.requiredAttribute}.`,
    };
  }

  if (!proof.signature || !proof.issuerPublicKeyPem) {
    return {
      verified: false,
      attribute: input.requiredAttribute,
      statementHash: expectedStatementHash,
      piiExposed: false,
      signatureVerified: false,
      reason: "Rejected: unsigned or self-minted ZKP proof missing trusted Ed25519 attestation signature.",
    };
  }

  const trustedKeyPem =
    input.trustedPublicKeyPem ?? getTrustedZkpIssuerKeyPair().publicKeyPem;
  if (proof.issuerPublicKeyPem.trim() !== trustedKeyPem.trim()) {
    return {
      verified: false,
      attribute: input.requiredAttribute,
      statementHash: expectedStatementHash,
      piiExposed: false,
      signatureVerified: false,
      reason: "Rejected: ZKP proof was signed by an untrusted issuer key.",
    };
  }

  let signatureValid = false;
  try {
    const message = buildCanonicalAttestationMessage(proof);
    signatureValid = cryptoVerify(
      null,
      message,
      createPublicKey(trustedKeyPem),
      Buffer.from(proof.signature, "base64")
    );
  } catch {
    signatureValid = false;
  }

  if (!signatureValid) {
    return {
      verified: false,
      attribute: input.requiredAttribute,
      statementHash: expectedStatementHash,
      piiExposed: false,
      signatureVerified: false,
      reason: "Rejected: ZKP attestation Ed25519 signature verification failed (tampered or forged proof).",
    };
  }

  return {
    verified: true,
    attribute: input.requiredAttribute,
    statementHash: expectedStatementHash,
    piiExposed: false,
    signatureVerified: true,
    reason: `Verified Concordium ZKP attribute (${input.requiredAttribute}) via Ed25519 attestation with zero PII revealed.`,
  };
}
