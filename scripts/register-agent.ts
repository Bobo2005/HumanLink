import "dotenv/config";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { AgentCardSchema, createPolicyVersion } from "@humanlink/shared";
import {
  createTestnetClient,
  probeAgentRegistryMcp,
  registerTestnetAgent,
  resolveAgentBadgeLive,
  verifyCis8004ContractOnChain,
} from "@humanlink/concordium";

async function main(): Promise<void> {
  const ownerAddress = process.env.OWNER_WALLET_ADDRESS?.trim();
  const agentAddress = process.env.AGENT_WALLET_ADDRESS?.trim();
  const verifiedVendorAddress = process.env.VERIFIED_VENDOR_ADDRESS?.trim();
  const unverifiedVendorAddress = process.env.UNVERIFIED_VENDOR_ADDRESS?.trim();
  const publicBaseUrl = (process.env.PUBLIC_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const mcpPort = process.env.MCP_SERVER_PORT ?? "3001";

  if (!ownerAddress || !agentAddress || !verifiedVendorAddress) {
    throw new Error(
      "Missing OWNER_WALLET_ADDRESS, AGENT_WALLET_ADDRESS, or VERIFIED_VENDOR_ADDRESS in .env"
    );
  }

  console.log("=== HumanLink: CIS-8004 Agent Registration (Concordium Testnet) ===");
  const client = createTestnetClient();

  // 1. Verify live CIS-8004 contract on Concordium Testnet
  const contract = await verifyCis8004ContractOnChain(client);
  console.log(`CIS-8004 Contract : ${contract.contractAddress} (${contract.name})`);
  console.log(`Contract Methods  : ${contract.methods.length} methods detected on Testnet`);
  console.log(`Method List       : ${contract.methods.slice(0, 8).join(", ")}${contract.methods.length > 8 ? " ..." : ""}`);

  // 2. Probe hosted Concordium Agent Registry MCP
  const mcpProbe = await probeAgentRegistryMcp();
  console.log(
    `Registry MCP      : ${mcpProbe.endpoint} (${mcpProbe.reachable ? "ONLINE" : "OFFLINE/SKIPPED"})`
  );
  if (mcpProbe.tools.length > 0) {
    console.log(`Registry MCP Tools: ${mcpProbe.tools.join(", ")}`);
  }

  // 3. Register primary HumanLink Agent + Verified Counterparty Agent
  const primaryAgent = await registerTestnetAgent(client, {
    agentId: "ccd-agent-001",
    name: "HumanLink Primary Agent",
    role: "primary",
    walletAddress: agentAddress,
    ownerAddress,
  });

  const vendorAgent = await registerTestnetAgent(client, {
    agentId: "ccd-agent-vendor-01",
    name: "HumanLink Verified Vendor",
    role: "counterparty",
    walletAddress: verifiedVendorAddress,
    ownerAddress,
  });

  // 4. Create initial v1 Policy & generate agent-card.json
  const initialPolicy = createPolicyVersion({
    agentId: primaryAgent.agentId,
    isPaused: false,
    maxAmountCcd: 10,
    verifiedCounterpartyOnly: true,
    requiredZkpAttribute: "jurisdiction:EU_EEA",
  });

  const agentCard = AgentCardSchema.parse({
    agentId: primaryAgent.agentId,
    name: primaryAgent.name,
    badgeId: primaryAgent.badgeId,
    verifiedByConcordium: primaryAgent.verifiedByConcordium,
    network: "testnet",
    mcpEndpoint: `http://localhost:${mcpPort}/mcp`,
    a2aEndpoint: `${publicBaseUrl}/.well-known/agent.json`,
    walletAddress: primaryAgent.walletAddress,
    policyVersion: initialPolicy.policyVersion,
    policyHash: initialPolicy.policyHash,
    updatedAt: initialPolicy.updatedAt,
  });

  const cardPath = join(process.cwd(), "agent-card.json");
  writeFileSync(cardPath, JSON.stringify(agentCard, null, 2));

  // 5. Verify both badges resolve live & unverified resolves as inactive
  const primaryCheck = await resolveAgentBadgeLive(primaryAgent.agentId, { client });
  const vendorCheck = await resolveAgentBadgeLive(vendorAgent.agentId, { client });

  console.log("\n=== Live Verification Results ===");
  console.log(
    `Primary Agent  : ${primaryAgent.agentId} | Badge: ${primaryAgent.badgeId} | Active: ${primaryCheck.active} | Source: ${primaryCheck.verificationSource}`
  );
  console.log(
    `Verified Vendor: ${vendorAgent.agentId} | Badge: ${vendorAgent.badgeId} | Active: ${vendorCheck.active} | Source: ${vendorCheck.verificationSource}`
  );
  if (unverifiedVendorAddress && unverifiedVendorAddress !== verifiedVendorAddress) {
    const unverifiedCheck = await resolveAgentBadgeLive(unverifiedVendorAddress, { client });
    console.log(
      `Unverified Addr: ${unverifiedVendorAddress} | Active: ${unverifiedCheck.active} (expected false) | Source: ${unverifiedCheck.verificationSource}`
    );
  } else {
    const unverifiedCheck = await resolveAgentBadgeLive("unverified-vendor-99", { client });
    console.log(
      `Unverified ID  : unverified-vendor-99 | Active: ${unverifiedCheck.active} (expected false) | Source: ${unverifiedCheck.verificationSource}`
    );
    console.log(
      "Note: UNVERIFIED_VENDOR_ADDRESS matches VERIFIED_VENDOR_ADDRESS in .env; set a distinct address for unverified demo testing."
    );
  }
  console.log(`Agent Card     : written to ${cardPath}`);
  console.log(`Policy Version : v${agentCard.policyVersion} (${agentCard.policyHash})`);
  console.log(`CIS-8004 Link  : ${primaryAgent.explorerContractUrl}`);
}

main().catch((err) => {
  console.error("register-agent failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
