# Execution Project Plan - HumanLink

**Hackathon:** Concordium Trusted Agents Hackathon  
**Environment:** Concordium Testnet (mainnet out of scope)  
**Timeline:** 25 November 2026 – 9 December 2026 (14 days)  
**Submission Deadline:** Wednesday, 9 December 2026, 23:59 UTC  
**Target:** Top 3 / Top 1 (1M CCD + Grants eligibility)  

---

## 1. Phase Breakdown & Deliverables

### Phase 1: Foundation & Concordium Testnet Proof (25–27 Nov | Days 1–3)
**Objective:** Prove every Concordium Testnet primitive works end-to-end before building UI polish.
- Set up GitHub repository, folder structure, and `.env.example`.
- Create Concordium Testnet wallets (Owner, Agent, Sponsor/Relayer, Verified Counterparty, Unverified Counterparty) and fund with Test CCD.
- Complete Testnet identity verification, register Agent in **CIS-8004**, obtain *Verified by Concordium* badge, and publish basic **Agent Card**.
- Prove 1 **built-in Concordium ZKP attribute check** (e.g., `jurisdiction:EU_EEA` or `age >= 18`).
- Prove **x402 + sponsored transaction** (`$0` user gas) on Concordium Testnet.
- Finalize the 4-field policy model (`maxAmountCcd`, `verifiedCounterpartyOnly`, `requiredZkpAttribute`, `isPaused`) + `policyVersion` & `policyHash`.
- **Exit Gate:** Live Testnet agent with badge + 1 real sponsored `x402` transaction visible on Testnet CCDExplorer.

### Phase 2: Core Runtime, Policy Versioning & Explorer (28 Nov – 3 Dec | Days 4–9)
**Objective:** Build the full runtime guard, live policy editing, Kill Switch, on-chain receipts, and Public Explorer.
- Build **Policy Engine** with `policyVersion` (`v1`, `v2`...) and SHA-256 `policyHash` calculation.
- Build **MCP Guard Server** (`pay_with_guard` + `get_agent_status`) enforcing the 4-step fail-closed gate and returning structured block errors.
- Wire a **real LLM agent** (MCP client) that attempts payments, receives structured block reasons, and adapts.
- Implement **on-chain receipt writing** (bound to `policyVersion` + `policyHash`) with clickable **Testnet CCDExplorer** links.
- Build **Owner Dashboard** (`/dashboard`) with **Live Policy Editor**, **One-Click Emergency Kill Switch**, receipt list, and `$0 Gas (Sponsored)` indicators.
- Build **Public Receipt Explorer** (`/explorer`) with badge/ID search, trust indicators, CCDExplorer links, and **Download Audit Bundle (JSON)**.
- **Exit Gate:** End-to-end flow works live on Testnet: unverified block → ZKP block → policy edit block → Kill Switch block → allowed sponsored payment → receipt on Public Explorer & CCDExplorer → JSON Audit Bundle download.

### Phase 3: Polish, Demo & Narrative (4–7 Dec | Days 10–13)
**Objective:** Make the UI unmistakable, rehearse the Before/After demo, and complete all written docs.
- Pre-seed clean Testnet receipts so the Public Explorer looks rich and realistic.
- Polish UI visual hierarchy: *Verified by Concordium* badge, Kill Switch state, `policyVersion` badges, and `$0 Gas (Sponsored)` callouts.
- Update and rehearse `demovideoscript.md` (3 minutes max, clear **Before vs. After**, real LLM agent reacting, Kill Switch, CCDExplorer click, Audit Bundle download).
- Write `README.md`, architecture overview, and **Path to Production** document (including Concordium Grants roadmap).
- **Exit Gate:** Multiple clean, repeatable live demo runs recorded without errors.

### Phase 4: Final Testing & Submission (8–9 Dec | Days 14–15)
**Objective:** Freeze code, record/edit final video, verify every link, and submit early.
- Freeze feature changes on 8 Dec; run full end-to-end regression on Concordium Testnet.
- Record and edit final 3-minute demo video.
- Verify public GitHub repo, live hosted URLs (if applicable), and Testnet CCDExplorer links.
- Submit all hackathon deliverables **before 23:59 UTC on 9 December 2026**.

---

## 2. Workstream Ownership Matrix
| Workstream | Responsibilities |
|---|---|
| **Concordium & x402** | Testnet wallets, CIS-8004 registration, ZKP attribute proof, sponsored `x402` tx, on-chain receipt writer |
| **MCP Guard & LLM Agent** | Hosted MCP server, 4-step fail-closed gate, structured error payloads, live LLM agent demo runner |
| **Dashboard & Explorer UI** | Owner Dashboard, Live Policy Editor, Emergency Kill Switch, Public Receipt Explorer, Audit Bundle JSON export |
| **Demo & Docs** | `README.md`, Path to Production, `demovideoscript.md`, 3-min video recording/editing, submission form |

---

## 3. Risk & Mitigation Register
| Risk | Impact | Mitigation |
|---|---|---|
| Concordium Testnet / CIS-8004 / ZKP integration takes longer than expected | High | Tackle in Phase 1 (Days 1–3) before any UI polish; use simplest on-chain receipt mechanism (memo or minimal event). |
| Live Policy Editor complexity delays build | Medium | Strictly freeze policy to 4 fields (`maxAmountCcd`, `verifiedCounterpartyOnly`, `requiredZkpAttribute`, `isPaused`). |
| Public Explorer looks empty during judging | Medium | Pre-seed 5–8 real Testnet receipts across `v1` and `v2` policies before recording. |
| Demo video lacks "wow" factor | High | Script & rehearse **Before vs. After** with a real LLM agent reacting to blocks + flipping the Kill Switch live. |
| Time crunch in Week 2 | High | Cut any non-listed feature immediately on Day 8. |
