# Developer & Agent Handoff - HumanLink

**Last Updated:** 2026-11-27  
**Current Phase:** Phase 19 Complete -> Ready for Phase 20 (Final GitHub & Hackathon Submission Prep)

---

## 1. Current Workspace State
```text
HumanLink/
├── package.json            # npm workspaces root (typecheck, build)
├── tsconfig.base.json      # Shared TypeScript strict config
├── tsconfig.scripts.json   # TypeScript config for scripts/
├── .gitignore              # Ignores node_modules, dist, .env, keys
├── .env.example            # Environment variable template
├── plan.md                 # Master project plan (HumanLink + Testnet + 6 upgrades)
├── README.md               # Project overview, architecture, Testnet setup, MCP guide, live links
├── PATH_TO_PRODUCTION.md   # Mainnet migration, Concordium Grants milestones, EU AI Act Article 12
├── demovideoscript.md      # 3-minute demo script synced with Kill Switch, ZKP, Audit Bundle
├── packages/
│   ├── shared/             # @humanlink/shared (Zod schemas, types, canonical SHA-256 helpers, 5/5 tests)
│   ├── concordium/         # @humanlink/concordium (Testnet gRPC client, CIS-8004 <12802,0>, built-in ZKP verifier, 4/4 tests)
│   └── payments/           # @humanlink/payments (Sponsored x402 facilitator + HD wallet signer)
├── apps/
│   ├── api/                # @humanlink/api (Policy Engine, versioning, Kill Switch REST API, 1/1 test)
│   ├── demo-agent/         # @humanlink/demo-agent (Before vs. After LLM MCP agent runner, 1/1 test)
│   ├── mcp-server/         # @humanlink/mcp-server (4-step fail-closed MCP Guard Server, 2/2 tests)
│   └── web/                # @humanlink/web (/dashboard + /explorer + Audit Bundle JSON export, 1/1 test)
├── scripts/                # setup-testnet.ts, register-agent.ts, test-sponsored-payment.ts, test-receipt.ts, seed-receipts.ts
├── agent-card.json         # Generated Agent Card with policyVersion & policyHash
└── docs/
    ├── SKILL.md            # Hackathon builder skill & hard constraints
    ├── memory.md           # Canonical decisions & frozen schemas
    ├── prd.md              # Product Requirements Document
    ├── architecture.md     # System architecture & API/MCP contracts
    ├── project-plan.md     # 14-day schedule, ownership & risk register
    ├── TODO.md             # Master engineering checklist
    ├── handoff.md          # This file
    └── 20-phase-prompts.md # 20 sequential execution prompts
```

---

## 2. How to Pick Up Work Immediately
1. **Read First:** `docs/SKILL.md` and `docs/memory.md` (takes 2 minutes; prevents scope creep and breaking invariants).
2. **Check Current Phase:** Open `docs/TODO.md` and pick the first unchecked item in **Phase 1**.
3. **Or Use Sequential Prompts:** Open `docs/20-phase-prompts.md` and execute **Phase 1 → Phase 20** in order.

---

## 3. Environment Variables Template (`.env.example` created in Phase 1)
```env
# Concordium Testnet
CONCORDIUM_NETWORK=testnet
CONCORDIUM_RPC_URL=
OWNER_WALLET_ADDRESS=
AGENT_WALLET_ADDRESS=
SPONSOR_WALLET_PRIVATE_KEY=
CIS8004_REGISTRY_CONTRACT=

# HumanLink Services
POLICY_STORE_URL=
MCP_SERVER_PORT=3001
PUBLIC_BASE_URL=http://localhost:3000

# Demo LLM Agent
LLM_API_KEY=
```
*(Never commit `.env` or private keys to GitHub.)*

---

## 4. Non-Negotiable Rules for Any Contributor / Agent
- **Testnet Only:** Everything runs on Concordium Testnet.
- **Fail-Closed:** Never allow an `x402` payment if any check (Kill Switch, CIS-8004 badge, ZKP attribute, or spending limit) fails or errors out.
- **Real On-Chain Receipts:** Every receipt must have a real Concordium Testnet `txHash` and working CCDExplorer link.
- **Sync Docs:** When completing a phase, update `docs/TODO.md` and `docs/memory.md` (especially open decisions).
- **Official Concordium Links:**
  - Agent Registry App: `https://agent-registry.concordium.com/`
  - Examples Repo: `https://github.com/Concordium/concordium-dapp-examples`
  - Testnet Faucet: `https://docs.concordium.com/en/mainnet/tutorials/plt/request-ccd.html`
  - Developer Hub: `https://www.concordium.com/build/developer`
  - AI Agent Tech Overview: `https://www.concordium.com/build/ai-agent-technology`
  - CCDExplorer: `https://ccdexplorer.io/`
- **Verified Testnet Artifacts:**
  - CIS-8004 Contract (`<12802,0>`): `https://ccdexplorer.io/testnet/contract/12802/0`
  - Sponsored x402 Tx (`0.01 CCD`, `$0` user gas): `a11ae5029e4a63b3c8afc8f31439c533060c7b658778fb62b5a0a3d98ca8f4cb` (`https://ccdexplorer.io/testnet/transaction/a11ae5029e4a63b3c8afc8f31439c533060c7b658778fb62b5a0a3d98ca8f4cb`)
  - Compact On-Chain Receipt Tx (`185 bytes`, `pv: 1`, `ALLOWED`): `99b9ccef5ee097a49506fec2549e7e9a94c051ca085920abc08f6d7ba2febb4d` (`https://ccdexplorer.io/testnet/transaction/99b9ccef5ee097a49506fec2549e7e9a94c051ca085920abc08f6d7ba2febb4d`)
  - Seeded Receipts (Phase 15, 6 txs across `v1` & `v2`): `406f0dd5...`, `135a3a7f...`, `c4abaa64...`, `b2e1f36b...`, `633b8417...`, `30a76751...` (all persisted in `PolicyStore`)
  - Final Regression Settlement (Phase 19, `ALLOWED`, `$0` user gas): `dcf7477a668644186e398f90c192f55a3d6a026f9c042596005c356f33795621` (`https://ccdexplorer.io/testnet/transaction/dcf7477a668644186e398f90c192f55a3d6a026f9c042596005c356f33795621`)
