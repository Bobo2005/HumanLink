# 20-Phase Execution Prompts - Building HumanLink

Use these **20 sequential prompts** one by one with your coding agent (or team). Each prompt is self-contained, enforces the rules in `docs/SKILL.md` and `docs/memory.md`, and includes a **Verification Gate** so you never move forward with broken foundations.

---

### Phase 1: Repository & Workspace Initialization
> **Prompt:**  
> "Read `docs/SKILL.md`, `docs/memory.md`, and `docs/architecture.md`. Initialize the `HumanLink` monorepo/project structure (with folders for `packages/shared`, `apps/mcp-server`, `apps/web`, and `scripts/`), `package.json` workspaces, TypeScript config, `.gitignore`, and `.env.example` matching `docs/handoff.md`. Do not write feature code yet. Verify `npm install` / typecheck passes cleanly."

### Phase 2: Shared Types & Canonical Schemas
> **Prompt:**  
> "Using `docs/memory.md` and `docs/prd.md`, implement `packages/shared` containing TypeScript interfaces, Zod validators, and canonical SHA-256 hashing helpers for: `Policy` (`agentId`, `policyVersion`, `policyHash`, `isPaused`, `maxAmountCcd`, `verifiedCounterpartyOnly`, `requiredZkpAttribute`, `updatedAt`), `Receipt`, `AgentCard`, `AuditBundle`, and `GuardBlockError`. Write unit tests proving `policyHash` changes deterministically whenever any policy field changes."

### Phase 3: Concordium Testnet Wallets & Faucet Verification
> **Prompt:**  
> "Create a setup script in `scripts/setup-testnet.ts` using the Concordium Node/JS SDK configured for **Concordium Testnet** (`CONCORDIUM_NETWORK=testnet`). Generate or load wallets for Owner, Agent, Sponsor/Relayer, Verified Vendor, and Unverified Vendor, and verify their Testnet balances. Print clear instructions for funding any empty wallet via the Testnet faucet. Never commit private keys."

### Phase 4: CIS-8004 Agent Registration & Agent Card
> **Prompt:**  
> "Implement `scripts/register-agent.ts` and a Concordium identity/registry adapter to register our primary HumanLink Agent and a Verified Counterparty Agent in the **CIS-8004 Agent Registry** on Concordium Testnet, obtain their *Verified by Concordium* badges, and generate `agent-card.json` containing `agentId`, `badgeId`, `mcpEndpoint`, `policyVersion`, and `policyHash`. Verify both badges resolve as active from Testnet."

### Phase 5: Built-In Concordium ZKP Attribute Proof Spike
> **Prompt:**  
> "Implement a focused ZKP verification module in `packages/concordium` that verifies **1 built-in Concordium ZKP attribute proof** (e.g., `jurisdiction:EU_EEA` or `age >= 18`) without custom ZK circuits and without exposing raw PII. Write an integration test verifying one compliant agent passes and one non-compliant/missing-proof agent fails closed."

### Phase 6: Sponsored x402 Payment Flow on Testnet
> **Prompt:**  
> "Implement the **x402 Sponsored Transaction Facilitator** in `packages/payments`. Given a payment request (`payeeAddress`, `amountCcd`), have the Sponsor wallet cover the Concordium Testnet gas fee so the user/agent pays `$0` gas, settle the payment on Testnet, and return `{ txHash, sponsoredTx: true, gasPaidByUser: 0, explorerUrl }`. Verify 1 real Testnet transaction settles and resolves on Testnet CCDExplorer."

### Phase 7: Compact On-Chain Receipt Writer
> **Prompt:**  
> "Implement the on-chain receipt writer on Concordium Testnet (using the cleanest verifiable mechanism: transaction memo or minimal contract event). Each receipt must record `actionHash`, `policyVersion`, `policyHash`, `counterpartyBadgeId`, `zkpVerified`, `amountCcd`, `sponsoredTx`, `outcome`, and `timestamp`, and return a live Testnet CCDExplorer URL. Verify a written receipt is readable back from Testnet."

### Phase 8: Policy Engine, Versioning & Emergency Kill Switch
> **Prompt:**  
> "Build the Policy Engine service (`apps/api` or shared backend) managing `Policy` state, append-only `policyVersion` history (`v1`, `v2`...), automatic SHA-256 `policyHash` updates, and the `isPaused` Emergency Kill Switch. Expose `GET /api/agent/:id`, `POST /api/policy`, and `POST /api/kill-switch`. Verify changing `maxAmountCcd` or toggling `isPaused` immediately updates `policyVersion` and `policyHash`."

### Phase 9: HumanLink MCP Guard Server (4-Step Fail-Closed Gate)
> **Prompt:**  
> "Build `apps/mcp-server` exposing `pay_with_guard(payeeId, amountCcd, actionDescription)` and `get_agent_status()`. Enforce the 4-step fail-closed gate in exact order: (1) Kill Switch `isPaused`, (2) CIS-8004 Verified Badge, (3) Built-in ZKP Attribute, (4) `amountCcd <= maxAmountCcd`. On failure, block payment and return structured `GuardBlockError` JSON. On pass, execute the sponsored `x402` payment and write the on-chain receipt."

### Phase 10: Real LLM Agent Integration (Before vs. After Runner)
> **Prompt:**  
> "Create `apps/demo-agent` using a real LLM client connected to `apps/mcp-server`. Implement two runnable modes: (1) **Before Mode** (unguarded agent pays any vendor, including unverified), and (2) **After Mode** (HumanLink MCP Guard enabled). Verify that in After Mode, when the agent hits a structured `GuardBlockError`, the LLM reads the reason, explains it, and adapts (e.g., switches to the verified compliant vendor)."

### Phase 11: Backend API for Receipts & Audit Bundle (JSON)
> **Prompt:**  
> "Add `GET /api/receipts/:agentId` and `GET /api/audit-bundle/:agentId` to the backend. Ensure `audit-bundle` returns a clean, EU AI Act Article 12-aligned JSON file containing agent verification metadata, full `policyVersion`/`policyHash` history, ZKP verification statuses, and all receipts with Testnet `txHash` and CCDExplorer URLs, with zero raw PII."

### Phase 12: Owner Dashboard (`/dashboard`) - Status & Kill Switch
> **Prompt:**  
> "Build the Next.js/React frontend shell (`apps/web`) and the `/dashboard` page. Display the agent's *Verified by Concordium* badge, active status, current `policyVersion` & `policyHash`, and a prominent **One-Click Emergency Kill Switch** (Pause / Resume Agent) with clear visual feedback (Green = Active, Red = Frozen)."

### Phase 13: Owner Dashboard - Live Policy Editor & Receipt Feed
> **Prompt:**  
> "Add the **Live Policy Editor** form (`maxAmountCcd`, `verifiedCounterpartyOnly`, `requiredZkpAttribute`) and the live **Receipt Feed** to `/dashboard`. Show `Gas fee: $0 (Sponsored by HumanLink)`, `policyVersion` badge (`v1`, `v2`), outcome (`ALLOWED` / `BLOCKED`), and clickable Testnet CCDExplorer links on every row. Verify saving a rule immediately affects the next MCP agent call."

### Phase 14: Public Receipt Explorer (`/explorer`) & Audit Export
> **Prompt:**  
> "Build the public `/explorer` page where anyone can paste an Agent ID or badge to view verification status, badge validity, active `policyVersion`/`policyHash`, trust indicators, and receipt history with clickable Testnet CCDExplorer links. Add the **Download Audit Bundle (JSON)** button and verify it downloads a valid JSON file."

### Phase 15: Pre-Seed Realistic Testnet Receipts
> **Prompt:**  
> "Run a script against Concordium Testnet to generate 5–8 real, verifiable receipts across `v1` and `v2` policies (including `ALLOWED` sponsored payments and `BLOCKED` attempts). Verify all 5–8 appear in `/explorer` and every single CCDExplorer link opens a real Testnet transaction."

### Phase 16: UI/UX Polish & Sponsored Tx Visual Callouts
> **Prompt:**  
> "Polish `/dashboard` and `/explorer` for video recording readability: large, high-contrast status badges (*Verified by Concordium*, *Active* vs. *PAUSED BY KILL SWITCH*), clear `policyVersion` tags, and explicit `$0 Gas (Sponsored Transaction)` callouts on payment & receipt cards. Verify mobile/desktop responsiveness and zero console errors."

### Phase 17: Sync Demo Script & End-to-End Rehearsal
> **Prompt:**  
> "Update `demovideoscript.md` so it matches the live build: (1) Before (unguarded agent), (2) Turn on HumanLink + Verified Badge, (3) Real LLM agent blocked by unverified/ZKP check and adapting, (4) Live Policy Edit + Emergency Kill Switch blocking immediately under new `policyVersion`, (5) Public Explorer + Testnet CCDExplorer click + Download Audit Bundle (JSON), (6) `$0` Gas Sponsored Tx highlight, (7) Path to Production. Run 3 full dry-run rehearsals."

### Phase 18: Documentation (`README.md` & `PATH_TO_PRODUCTION.md`)
> **Prompt:**  
> "Write a comprehensive `README.md` (problem, architecture diagram, Concordium Testnet setup, MCP integration guide, live links) and `PATH_TO_PRODUCTION.md` (mainnet migration steps, Concordium Grants milestones, enterprise policy templates, EU AI Act Article 12 roadmap). Ensure no secrets or local-only paths are leaked."

### Phase 19: Final Regression Test & Security Audit
> **Prompt:**  
> "Run a full end-to-end regression test on Concordium Testnet: verify Kill Switch, ZKP rule, `maxAmountCcd`, `policyVersion` increments, sponsored `$0` gas settlement, Testnet CCDExplorer links, and JSON Audit Bundle export. Check `git status` and grep the repo to guarantee zero private keys or `.env` files are tracked."

### Phase 20: Final Video Recording & Hackathon Submission
> **Prompt:**  
> "Verify the public GitHub repository is clean and up to date, record and edit the final 3-minute demo video following `demovideoscript.md`, double-check all Testnet CCDExplorer links and submission form fields, and submit before **Wednesday, 9 December 2026, 23:59 UTC**."
