# Project Plan: HumanLink
**Concordium Trusted Agents Hackathon**  
**Working Title:** HumanLink – Runtime Policy & Accountability Layer for AI Agents  
**Environment:** Concordium Testnet (mainnet out of scope for hackathon)  
**Goal:** Top-3 / Top-1 contention (1M CCD + Grants eligibility)  
**Submission Deadline:** Wednesday 9 December 2026, 23:59 UTC  
**Current Date:** 25 November 2026  
**Time Remaining:** ~14 days

---

## 1. Project Vision (One Sentence)
Give any AI agent a Verified-by-Concordium badge + force it to prove it still follows the human owner’s rules before acting or paying, while leaving a private, immutable audit trail that supports EU AI Act Article 12.

## 2. Core Value Proposition
- **For the human owner:** Set and change rules in real time → agent cannot break them.
- **For counterparties:** Instant cryptographic proof that a real verified human is accountable *and* that the current action respects the declared policy.
- **For regulators / auditors:** Clean, tamper-proof, privacy-preserving receipts.
- **For Concordium:** Deepest practical demonstration of identity + Registry + badge + x402 + MCP working together.

## 3. MVP Scope (Updated – High-Impact Version)

### Must-Have Features (Non-negotiable)

1. **Identity & Registration**
   - Owner verifies once on Concordium testnet
   - Agent registered in Agent Registry (CIS-8004)
   - Receives live *Verified by Concordium* badge
   - Agent Card published with policy hash

2. **Runtime Policy Gate**
   - Before any x402 payment the agent must:
     - Verify counterparty has active Verified badge
     - Enforce **1 built-in Concordium ZKP attribute rule** (e.g., owner verified in allowed jurisdiction like EU/EEA or age 18+, without revealing identity)
     - Prove the payment respects the current policy (max amount, active status)
   - Payment only proceeds if all checks pass; blocked calls return structured error reasons so a real AI agent can reason and adapt

3. **Live Policy Editor** (High-impact addition)
   - Dashboard allows the owner to change rules in real time (e.g., lower daily spending limit)
   - **One-Click Emergency Kill Switch:** Pause / Freeze Agent toggle to immediately block all subsequent x402 calls
   - **Cryptographic Policy Versioning:** Every save generates a new `policyVersion` (e.g., `v1`, `v2`) and `policyHash`, bound to future receipts
   - Next payment attempt immediately respects the new policy (success or fail)

4. **Compact On-Chain Receipts**
   - Every successful (and optionally failed) guarded action writes a receipt to Concordium Testnet using a clean on-chain mechanism (registry/contract events or transaction memos)
   - Receipt contains: action hash, `policyHash` + `policyVersion`, counterparty badge, timestamp, outcome
   - Every receipt includes a **clickable live Testnet CCDExplorer link**

5. **Public Receipt Explorer / Trust View** (High-impact addition)
   - Simple public page where anyone can paste an agent badge / ID
   - Shows: verification status, badge validity, recent receipts (with exact `policyVersion` / `policyHash` and live CCDExplorer links), basic trust indicators
   - **Download Audit Bundle (JSON):** 1-click export of receipts, tx hashes, `policyHash`, ZKP verification status, and timestamps for EU AI Act Article 12 compliance
   - Makes the project feel like real infrastructure

6. **Sponsored Transactions Showcase** (High-impact addition)
   - All payments use sponsored transactions
   - Explicitly demonstrate in demo and UI that the end user never pays gas / fees

7. **Clean Dashboard**
   - Agent status + badge + Emergency Kill Switch
   - Live Policy Editor
   - Receipt list (with CCDExplorer links)
   - Link to public explorer

8. **Demo Requirements**
   - Clear **Before vs After** visual contrast in the video
   - **Real AI Agent Integration:** Show a live LLM agent calling the MCP tool, receiving a structured block reason, and adapting (not just a curl script)
   - 3-minute demo video
   - Public GitHub repo
   - Live Testnet CCDExplorer links on every receipt
   - Path-to-production document

### Explicitly Out of Scope
- Full custom ZK circuits (use Concordium attribute proofs + signed attestations first)
- Complex multi-agent swarms
- Multiple agent frameworks
- Production mainnet deployment

---

## 4. Technical Architecture (Updated)

- **Identity layer:** Concordium ID + Agent Registry + Verified badge + VCK (Concordium Testnet)
- **Policy layer:** Simple policy object stored/hashed in Agent Card + Live Policy Editor
- **Runtime Guard:** MCP tool that performs badge check + policy compliance check
- **Payments:** x402 with sponsored transactions
- **Audit layer:** Compact receipts written on-chain
- **Frontend:**
  - Owner Dashboard (with Live Policy Editor)
  - Public Receipt Explorer / Trust page
- **Integration:** Hosted MCP server + A2A so existing agents need minimal changes

---

## 5. Updated Timeline (25 Nov – 9 Dec)

### Phase 1: Foundation (25–27 Nov)
- [ ] Testnet wallets + test CCD
- [ ] Register agent + obtain Verified badge
- [ ] Basic Agent Card
- [ ] Test x402 + sponsored transaction flow
- [ ] Decide policy structure (max amount, verified-only counterparties, 1 built-in ZKP attribute rule, `policyVersion` + `policyHash`)

**Deliverable:** Agent with live badge + working sponsored payment

### Phase 2: Core Runtime + High-Impact Features (28 Nov – 3 Dec)
- [ ] Build MCP guard tool (badge check + ZKP attribute check + policy check + structured block errors)
- [ ] Implement on-chain receipt writing (bound to `policyVersion` + `policyHash`, linked to Testnet CCDExplorer)
- [ ] Build Live Policy Editor + Emergency Kill Switch in dashboard
- [ ] Make policy changes take effect immediately on next action
- [ ] Build Public Receipt Explorer page (paste badge → see status, receipts, CCDExplorer links, + Download Audit Bundle JSON)
- [ ] Explicitly surface sponsored transactions in UI

**Deliverable:** Full guarded payment flow + live policy editing + public explorer working

### Phase 3: Polish, Demo & Narrative (4–7 Dec)
- [ ] Improve UI clarity and visual feedback
- [ ] Create strong **Before vs After** demo sequence
- [ ] Record clean demo runs
- [ ] Write README, architecture notes, Path to Production
- [ ] Prepare final 3-minute video (script must include Before vs After)

**Deliverable:** Demo-ready product + video

### Phase 4: Submission (8–9 Dec)
- [ ] Final testing
- [ ] Final video recording & editing
- [ ] Complete submission materials
- [ ] Submit before 23:59 UTC on 9 December

---

## 6. Demo Video Structure (Must Include)

1. **Before**: Normal agent freely pays any other agent (including unverified)
2. **Turn on HumanLink**
3. **After**: Real LLM agent (via MCP) is blocked when trying to pay an unverified, out-of-policy, or ZKP-noncompliant agent, and adapts based on the structured block reason
4. **Live Policy Edit & Kill Switch**: Owner lowers the limit or flips the Emergency Kill Switch → next payment fails immediately under the new `policyVersion`
5. **Receipt & Audit Trail**: Receipt bound to exact `policyHash` is visible on Public Explorer with a clickable Testnet CCDExplorer link + Download Audit Bundle (JSON)
6. **Sponsored transaction** clearly shown (user pays $0 gas)
7. Short explanation of accountability + path to production

---

## 7. Success Criteria for Strong Judging Score

- Depth: Identity + Registry + badge + x402 + runtime policy + receipts all used meaningfully
- It works: Reliable end-to-end flow
- Wow factor: Live Policy Editor + Before/After + Public Explorer
- Production credibility: Sponsored txs + clear next steps toward mainnet + Grants

### Competitive Differentiation (How We Stand Out)
- **Lean hard into the Live Policy Editor:** Prove a human owner can change rules in real time and immediately block the agent's next move.
- **Highlight the Public Receipt Explorer & EU AI Act Article 12 angle:** Turn agent actions into verifiable, privacy-preserving public audit trails.
- **Showcase Sponsored Transactions ($0 gas):** Prove frictionless, consumer-ready UX on Concordium Testnet.

---

## 8. Risk & Mitigation (Updated)

| Risk | Mitigation |
|------|----------|
| Live Policy Editor takes too long | Keep policy model extremely simple (2–3 fields max) |
| Public Explorer feels empty | Pre-seed with several test receipts |
| Demo lacks impact | Script and rehearse the Before vs After sequence carefully |
| Time pressure | Cut any non-listed feature immediately |

---

## 9. Immediate Next Actions (Today)
1. Confirm final project name (HumanLink)
2. Create GitHub repository
3. Set up testnet accounts and register first agent
4. Define the exact simple policy fields you will support
5. Assign owners for: Dashboard + Policy Editor, MCP Guard, Public Explorer, Demo Video

---

**This updated scope keeps the unique runtime advantage while adding the features most likely to impress judges without destroying the timeline.**

Stay disciplined. Execute the high-impact items well. That is your best realistic path to top 3 (and a shot at 1st).