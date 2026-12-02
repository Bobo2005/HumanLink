# Project Memory - HumanLink

**Last Updated:** 2026-11-25  
**Hackathon:** Concordium Trusted Agents Hackathon  
**Deadline:** Wednesday, 9 December 2026, 23:59 UTC  
**Target:** Top 3 / Top 1 (1M CCD + Grants eligibility)

---

## 1. Canonical Project Decisions
| Decision | Value / Choice | Status |
|---|---|---|
| **Project Name** | **HumanLink** (renamed from GuardianGate on 2026-11-25) | Locked |
| **Network** | **Concordium Testnet** (Mainnet explicitly out of scope) | Locked |
| **Core Standard** | **CIS-8004** (Agent Registry) + **x402** (HTTP payments) + **MCP** (tool interface) | Locked |
| **ZKP Approach** | **1 built-in Concordium attribute proof** (no custom ZK circuits) | Locked |
| **Policy Model** | Simple 4-field policy + `policyVersion` (`v1`, `v2`...) + `policyHash` (SHA-256) | Locked |
| **Emergency Control** | **One-Click Emergency Kill Switch** (`isPaused` boolean) | Locked |
| **Audit / Compliance** | Compact on-chain receipts + **Testnet CCDExplorer** links + **Download Audit Bundle (JSON)** (EU AI Act Art. 12) | Locked |
| **Gas / UX** | **Sponsored Transactions** (`$0` gas for end users, surfaced explicitly in UI) | Locked |
| **Demo Agent** | Real LLM agent calling the MCP guard tool and adapting to structured block errors | Locked |
| **Writing Style** | Never use em dashes in any writeups, docs, or submission copy | Locked |
| **Official Challenge** | Make your Agents Accountable with Concordium (1st/2nd/3rd: 1M CCD each + 75M CCD Grants eligibility) | Locked |
| **Official Resources** | Agent Registry: `https://agent-registry.concordium.com/`, Examples: `https://github.com/Concordium/concordium-dapp-examples`, Faucet: `https://docs.concordium.com/en/mainnet/tutorials/plt/request-ccd.html`, Explorer: `https://ccdexplorer.io/` | Locked |

---

## 2. Competitive Landscape Context (From Web Scan 2026-11-25)
- **Counterparty Guard** already exists in the Concordium ecosystem: it checks CIS-8004 active status, Agent Card hash, Verified badge, and basic wallet/budgets before `x402` signing.
- **EVM / Cloud tools** (Coinbase Agentic Wallets, AWS Bedrock AgentCore Payments, Sapiom, Zapx Labs) already do static spending caps and allowlists.
- **Name Note:** `humanlink.ai` exists in the broader AI space; fine for hackathon, evaluate branding before mainnet.
- **How HumanLink Wins:**
  1. **Live Policy Editor + Kill Switch** (real-time human control, immediate effect on next call).
  2. **Built-In Concordium ZKP Attribute Rule** (privacy-preserving compliance *only* Concordium does natively).
  3. **Versioned On-Chain Receipts + Public Explorer + Audit Bundle** (EU AI Act Article 12 ready).
  4. **Sponsored Transactions ($0 Gas)** showcased end-to-end.

---

## 3. Canonical Data Schemas (Frozen for MVP)

### Policy Object
```json
{
  "agentId": "ccd-agent-001",
  "policyVersion": 1,
  "policyHash": "sha256:...",
  "isPaused": false,
  "maxAmountCcd": 10.0,
  "verifiedCounterpartyOnly": true,
  "requiredZkpAttribute": "jurisdiction:EU_EEA",
  "updatedAt": "2026-11-25T09:00:00Z"
}
```

### Compact On-Chain Receipt
```json
{
  "receiptId": "rcpt_001",
  "agentId": "ccd-agent-001",
  "actionHash": "sha256:...",
  "policyVersion": 1,
  "policyHash": "sha256:...",
  "counterpartyBadgeId": "ccd-agent-vendor-01",
  "zkpVerified": true,
  "amountCcd": 2.5,
  "sponsoredTx": true,
  "outcome": "ALLOWED",
  "txHash": "0x...",
  "explorerUrl": "https://ccdexplorer.io/testnet/transaction/0x...",
  "timestamp": "2026-11-25T09:05:00Z"
}
```

---

## 4. Explicitly Out of Scope (Do Not Build)
- Custom ZK circuits
- Complex multi-agent swarms
- Multiple agent frameworks
- Production mainnet deployment
- Full enterprise RBAC / multi-tenant billing

---

## 5. Open Decisions (Resolve in Phase 1: 25-27 Nov)
- [x] Exact Concordium Testnet receipt storage mechanism: **Transaction Memo (`TransferWithMemo`)** (proven live on Testnet; minimal and renders on CCDExplorer).
- [x] Exact ZKP attribute to enforce in demo: `jurisdiction:EU_EEA` (also supports `age:>=18`).
- [ ] Hosting target for Dashboard + Public Explorer + Hosted MCP Server (e.g., Vercel / Railway / Render).

---

## 6. Verified Concordium Testnet Transactions & Contracts
- **CIS-8004 Agent Registry:** `<12802,0>` (`https://ccdexplorer.io/testnet/contract/12802/0`)
- **First Sponsored x402 Payment (Phase 6):**
  - `txHash`: `a11ae5029e4a63b3c8afc8f31439c533060c7b658778fb62b5a0a3d98ca8f4cb`
  - `blockHash`: `3194fa1f79a4cb70fa6f2c48e9a64d3b24f13993dcee66a37fda28cb433cb556`
  - `explorerUrl`: `https://ccdexplorer.io/testnet/transaction/a11ae5029e4a63b3c8afc8f31439c533060c7b658778fb62b5a0a3d98ca8f4cb`
  - `sponsoredTx`: `true` (`gasPaidByUser: 0`, `amountCcd: 0.01`)
- **First Compact On-Chain Receipt (Phase 7):**
  - `txHash`: `99b9ccef5ee097a49506fec2549e7e9a94c051ca085920abc08f6d7ba2febb4d`
  - `blockHash`: `7b084da742e301b28886ed6d99be7cc2548ec802df304f981e427d88d81087b3`
  - `explorerUrl`: `https://ccdexplorer.io/testnet/transaction/99b9ccef5ee097a49506fec2549e7e9a94c051ca085920abc08f6d7ba2febb4d`
  - `memoBytes`: `185` (`<= 256` byte limit; `pv: 1`, `zkp: 1`, `sp: 1`, `out: "ALLOWED"`)
- **Pre-Seeded Testnet Receipts (Phase 15 - v1 & v2 Policies):**
  - `v1 ALLOWED`: `406f0dd546dca2083cdf8dbd4b2a109ef12b88b11a85d21844ef7f78b93d0f10`
  - `v1 BLOCKED`: `135a3a7f84553bae8078425392584b3bdb56e22e65aa9131b18cc7828c154fa3`
  - `v1 ALLOWED`: `c4abaa64a36e668e0cfa42d17e8813281c813530750fb4f5dfe2b49099bfb18e`
  - `v2 BLOCKED`: `b2e1f36be0a7aabdf2a4a58f71679f336085a354a949d7c7dee5b712f6c5cb2b`
  - `v2 ALLOWED`: `633b8417c492da169e92d04c55e6137aa8a53aa451faeff3b7ea52f2d7fc978a`
  - `v2 ALLOWED`: `30a767511b763f2c4cc3fc143a025db03c360f1cf9dffc5446c8e9fa39f298ad`
- **Final Regression Testnet Settlement (Phase 19):**
  - `v17 ALLOWED`: `dcf7477a668644186e398f90c192f55a3d6a026f9c042596005c356f33795621` (`https://ccdexplorer.io/testnet/transaction/dcf7477a668644186e398f90c192f55a3d6a026f9c042596005c356f33795621`, `sponsoredTx: true`, `gasPaidByUser: 0`)
- **Zero-Dummy Live Testnet Verification (`demo:before` & `demo:after`):**
  - `demo:before` (real unguarded Testnet transfer): `d17f20f928245d70d13697ee89ada57a73ff5c7014d3e5250fe7858e8fc5c0f9` (`https://ccdexplorer.io/testnet/transaction/d17f20f928245d70d13697ee89ada57a73ff5c7014d3e5250fe7858e8fc5c0f9`)
  - `demo:after` (real MCP guard + client ZKP proof + `$0` gas receipt): `0b4dd50b8c6c7904a67d63e66c82d1a7b43aa9a474f7e3a53949819cf0b8093e` (`https://ccdexplorer.io/testnet/transaction/0b4dd50b8c6c7904a67d63e66c82d1a7b43aa9a474f7e3a53949819cf0b8093e`)
