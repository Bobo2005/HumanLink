# Master TODO Checklist - HumanLink

**Deadline:** Wednesday, 9 December 2026, 23:59 UTC  
**Environment:** Concordium Testnet  

---

## Phase 1: Foundation (25–27 Nov)
- [x] Initialize GitHub repository, `.gitignore`, `.env.example`, and base project structure
- [x] Create Concordium Testnet wallets (Owner, Agent, Sponsor/Relayer, Verified Vendor, Unverified Vendor)
- [x] Fund wallets with Test CCD from Concordium Testnet faucet
- [x] Complete Owner identity verification on Concordium Testnet
- [x] Register Agent in CIS-8004 Agent Registry and obtain *Verified by Concordium* badge
- [x] Register a second Verified Counterparty Agent (compliant ZKP attribute) + keep an Unverified Agent for demo contrast
- [x] Publish basic Agent Card JSON with `policyVersion` and `policyHash`
- [x] Verify 1 built-in Concordium ZKP attribute proof flow (e.g., `jurisdiction:EU_EEA` or `age >= 18`)
- [x] Execute 1 successful `x402` sponsored transaction (`$0` user gas) on Concordium Testnet
- [x] Finalize canonical Policy, Receipt, and Audit Bundle JSON schemas

## Phase 2: Core Runtime & High-Impact Features (28 Nov – 3 Dec)
### Policy Engine & Kill Switch
- [x] Implement Policy Store with `v1`, `v2`... auto-incrementing `policyVersion`
- [x] Implement deterministic SHA-256 `policyHash` computation on every save
- [x] Implement `isPaused` Emergency Kill Switch flag
- [x] Sync updated `policyVersion` & `policyHash` to Agent Card immediately

### MCP Guard Server & Real LLM Agent
- [x] Build MCP server exposing `pay_with_guard` and `get_agent_status`
- [x] Implement 4-step fail-closed gate: Kill Switch → CIS-8004 Badge → Built-in ZKP Attribute → Max Amount
- [x] Return structured JSON block errors (`code`, `reason`, `policyVersion`, `policyHash`, `remediation`)
- [x] Connect a real LLM agent (MCP client) and verify it reasons/adapts when blocked

### On-Chain Receipts & Sponsored x402
- [x] Implement on-chain receipt writer on Concordium Testnet (memo or minimal contract event)
- [x] Include `actionHash`, `policyVersion`, `policyHash`, `counterpartyBadgeId`, `zkpVerified`, `outcome`
- [x] Generate clickable Testnet CCDExplorer URL for every receipt
- [x] Surface `sponsoredTx: true` / `$0 Gas` in payment response

### Owner Dashboard & Public Receipt Explorer
- [x] Build Owner Dashboard (`/dashboard`): Agent status, *Verified by Concordium* badge, Kill Switch toggle
- [x] Build Live Policy Editor form in `/dashboard` (instant save + `policyVersion` badge update)
- [x] Build live Receipt List in `/dashboard` with CCDExplorer links & `$0 Gas (Sponsored)` tag
- [x] Build Public Receipt Explorer (`/explorer`): search by Agent ID/badge, show verification status, active policy hash, and receipts
- [x] Build **Download Audit Bundle (JSON)** endpoint & button for EU AI Act Article 12

## Phase 3: Polish, Demo & Narrative (4–7 Dec)
- [x] Pre-seed 5–8 real Concordium Testnet receipts (mix of `ALLOWED` and `BLOCKED` across `v1`/`v2`)
- [x] Polish UI clarity (badges, red/green status states, `$0 Gas` callouts, Kill Switch banner)
- [x] Update `demovideoscript.md` to include Kill Switch, ZKP rule, real LLM agent, CCDExplorer click, and Audit Bundle export
- [x] Rehearse and record clean end-to-end **Before vs. After** demo runs
- [x] Write `README.md` (setup, architecture diagram, live Testnet links)
- [x] Write `PATH_TO_PRODUCTION.md` (mainnet migration, Concordium Grants milestones, enterprise compliance)

## Phase 4: Final Testing & Submission (8–9 Dec)
- [x] Run full end-to-end regression test on Concordium Testnet
- [x] Verify every CCDExplorer link in UI resolves on Testnet
- [x] Verify JSON Audit Bundle downloads cleanly and contains no raw PII
- [ ] Record & edit final 3-minute demo video
- [ ] Confirm GitHub repository is public and clean
- [ ] Submit hackathon entry before **23:59 UTC on 9 December 2026**
