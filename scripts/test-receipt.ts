import "dotenv/config";
import assert from "node:assert/strict";
import { computeActionHash, createPolicyVersion } from "@humanlink/shared";
import { readOnChainReceipt, writeOnChainReceipt } from "@humanlink/payments";

async function main(): Promise<void> {
  const payeeAddress = process.env.VERIFIED_VENDOR_ADDRESS?.trim();
  if (!payeeAddress) {
    throw new Error("Missing VERIFIED_VENDOR_ADDRESS in .env");
  }

  const policy = createPolicyVersion({
    agentId: "ccd-agent-001",
    isPaused: false,
    maxAmountCcd: 10,
    verifiedCounterpartyOnly: true,
    requiredZkpAttribute: "jurisdiction:EU_EEA",
  });

  const timestamp = new Date().toISOString();
  const actionHash = computeActionHash({
    agentId: "ccd-agent-001",
    payeeId: "ccd-agent-vendor-01",
    amountCcd: 0.01,
    actionDescription: "Phase 7 on-chain receipt verification",
    timestamp,
  });

  console.log("=== HumanLink: Writing Compact On-Chain Receipt (Concordium Testnet) ===");
  const written = await writeOnChainReceipt({
    agentId: "ccd-agent-001",
    actionHash,
    policyVersion: policy.policyVersion,
    policyHash: policy.policyHash,
    counterpartyBadgeId: "ccd-agent-vendor-01",
    zkpVerified: true,
    amountCcd: 0.01,
    sponsoredTx: true,
    outcome: "ALLOWED",
    timestamp,
    payeeAddress,
  });

  console.log(`Written txHash : ${written.txHash}`);
  console.log(`Memo Size      : ${written.onChainBytes} bytes (<= 256 limit)`);
  console.log(`Explorer URL   : ${written.explorerUrl}`);

  console.log("\n=== Reading Receipt Back From Concordium Testnet ===");
  const readBack = await readOnChainReceipt(written.txHash);
  assert.equal(readBack.finalized, true);
  assert.equal(readBack.payload.pv, policy.policyVersion);
  assert.equal(readBack.payload.out, "ALLOWED");
  assert.equal(readBack.payload.zkp, 1);
  assert.equal(readBack.payload.sp, 1);

  console.log(JSON.stringify(readBack, null, 2));
  console.log("\nVerified: on-chain receipt written and read back cleanly from Concordium Testnet!");
}

main().catch((err) => {
  console.error("test-receipt failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
