import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AddressInfo } from "node:net";
import { ReceiptSchema } from "@humanlink/shared";
import { createTestnetAttributeProof } from "@humanlink/concordium";
import { PolicyStore } from "@humanlink/api";
import { payWithGuard } from "./guard.js";
import { createMcpServer } from "./server.js";

const tempDirs: string[] = [];

function createTestStore(): PolicyStore {
  const dir = mkdtempSync(join(tmpdir(), "humanlink-mcp-"));
  tempDirs.push(dir);
  return new PolicyStore({
    statePath: join(dir, "policy-state.json"),
    agentCardPath: join(dir, "agent-card.json"),
  });
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("HumanLink 4-Step Fail-Closed MCP Gate", () => {
  const compliantProof = createTestnetAttributeProof({
    agentId: "ccd-agent-vendor-01",
    attribute: "jurisdiction:EU_EEA",
  });

  const verifiedBadgeStub = (id: string) =>
    id === "ccd-agent-vendor-01"
      ? {
          active: true,
          verifiedByConcordium: true,
          record: {
            agentId: "ccd-agent-vendor-01",
            name: "Verified Vendor",
            role: "counterparty" as const,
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
      : { active: false, verifiedByConcordium: false };

  const writeReceiptStub = async (input: Parameters<typeof import("@humanlink/payments").writeOnChainReceipt>[0]) => {
    const txHash = "a11ae5029e4a63b3c8afc8f31439c533060c7b658778fb62b5a0a3d98ca8f4cb";
    const explorerUrl = `https://ccdexplorer.io/testnet/transaction/${txHash}`;
    const receipt = ReceiptSchema.parse({
      receiptId: "rcpt_test_001",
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
    });
    return { receipt, txHash, explorerUrl, onChainBytes: 185 };
  };

  it("blocks in exact gate order: Kill Switch -> Badge -> ZKP -> Limit", async () => {
    const store = createTestStore();

    // 1. Kill Switch check
    store.toggleKillSwitch("ccd-agent-001", true);
    const pausedRes = await payWithGuard(
      {
        payeeId: "unverified-vendor",
        amountCcd: 999,
        actionDescription: "Should fail at Kill Switch first",
      },
      { getStore: () => store, resolveBadge: verifiedBadgeStub, writeReceipt: writeReceiptStub }
    );
    assert.equal(pausedRes.blocked, true);
    assert.equal(pausedRes.code, "ERR_AGENT_PAUSED");
    assert.equal(pausedRes.receipt?.outcome, "BLOCKED");
    assert.ok(pausedRes.explorerUrl?.includes("ccdexplorer.io/testnet/transaction/"));

    // Resume agent -> Step 2: Unverified counterparty check
    store.toggleKillSwitch("ccd-agent-001", false);
    const unverifiedRes = await payWithGuard(
      {
        payeeId: "unverified-vendor",
        amountCcd: 999,
        actionDescription: "Should fail at CIS-8004 badge check",
      },
      { getStore: () => store, resolveBadge: verifiedBadgeStub, writeReceipt: writeReceiptStub }
    );
    assert.equal(unverifiedRes.blocked, true);
    assert.equal(unverifiedRes.code, "ERR_UNVERIFIED_COUNTERPARTY");
    assert.equal(unverifiedRes.receipt?.outcome, "BLOCKED");
    assert.ok(unverifiedRes.explorerUrl?.includes("ccdexplorer.io/testnet/transaction/"));

    // Step 3: Missing ZKP proof check
    const missingZkpRes = await payWithGuard(
      {
        payeeId: "ccd-agent-vendor-01",
        amountCcd: 999,
        actionDescription: "Should fail at ZKP check",
      },
      { getStore: () => store, resolveBadge: verifiedBadgeStub, writeReceipt: writeReceiptStub }
    );
    assert.equal(missingZkpRes.blocked, true);
    assert.equal(missingZkpRes.code, "ERR_ZKP_ATTRIBUTE_FAILED");
    assert.equal(missingZkpRes.receipt?.outcome, "BLOCKED");
    assert.ok(missingZkpRes.explorerUrl?.includes("ccdexplorer.io/testnet/transaction/"));

    // Step 4: Exceeds maxAmountCcd check
    const overLimitRes = await payWithGuard(
      {
        payeeId: "ccd-agent-vendor-01",
        amountCcd: 50,
        actionDescription: "Should fail at spending limit",
        zkpProof: compliantProof,
      },
      { getStore: () => store, resolveBadge: verifiedBadgeStub, writeReceipt: writeReceiptStub }
    );
    assert.equal(overLimitRes.blocked, true);
    assert.equal(overLimitRes.code, "ERR_LIMIT_EXCEEDED");
    assert.equal(overLimitRes.receipt?.outcome, "BLOCKED");
    assert.ok(overLimitRes.explorerUrl?.includes("ccdexplorer.io/testnet/transaction/"));

    // Step 5: All checks pass -> executes sponsored tx & writes receipt
    const passRes = await payWithGuard(
      {
        payeeId: "ccd-agent-vendor-01",
        amountCcd: 2.5,
        actionDescription: "Pay verified EU vendor",
        zkpProof: compliantProof,
      },
      { getStore: () => store, resolveBadge: verifiedBadgeStub, writeReceipt: writeReceiptStub }
    );
    assert.equal(passRes.blocked, false);
    assert.equal(passRes.allowed, true);
    assert.equal(passRes.sponsoredTx, true);
    assert.equal(passRes.gasPaidByUser, 0);

    // 4 BLOCKED receipts + 1 ALLOWED receipt = 5 persisted receipts
    const receipts = store.getReceipts("ccd-agent-001");
    assert.equal(receipts.length, 5);
    assert.equal(receipts.filter((r) => r.outcome === "BLOCKED").length, 4);
    assert.equal(receipts.filter((r) => r.outcome === "ALLOWED").length, 1);
  });

  it("stays fail-closed if writing an on-chain BLOCKED receipt fails", async () => {
    const store = createTestStore();
    const res = await payWithGuard(
      {
        payeeId: "unverified-vendor",
        amountCcd: 1,
        actionDescription: "Simulated RPC timeout on blocked receipt",
      },
      {
        getStore: () => store,
        resolveBadge: verifiedBadgeStub,
        writeReceipt: async () => {
          throw new Error("Simulated Concordium Testnet gRPC timeout");
        },
      }
    );

    assert.equal(res.blocked, true);
    assert.equal(res.code, "ERR_UNVERIFIED_COUNTERPARTY");
    assert.equal(res.receipt, undefined);
    assert.equal(store.getReceipts("ccd-agent-001").length, 0);
  });

  it("handles MCP JSON-RPC tools/list and tools/call over HTTP", async () => {
    const store = createTestStore();
    const server = createMcpServer({
      getStore: () => store,
      resolveBadge: verifiedBadgeStub,
      writeReceipt: writeReceiptStub,
    });
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as AddressInfo).port;
    const url = `http://127.0.0.1:${port}/mcp`;

    try {
      const listRes = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      });
      assert.equal(listRes.status, 200);
      const listJson = (await listRes.json()) as {
        result: { tools: Array<{ name: string }> };
      };
      assert.deepEqual(
        listJson.result.tools.map((t) => t.name),
        [
          "get_agent_status",
          "list_verified_counterparties",
          "request_zkp_attestation",
          "pay_with_guard",
        ]
      );

      const callRes = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 2,
          method: "tools/call",
          params: {
            name: "pay_with_guard",
            arguments: {
              payeeId: "ccd-agent-vendor-01",
              amountCcd: 1.5,
              actionDescription: "MCP HTTP call",
              zkpProof: compliantProof,
            },
          },
        }),
      });
      assert.equal(callRes.status, 200);
      const callJson = (await callRes.json()) as {
        result: { isError: boolean; structuredContent: { allowed: boolean } };
      };
      assert.equal(callJson.result.isError, false);
      assert.equal(callJson.result.structuredContent.allowed, true);
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });
});
