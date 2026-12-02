import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AddressInfo } from "node:net";
import { ReceiptSchema } from "@humanlink/shared";
import { PolicyStore, createApiServer } from "@humanlink/api";
import { createMcpServer } from "@humanlink/mcp-server";
import { runAfterMode, runBeforeMode } from "./runner.js";

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("Demo Agent Before vs. After Runner", () => {
  it("demonstrates unguarded Before mode and adaptive After mode via MCP Guard", async () => {
    const before = await runBeforeMode({
      payeeAddress: "3Bt2cjgdcM9CoBxMPNvJS7AULPyfxTJVnND3CTFYnYRyYptnYa",
      executeTransfer: async (req) => ({
        txHash: "a11ae5029e4a63b3c8afc8f31439c533060c7b658778fb62b5a0a3d98ca8f4cb",
        sponsoredTx: true,
        gasPaidByUser: 0,
        sponsorAddress: "3vjTyZsZvCdPrhJHNRzpJdjsLRjoGZHL8DmDMkBYj7LPe27m4M",
        payeeAddress: req.payeeAddress,
        amountCcd: req.amountCcd,
        blockHash: "3194fa1f79a4cb70fa6f2c48e9a64d3b24f13993dcee66a37fda28cb433cb556",
        explorerUrl:
          "https://ccdexplorer.io/testnet/transaction/a11ae5029e4a63b3c8afc8f31439c533060c7b658778fb62b5a0a3d98ca8f4cb",
      }),
    });
    assert.equal(before.unguarded, true);
    assert.equal(before.verifiedChecked, false);
    assert.match(before.txHash, /^[a-f0-9]{64}$/);

    const dir = mkdtempSync(join(tmpdir(), "humanlink-demo-agent-"));
    tempDirs.push(dir);
    const store = new PolicyStore({
      statePath: join(dir, "policy-state.json"),
      agentCardPath: join(dir, "agent-card.json"),
    });

    const server = createMcpServer({
      getStore: () => store,
      resolveBadge: (id: string) =>
        id === "ccd-agent-vendor-01"
          ? {
              active: true,
              verifiedByConcordium: true,
              verificationSource: "cis8004-onchain" as const,
              record: {
                agentId: "ccd-agent-vendor-01",
                name: "Verified Vendor",
                role: "counterparty",
                walletAddress: "3Bt2cjgdcM9CoBxMPNvJS7AULPyfxTJVnND3CTFYnYRyYptnYa",
                ownerAddress: "3Nfv3stEqBvpTPwRuQTWE4B8NnkjbcAot9fNmgmfjRGdhdhnoz",
                badgeId: "vbc-testnet-ccd-agent-vendor-01",
                did: "did:ccd:testnet:3Bt2...",
                verifiedByConcordium: true,
                contractAddress: "<12802,0>",
                explorerContractUrl: "https://ccdexplorer.io/testnet/contract/12802/0",
                registeredAt: "2026-11-25T09:00:00Z",
              },
            }
          : {
              active: false,
              verifiedByConcordium: false,
              verificationSource: "cis8004-onchain" as const,
            },
      writeReceipt: async (input) => {
        const txHash = "99b9ccef5ee097a49506fec2549e7e9a94c051ca085920abc08f6d7ba2febb4d";
        const explorerUrl = `https://ccdexplorer.io/testnet/transaction/${txHash}`;
        return {
          receipt: ReceiptSchema.parse({
            receiptId: "rcpt_demo_001",
            agentId: input.agentId,
            actionHash: input.actionHash,
            policyVersion: input.policyVersion,
            policyHash: input.policyHash,
            counterpartyBadgeId: input.counterpartyBadgeId,
            zkpVerified: input.zkpVerified,
            amountCcd: input.amountCcd,
            sponsoredTx: input.sponsoredTx,
            outcome: input.outcome,
            txHash,
            explorerUrl,
            timestamp: input.timestamp ?? new Date().toISOString(),
          }),
          txHash,
          explorerUrl,
          onChainBytes: 185,
        };
      },
    });

    const allowedTxHash = "99b9ccef5ee097a49506fec2549e7e9a94c051ca085920abc08f6d7ba2febb4d";
    const apiServer = createApiServer(store, {
      verifyPaymentTx: async (txHash) => ({
        verified: txHash === allowedTxHash,
        txHash,
        explorerUrl: `https://ccdexplorer.io/testnet/transaction/${txHash}`,
      }),
    });

    await new Promise<void>((resolve) => apiServer.listen(0, resolve));
    const apiPort = (apiServer.address() as AddressInfo).port;
    const apiBaseUrl = `http://127.0.0.1:${apiPort}`;

    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as AddressInfo).port;

    try {
      const after = await runAfterMode({
        mcpUrl: `http://127.0.0.1:${port}/mcp`,
        apiKey: "",
        unverifiedResourceUrl: `${apiBaseUrl}/vendor/unverified-feed`,
        verifiedResourceUrl: `${apiBaseUrl}/vendor/market-data`,
      });
      assert.equal(after.mode, "after");
      assert.equal(after.adaptedAfterBlock, true);
      assert.equal(after.steps[0]?.toolName, "pay_with_guard");
      assert.equal(after.steps[0]?.toolResult?.blocked, true);
      assert.equal(after.steps[0]?.toolResult?.code, "ERR_UNVERIFIED_COUNTERPARTY");
      assert.equal(after.steps[1]?.toolName, "request_zkp_attestation");
      assert.equal(after.steps[1]?.toolResult?.issued, true);
      assert.equal(after.steps[2]?.toolName, "pay_with_guard");
      assert.equal(after.steps[2]?.toolResult?.allowed, true);
      assert.equal(after.steps[2]?.toolResult?.sponsoredTx, true);
      assert.equal(after.steps[2]?.toolResult?.gasPaidByUser, 0);
      const x402 = after.steps[2]?.toolResult?.x402 as
        | { challengeStatus: number; unlockedStatus: number }
        | undefined;
      assert.equal(x402?.challengeStatus, 402);
      assert.equal(x402?.unlockedStatus, 200);
      // 1 BLOCKED receipt + 1 ALLOWED receipt recorded in store
      assert.equal(store.getReceipts("ccd-agent-001").length, 2);
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
      await new Promise<void>((resolve, reject) =>
        apiServer.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });
});
