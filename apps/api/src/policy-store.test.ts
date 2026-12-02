import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AddressInfo } from "node:net";
import { executeX402Handshake } from "@humanlink/payments";
import { AuditBundleSchema, ReceiptSchema, computeActionHash } from "@humanlink/shared";
import { PolicyStore } from "./policy-store.js";
import { createApiServer } from "./server.js";

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("Policy Engine API, Versioning & Kill Switch", () => {
  it("increments policyVersion and updates policyHash on maxAmountCcd edit and kill-switch toggle", async () => {
    const dir = mkdtempSync(join(tmpdir(), "humanlink-policy-"));
    tempDirs.push(dir);

    const store = new PolicyStore({
      statePath: join(dir, "policy-state.json"),
      agentCardPath: join(dir, "agent-card.json"),
    });
    store.getActivePolicy("ccd-agent-001");
    // Create initial policy for test agent
    store.getActivePolicy("ccd-agent-001");

    const server = createApiServer(store);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      // Unknown agent must return 404 (no dummy auto-creation on read)
      assert.equal((await fetch(`${baseUrl}/api/agent/nonexistent-agent`)).status, 404);

      // 1. Initial GET /api/agent/ccd-agent-001 -> v1
      const initialRes = await fetch(`${baseUrl}/api/agent/ccd-agent-001`);
      assert.equal(initialRes.status, 200);
      // Also accept proxy-stripped /agent/:id and duplicate-slash/prefix forms
      assert.equal((await fetch(`${baseUrl}/agent/ccd-agent-001`)).status, 200);
      assert.equal((await fetch(`${baseUrl}//api/agent/ccd-agent-001`)).status, 200);
      assert.equal((await fetch(`${baseUrl}/api/api/agent/ccd-agent-001`)).status, 200);
      assert.equal((await fetch(`${baseUrl}/receipts/ccd-agent-001`)).status, 200);
      const initialData = (await initialRes.json()) as {
        activePolicy: { policyVersion: number; policyHash: string; maxAmountCcd: number; isPaused: boolean };
        policyHistory: unknown[];
      };
      assert.equal(initialData.activePolicy.policyVersion, 1);
      assert.equal(initialData.activePolicy.maxAmountCcd, 10);
      assert.equal(initialData.activePolicy.isPaused, false);
      const v1Hash = initialData.activePolicy.policyHash;

      // 2. POST /api/policy -> lower maxAmountCcd to 2.5 -> v2 + new policyHash
      const editRes = await fetch(`${baseUrl}/api/policy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId: "ccd-agent-001", maxAmountCcd: 2.5 }),
      });
      assert.equal(editRes.status, 200);
      const editData = (await editRes.json()) as {
        policy: { policyVersion: number; policyHash: string; maxAmountCcd: number };
        policyHistory: unknown[];
      };
      assert.equal(editData.policy.policyVersion, 2);
      assert.equal(editData.policy.maxAmountCcd, 2.5);
      assert.notEqual(editData.policy.policyHash, v1Hash);
      const v2Hash = editData.policy.policyHash;

      // 3. POST /api/kill-switch -> freeze agent -> v3 + new policyHash
      const killRes = await fetch(`${baseUrl}/api/kill-switch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId: "ccd-agent-001", isPaused: true }),
      });
      assert.equal(killRes.status, 200);
      const killData = (await killRes.json()) as {
        policy: { policyVersion: number; policyHash: string; isPaused: boolean };
        policyHistory: unknown[];
      };
      assert.equal(killData.policy.policyVersion, 3);
      assert.equal(killData.policy.isPaused, true);
      assert.notEqual(killData.policy.policyHash, v2Hash);
      assert.equal(killData.policyHistory.length, 3);

      // 4. Append a receipt and verify GET /api/receipts/:agentId & GET /api/audit-bundle/:agentId
      const ts = "2026-11-26T10:00:00Z";
      const receipt = ReceiptSchema.parse({
        receiptId: "rcpt_api_test_01",
        agentId: "ccd-agent-001",
        actionHash: computeActionHash({
          agentId: "ccd-agent-001",
          payeeId: "ccd-agent-vendor-01",
          amountCcd: 0.01,
          actionDescription: "API audit test",
          timestamp: ts,
        }),
        policyVersion: 2,
        policyHash: v2Hash,
        counterpartyBadgeId: "ccd-agent-vendor-01",
        zkpVerified: true,
        amountCcd: 0.01,
        sponsoredTx: true,
        outcome: "ALLOWED",
        txHash: "99b9ccef5ee097a49506fec2549e7e9a94c051ca085920abc08f6d7ba2febb4d",
        explorerUrl:
          "https://ccdexplorer.io/testnet/transaction/99b9ccef5ee097a49506fec2549e7e9a94c051ca085920abc08f6d7ba2febb4d",
        timestamp: ts,
      });
      store.appendReceipt(receipt);

      const receiptsRes = await fetch(`${baseUrl}/api/receipts/ccd-agent-001`);
      assert.equal(receiptsRes.status, 200);
      const receiptsData = (await receiptsRes.json()) as { count: number; receipts: unknown[] };
      assert.equal(receiptsData.count, 1);

      const bundleRes = await fetch(`${baseUrl}/api/audit-bundle/ccd-agent-001`);
      assert.equal(bundleRes.status, 200);
      assert.match(
        bundleRes.headers.get("content-disposition") ?? "",
        /humanlink-audit-ccd-agent-001\.json/
      );
      const bundle = AuditBundleSchema.parse(await bundleRes.json());
      assert.equal(bundle.standard, "EU_AI_ACT_ARTICLE_12");
      assert.equal(bundle.policyHistory.length, 3);
      assert.equal(bundle.receipts.length, 1);
      assert.equal(bundle.receipts[0]?.zkpVerified, true);
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });

  it("reloads policy state across independent PolicyStore instances", () => {
    const dir = mkdtempSync(join(tmpdir(), "humanlink-sync-"));
    tempDirs.push(dir);
    const statePath = join(dir, "policy-state.json");
    const agentCardPath = join(dir, "agent-card.json");

    const apiStore = new PolicyStore({ statePath, agentCardPath });
    const mcpStore = new PolicyStore({ statePath, agentCardPath });

    assert.equal(mcpStore.getActivePolicy("ccd-agent-001").policyVersion, 1);
    apiStore.updatePolicy({ agentId: "ccd-agent-001", maxAmountCcd: 1.25 });
    assert.equal(mcpStore.getActivePolicy("ccd-agent-001").policyVersion, 2);
    assert.equal(mcpStore.getActivePolicy("ccd-agent-001").maxAmountCcd, 1.25);
  });

  it("enforces HTTP 402 Payment Required -> Sponsored Settlement -> HTTP 200 x402 handshake", async () => {
    const dir = mkdtempSync(join(tmpdir(), "humanlink-x402-"));
    tempDirs.push(dir);
    const store = new PolicyStore({
      statePath: join(dir, "policy-state.json"),
      agentCardPath: join(dir, "agent-card.json"),
    });
    store.getActivePolicy("ccd-agent-001");

    const validTxHash = "a11ae5029e4a63b3c8afc8f31439c533060c7b658778fb62b5a0a3d98ca8f4cb";
    const server = createApiServer(store, {
      verifyPaymentTx: async (txHash) => ({
        verified: txHash === validTxHash,
        txHash,
        explorerUrl: `https://ccdexplorer.io/testnet/transaction/${txHash}`,
        reason: txHash === validTxHash ? undefined : "Unrecognized txHash",
      }),
      verifyReceiptOnChain: async (txHash) => ({
        finalized: true,
        blockHash: "3194fa1f79a4cb70fa6f2c48e9a64d3b24f13993dcee66a37fda28cb433cb556",
        txHash,
        transactionType: "transferWithMemo",
        explorerUrl: `https://ccdexplorer.io/testnet/transaction/${txHash}`,
        payload: {
          hl: 1,
          ag: "ccd-agent-001",
          ah: "abcdef1234567890abcdef12",
          pv: 1,
          ph: "1234567890abcdef12345678",
          cb: "vbc-testnet-ccd-agent-vendor-01",
          zkp: 1,
          amt: 0.01,
          sp: 1,
          out: "ALLOWED",
          ts: 1764670000,
        },
      }),
    });

    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      // 1. Unauthenticated request receives HTTP 402 Payment Required
      const challengeRes = await fetch(`${baseUrl}/vendor/market-data`);
      assert.equal(challengeRes.status, 402);
      const challenge = (await challengeRes.json()) as {
        protocol: string;
        network: string;
        payeeId: string;
        amountCcd: number;
      };
      assert.equal(challenge.protocol, "x402");
      assert.equal(challenge.network, "concordium-testnet");
      assert.equal(challenge.payeeId, "ccd-agent-vendor-01");
      assert.equal(challenge.amountCcd, 0.01);

      // 2. Invalid payment proof still returns HTTP 402
      const badProofRes = await fetch(`${baseUrl}/vendor/market-data`, {
        headers: { "X-PAYMENT-TX": "0".repeat(64) },
      });
      assert.equal(badProofRes.status, 402);

      // 3. Full x402 handshake: 402 -> sponsored payment -> 200 OK
      const handshake = await executeX402Handshake({
        resourceUrl: `${baseUrl}/vendor/market-data`,
        executePayment: async (req) => ({
          txHash: validTxHash,
          sponsoredTx: true,
          gasPaidByUser: 0,
          sponsorAddress: "3vjTyZsZvCdPrhJHNRzpJdjsLRjoGZHL8DmDMkBYj7LPe27m4M",
          payeeAddress: req.payeeAddress,
          amountCcd: req.amountCcd,
          blockHash: "3194fa1f79a4cb70fa6f2c48e9a64d3b24f13993dcee66a37fda28cb433cb556",
          explorerUrl: `https://ccdexplorer.io/testnet/transaction/${validTxHash}`,
        }),
      });

      assert.equal(handshake.challengeStatus, 402);
      assert.equal(handshake.unlockedStatus, 200);
      const resource = handshake.resource as {
        settledTxHash: string;
        verifiedOnChain: boolean;
        data: { pair: string };
      };
      assert.equal(resource.settledTxHash, validTxHash);
      assert.equal(resource.verifiedOnChain, true);
      assert.equal(resource.data.pair, "CCD/EUR");

      // 4. Verify A2A discovery endpoint /.well-known/agent.json
      const cardRes = await fetch(`${baseUrl}/.well-known/agent.json`);
      assert.equal(cardRes.status, 200);
      const card = (await cardRes.json()) as {
        agentId: string;
        cis8004Contract: string;
        x402Enabled: boolean;
      };
      assert.equal(card.agentId, "ccd-agent-001");
      assert.equal(card.cis8004Contract, "<12802,0>");
      assert.equal(card.x402Enabled, true);

      // 5. Verify on-chain receipt verification endpoint /api/receipts/verify/:txHash
      const verifyRes = await fetch(`${baseUrl}/api/receipts/verify/${validTxHash}`);
      assert.equal(verifyRes.status, 200);
      const verified = (await verifyRes.json()) as {
        verified: boolean;
        onChainPayload: { out: string; pv: number };
      };
      assert.equal(verified.verified, true);
      assert.equal(verified.onChainPayload.out, "ALLOWED");
      assert.equal(verified.onChainPayload.pv, 1);
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });

  it("lists and registers agents via GET/POST /api/agents", async () => {
    const dir = mkdtempSync(join(tmpdir(), "humanlink-agents-"));
    tempDirs.push(dir);
    const store = new PolicyStore({
      statePath: join(dir, "policy-state.json"),
      agentCardPath: join(dir, "agent-card.json"),
    });
    const registryStatePath = join(dir, "cis8004-registry.json");

    const server = createApiServer(store, { registryStatePath });
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const registerRes = await fetch(`${baseUrl}/api/agents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId: "ccd-agent-treasury",
          name: "Treasury Bot",
          maxAmountCcd: 25,
          verifiedCounterpartyOnly: true,
          requiredZkpAttribute: "jurisdiction:EU_EEA",
        }),
      });
      assert.equal(registerRes.status, 201);
      const created = (await registerRes.json()) as {
        agent: { agentId: string; badgeId: string; activePolicy: { maxAmountCcd: number } };
        ownerKey: string;
      };
      assert.equal(created.agent.agentId, "ccd-agent-treasury");
      assert.equal(created.agent.badgeId, "vbc-testnet-ccd-agent-treasury");
      assert.equal(created.agent.activePolicy.maxAmountCcd, 25);
      assert.match(created.ownerKey, /^hl_own_[a-f0-9]{48}$/);

      // Duplicate registration by another user must be rejected (409)
      const dupRes = await fetch(`${baseUrl}/api/agents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId: "ccd-agent-treasury", maxAmountCcd: 999 }),
      });
      assert.equal(dupRes.status, 409);

      // Editing policy or toggling kill switch without owner key must fail (403)
      const unauthPolicyRes = await fetch(`${baseUrl}/api/policy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId: "ccd-agent-treasury", maxAmountCcd: 100 }),
      });
      assert.equal(unauthPolicyRes.status, 403);

      const badKeyKillRes = await fetch(`${baseUrl}/api/kill-switch`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-OWNER-KEY": "hl_own_wrong" },
        body: JSON.stringify({ agentId: "ccd-agent-treasury", isPaused: true }),
      });
      assert.equal(badKeyKillRes.status, 403);

      // Verify owner endpoint rejects wrong key and accepts valid key
      const badVerify = await fetch(`${baseUrl}/api/agents/verify-owner`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId: "ccd-agent-treasury", ownerKey: "hl_own_wrong" }),
      });
      assert.equal(badVerify.status, 403);

      const goodVerify = await fetch(`${baseUrl}/api/agents/verify-owner`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId: "ccd-agent-treasury", ownerKey: created.ownerKey }),
      });
      assert.equal(goodVerify.status, 200);

      // With valid X-OWNER-KEY, policy edit & kill switch succeed (200)
      const authPolicyRes = await fetch(`${baseUrl}/api/policy`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-OWNER-KEY": created.ownerKey },
        body: JSON.stringify({ agentId: "ccd-agent-treasury", maxAmountCcd: 12 }),
      });
      assert.equal(authPolicyRes.status, 200);

      const authKillRes = await fetch(`${baseUrl}/api/kill-switch`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-OWNER-KEY": created.ownerKey },
        body: JSON.stringify({ agentId: "ccd-agent-treasury", isPaused: true }),
      });
      assert.equal(authKillRes.status, 200);

      const listRes = await fetch(`${baseUrl}/agents`);
      assert.equal(listRes.status, 200);
      const listed = (await listRes.json()) as {
        count: number;
        agents: Array<{ agentId: string; name: string }>;
      };
      assert.equal(listed.count, 1);
      assert.ok(listed.agents.some((a) => a.agentId === "ccd-agent-treasury" && a.name === "Treasury Bot"));
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });

  it("enforces Concordium Wallet signature auth and Owner / Compliance Officer RBAC", async () => {
    const dir = mkdtempSync(join(tmpdir(), "humanlink-rbac-"));
    tempDirs.push(dir);
    const store = new PolicyStore({
      statePath: join(dir, "policy-state.json"),
      agentCardPath: join(dir, "agent-card.json"),
    });
    store.getActivePolicy("ccd-agent-001");
    const registryStatePath = join(dir, "cis8004-registry.json");

    const ownerAddr = "3Nfv3stEqBvpTPwRuQTWE4B8NnkjbcAot9fNmgmfjRGdhdhnoz";
    const officerAddr = "3Bt2cjgdcM9CoBxMPNvJS7AULPyfxTJVnND3CTFYnYRyYptnYa";
    const strangerAddr = "3vDYvikztoDg7v2re9uZ36WTG8fNBLU4fpEjTZhRh1oTVMD8sW";

    const server = createApiServer(store, {
      registryStatePath,
      authSessionSecret: "test-session-secret",
      verifyWalletSignature: async ({ signature }) => signature?.["0"]?.["0"] === "valid-sig",
    });

    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    async function signIn(accountAddress: string): Promise<string> {
      const chRes = await fetch(`${baseUrl}/api/auth/challenge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountAddress }),
      });
      assert.equal(chRes.status, 200);
      const ch = (await chRes.json()) as { nonce: string };

      const vRes = await fetch(`${baseUrl}/api/auth/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountAddress,
          nonce: ch.nonce,
          signature: { "0": { "0": "valid-sig" } },
        }),
      });
      assert.equal(vRes.status, 200);
      const v = (await vRes.json()) as { token: string };
      return v.token;
    }

    try {
      const ownerToken = await signIn(ownerAddr);
      const officerToken = await signIn(officerAddr);
      const strangerToken = await signIn(strangerAddr);

      // 1. Owner registers an agent -> bound to ownerAddr
      const regRes = await fetch(`${baseUrl}/api/agents`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({ agentId: "ccd-agent-rbac", name: "RBAC Agent", maxAmountCcd: 10 }),
      });
      assert.equal(regRes.status, 201);

      // 2. Stranger wallet is blocked (403) from policy edits and kill switch
      assert.equal(
        (
          await fetch(`${baseUrl}/api/policy`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${strangerToken}` },
            body: JSON.stringify({ agentId: "ccd-agent-rbac", maxAmountCcd: 500 }),
          })
        ).status,
        403
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/kill-switch`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${strangerToken}` },
            body: JSON.stringify({ agentId: "ccd-agent-rbac", isPaused: true }),
          })
        ).status,
        403
      );

      // 3. Owner adds officerAddr as Compliance Officer
      const addOfficerRes = await fetch(`${baseUrl}/api/agents/ccd-agent-rbac/roles`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({ action: "add", walletAddress: officerAddr }),
      });
      assert.equal(addOfficerRes.status, 200);

      // 4. Compliance Officer CAN edit policy and trigger kill switch
      assert.equal(
        (
          await fetch(`${baseUrl}/api/policy`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${officerToken}` },
            body: JSON.stringify({ agentId: "ccd-agent-rbac", maxAmountCcd: 3 }),
          })
        ).status,
        200
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/kill-switch`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${officerToken}` },
            body: JSON.stringify({ agentId: "ccd-agent-rbac", isPaused: true }),
          })
        ).status,
        200
      );

      // 5. Compliance Officer CANNOT manage roles (403)
      assert.equal(
        (
          await fetch(`${baseUrl}/api/agents/ccd-agent-rbac/roles`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${officerToken}` },
            body: JSON.stringify({ action: "add", walletAddress: strangerAddr }),
          })
        ).status,
        403
      );

      // 6. Owner removes officerAddr -> officer is immediately blocked (403)
      assert.equal(
        (
          await fetch(`${baseUrl}/api/agents/ccd-agent-rbac/roles`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${ownerToken}` },
            body: JSON.stringify({ action: "remove", walletAddress: officerAddr }),
          })
        ).status,
        200
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/policy`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${officerToken}` },
            body: JSON.stringify({ agentId: "ccd-agent-rbac", maxAmountCcd: 99 }),
          })
        ).status,
        403
      );
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });
});
