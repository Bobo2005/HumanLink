import "dotenv/config";
import { computeActionHash } from "@humanlink/shared";
import { writeOnChainReceipt } from "@humanlink/payments";
import { PolicyStore } from "@humanlink/api";

async function main(): Promise<void> {
  const payeeAddress = process.env.VERIFIED_VENDOR_ADDRESS?.trim();
  if (!payeeAddress) {
    throw new Error("Missing VERIFIED_VENDOR_ADDRESS in .env");
  }

  const agentId = "ccd-agent-001";
  const store = new PolicyStore();

  // Ensure v1 policy is active (10 CCD max, EU_EEA ZKP, verifiedOnly=true)
  let v1 = store.getActivePolicy(agentId);
  if (v1.policyVersion !== 1 || v1.isPaused) {
    v1 = store.updatePolicy({
      agentId,
      isPaused: false,
      maxAmountCcd: 10,
      verifiedCounterpartyOnly: true,
      requiredZkpAttribute: "jurisdiction:EU_EEA",
    }).policy;
  }

  console.log(`=== HumanLink: Seeding 6 Real Testnet Receipts ===`);
  console.log(`Active Policy v${v1.policyVersion} (${v1.policyHash})`);

  const seededLinks: Array<{ id: string; outcome: string; version: number; url: string }> = [];

  const v1Actions: Array<{
    desc: string;
    counterparty: string;
    amount: number;
    zkpVerified: boolean;
    outcome: "ALLOWED" | "BLOCKED";
  }> = [
    {
      desc: "Pay EU market data feed",
      counterparty: "ccd-agent-vendor-01",
      amount: 0.01,
      zkpVerified: true,
      outcome: "ALLOWED",
    },
    {
      desc: "Attempted payment to unverified vendor",
      counterparty: "unverified-vendor-99",
      amount: 5.0,
      zkpVerified: false,
      outcome: "BLOCKED",
    },
    {
      desc: "Pay verified compliance oracle",
      counterparty: "ccd-agent-vendor-01",
      amount: 0.02,
      zkpVerified: true,
      outcome: "ALLOWED",
    },
  ];

  for (const item of v1Actions) {
    const timestamp = new Date().toISOString();
    const actionHash = computeActionHash({
      agentId,
      payeeId: item.counterparty,
      amountCcd: item.amount,
      actionDescription: item.desc,
      timestamp,
    });

    const written = await writeOnChainReceipt({
      agentId,
      actionHash,
      policyVersion: v1.policyVersion,
      policyHash: v1.policyHash,
      counterpartyBadgeId: item.counterparty,
      zkpVerified: item.zkpVerified,
      amountCcd: item.amount,
      sponsoredTx: true,
      outcome: item.outcome,
      timestamp,
      payeeAddress: item.outcome === "ALLOWED" ? payeeAddress : undefined,
    });

    store.appendReceipt(written.receipt);
    seededLinks.push({
      id: written.receipt.receiptId,
      outcome: item.outcome,
      version: v1.policyVersion,
      url: written.explorerUrl,
    });
    console.log(`[v${v1.policyVersion} ${item.outcome}] ${written.explorerUrl}`);
  }

  // Update policy to next version (lower maxAmountCcd to 1.5 CCD)
  const v2 = store.updatePolicy({
    agentId,
    maxAmountCcd: 1.5,
    isPaused: false,
  }).policy;

  console.log(`\nUpdated Policy -> v${v2.policyVersion} (${v2.policyHash}, maxAmountCcd=1.5)`);

  const v2Actions: Array<{
    desc: string;
    counterparty: string;
    amount: number;
    zkpVerified: boolean;
    outcome: "ALLOWED" | "BLOCKED";
  }> = [
    {
      desc: "Blocked: 3.0 CCD exceeds v2 limit (1.5 CCD)",
      counterparty: "ccd-agent-vendor-01",
      amount: 3.0,
      zkpVerified: true,
      outcome: "BLOCKED",
    },
    {
      desc: "Pay micro-inference API within v2 limit",
      counterparty: "ccd-agent-vendor-01",
      amount: 0.01,
      zkpVerified: true,
      outcome: "ALLOWED",
    },
    {
      desc: "Pay EU regulatory feed within v2 limit",
      counterparty: "ccd-agent-vendor-01",
      amount: 0.03,
      zkpVerified: true,
      outcome: "ALLOWED",
    },
  ];

  for (const item of v2Actions) {
    const timestamp = new Date().toISOString();
    const actionHash = computeActionHash({
      agentId,
      payeeId: item.counterparty,
      amountCcd: item.amount,
      actionDescription: item.desc,
      timestamp,
    });

    const written = await writeOnChainReceipt({
      agentId,
      actionHash,
      policyVersion: v2.policyVersion,
      policyHash: v2.policyHash,
      counterpartyBadgeId: item.counterparty,
      zkpVerified: item.zkpVerified,
      amountCcd: item.amount,
      sponsoredTx: true,
      outcome: item.outcome,
      timestamp,
      payeeAddress: item.outcome === "ALLOWED" ? payeeAddress : undefined,
    });

    store.appendReceipt(written.receipt);
    seededLinks.push({
      id: written.receipt.receiptId,
      outcome: item.outcome,
      version: v2.policyVersion,
      url: written.explorerUrl,
    });
    console.log(`[v${v2.policyVersion} ${item.outcome}] ${written.explorerUrl}`);
  }

  console.log(`\nSeeded ${seededLinks.length} real Concordium Testnet receipts!`);
}

main().catch((err) => {
  console.error("seed-receipts failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
