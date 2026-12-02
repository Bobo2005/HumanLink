import "dotenv/config";
import { executeSponsoredX402Payment } from "@humanlink/payments";

async function main(): Promise<void> {
  const payeeAddress = process.env.VERIFIED_VENDOR_ADDRESS?.trim();
  if (!payeeAddress) {
    throw new Error("Missing VERIFIED_VENDOR_ADDRESS in .env");
  }

  console.log("=== HumanLink: Sponsored x402 Payment Test (Concordium Testnet) ===");
  console.log(`Payee  : ${payeeAddress}`);
  console.log(`Amount : 0.01 CCD`);
  console.log("Submitting sponsored transaction via Sponsor/Relayer wallet...");

  const result = await executeSponsoredX402Payment({
    payeeAddress,
    amountCcd: 0.01,
    memoJson: {
      protocol: "x402",
      app: "HumanLink",
      sponsoredTx: true,
      gasPaidByUser: 0,
      note: "Phase 6 sponsored payment verification",
    },
  });

  console.log("\n=== Finalized on Concordium Testnet ===");
  console.log(JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error("test-sponsored-payment failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
