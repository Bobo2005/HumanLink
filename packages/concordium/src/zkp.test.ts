import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { verifyIdstatement } from "@concordium/web-sdk";
import {
  buildConcordiumZkpStatement,
  createTestnetAttributeProof,
  generateZkpIssuerKeyPair,
  verifyZkpAttributeProof,
} from "./zkp.js";
import { resolveAgentBadgeLive, saveRegistryState } from "./registry.js";

describe("Concordium built-in ZKP attribute verification", () => {
  it("builds valid Concordium IdStatements for EU_EEA residency and age >= 18", () => {
    const euStatement = buildConcordiumZkpStatement("jurisdiction:EU_EEA");
    const ageStatement = buildConcordiumZkpStatement("age:>=18");

    assert.equal(verifyIdstatement(euStatement), true);
    assert.equal(verifyIdstatement(ageStatement), true);
  });

  it("passes a compliant agent with a valid Ed25519-signed EU_EEA proof and zero PII exposed", () => {
    const compliantProof = createTestnetAttributeProof({
      agentId: "ccd-agent-vendor-01",
      attribute: "jurisdiction:EU_EEA",
      satisfied: true,
    });

    const result = verifyZkpAttributeProof({
      requiredAttribute: "jurisdiction:EU_EEA",
      proof: compliantProof,
    });

    assert.equal(result.verified, true);
    assert.equal(result.signatureVerified, true);
    assert.equal(result.piiExposed, false);
    assert.match(result.statementHash, /^sha256:[a-f0-9]{64}$/);
  });

  it("fails closed when an agent is missing a ZKP proof", () => {
    const result = verifyZkpAttributeProof({
      requiredAttribute: "jurisdiction:EU_EEA",
      proof: undefined,
    });

    assert.equal(result.verified, false);
    assert.equal(result.signatureVerified, false);
    assert.match(result.reason, /Missing Concordium ZKP attribute proof/);
  });

  it("fails closed when an agent is non-compliant (wrong attribute, unsatisfied, or expired)", () => {
    const wrongAttrProof = createTestnetAttributeProof({
      agentId: "ccd-agent-vendor-02",
      attribute: "age:>=18",
      satisfied: true,
    });
    const wrongAttrResult = verifyZkpAttributeProof({
      requiredAttribute: "jurisdiction:EU_EEA",
      proof: wrongAttrProof,
    });
    assert.equal(wrongAttrResult.verified, false);

    const failedCheckProof = createTestnetAttributeProof({
      agentId: "ccd-agent-vendor-03",
      attribute: "jurisdiction:EU_EEA",
      satisfied: false,
    });
    const failedResult = verifyZkpAttributeProof({
      requiredAttribute: "jurisdiction:EU_EEA",
      proof: failedCheckProof,
    });
    assert.equal(failedResult.verified, false);

    const expiredProof = createTestnetAttributeProof({
      agentId: "ccd-agent-vendor-04",
      attribute: "jurisdiction:EU_EEA",
      satisfied: true,
      expiresInMs: -1000,
    });
    const expiredResult = verifyZkpAttributeProof({
      requiredAttribute: "jurisdiction:EU_EEA",
      proof: expiredProof,
    });
    assert.equal(expiredResult.verified, false);
  });

  it("fails closed on tampered proofCommitment, tampered attribute, unsigned self-minted proof, or untrusted issuer key", () => {
    const valid = createTestnetAttributeProof({
      agentId: "ccd-agent-vendor-01",
      attribute: "jurisdiction:EU_EEA",
      satisfied: true,
    });

    // 1. Tampered proofCommitment
    const tamperedCommitment = {
      ...valid,
      proofCommitment: `zkp:${"f".repeat(64)}`,
    };
    const tamperedCommitmentRes = verifyZkpAttributeProof({
      requiredAttribute: "jurisdiction:EU_EEA",
      proof: tamperedCommitment,
    });
    assert.equal(tamperedCommitmentRes.verified, false);
    assert.equal(tamperedCommitmentRes.signatureVerified, false);

    // 2. Tampered attribute
    const tamperedAttr = {
      ...valid,
      attribute: "age:>=18",
    };
    const tamperedAttrRes = verifyZkpAttributeProof({
      requiredAttribute: "age:>=18",
      proof: tamperedAttr,
    });
    assert.equal(tamperedAttrRes.verified, false);

    // 3. Unsigned / self-minted proof
    const unsignedProof = {
      ...valid,
      signature: "",
      issuerPublicKeyPem: "",
    };
    const unsignedRes = verifyZkpAttributeProof({
      requiredAttribute: "jurisdiction:EU_EEA",
      proof: unsignedProof,
    });
    assert.equal(unsignedRes.verified, false);
    assert.match(unsignedRes.reason, /unsigned or self-minted/i);

    // 4. Signed by an attacker's untrusted Ed25519 keypair
    const rogueKeys = generateZkpIssuerKeyPair();
    const rogueProof = createTestnetAttributeProof({
      agentId: "ccd-agent-vendor-01",
      attribute: "jurisdiction:EU_EEA",
      satisfied: true,
      issuerKeyPair: rogueKeys,
    });
    const rogueRes = verifyZkpAttributeProof({
      requiredAttribute: "jurisdiction:EU_EEA",
      proof: rogueProof,
    });
    assert.equal(rogueRes.verified, false);
    assert.match(rogueRes.reason, /untrusted issuer key/i);
  });
});

describe("CIS-8004 live badge resolution", () => {
  it("resolves via hosted CIS-8004 MCP when reachable and fails closed on unregistered agents", async () => {
    const mockFetch: typeof fetch = async (_url, init) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        method?: string;
        params?: { arguments?: { agentId?: string } };
      };
      if (body.method === "initialize") {
        return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: {} }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (body.method === "tools/list") {
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: 2,
            result: { tools: [{ name: "get_agent_badge" }] },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      const requested = body.params?.arguments?.agentId;
      const isVerified = requested === "ccd-agent-vendor-01";
      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: 3,
          result: {
            structuredContent: { verifiedByConcordium: isVerified, active: isVerified },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const dir = mkdtempSync(join(tmpdir(), "humanlink-reg-"));
    const statePath = join(dir, "registry.json");
    try {
      saveRegistryState({ network: "testnet", contractAddress: "<12802,0>", agents: {} }, statePath);

      const verified = await resolveAgentBadgeLive("ccd-agent-vendor-01", {
        fetchImpl: mockFetch,
        statePath,
        skipOnChain: true,
      });
      assert.equal(verified.active, true);
      assert.equal(verified.verifiedByConcordium, true);
      assert.equal(verified.verificationSource, "cis8004-mcp");

      const unverified = await resolveAgentBadgeLive("unverified-vendor-99", {
        fetchImpl: mockFetch,
        statePath,
        skipOnChain: true,
      });
      assert.equal(unverified.active, false);
      assert.equal(unverified.verifiedByConcordium, false);
      assert.equal(unverified.verificationSource, "cis8004-mcp");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
