---
name: humanlink-hackathon-builder
description: Comprehensive builder skill and operational playbook for HumanLink (Concordium Trusted Agents Hackathon, 25 Nov – 9 Dec 2026). Enforces Concordium Testnet scope, CIS-8004, x402 sponsored transactions, MCP guardrails, ZKP attribute rules, Live Policy Editor + Kill Switch, versioned on-chain receipts, and EU AI Act Article 12 auditability.
---

# HumanLink - Hackathon Builder Skill (`SKILL.md`)

## 1. Purpose
This skill governs every technical, product, and demo decision while building **HumanLink** for the **Concordium Trusted Agents Hackathon** (Submission Deadline: **Wednesday, 9 December 2026, 23:59 UTC**).

> **One-Sentence Vision:** Give any AI agent a *Verified-by-Concordium* badge and force it to prove it still follows the human owner's rules before acting or paying, while leaving a private, immutable audit trail that supports EU AI Act Article 12.

---

## 2. Hard Constraints (Never Violate)
1. **Environment:** **Concordium Testnet ONLY.** Mainnet deployment is explicitly out of scope.
2. **No Custom ZK Circuits:** Use Concordium's **built-in protocol-level ZKP attribute proofs** and signed attestations. Never spend hackathon time writing custom Circom/Halo2/Noir circuits.
3. **Fail-Closed Policy Enforcement:** If the Policy Engine is unreachable, the agent is paused (Kill Switch), a badge is missing/expired, or the ZKP attribute check fails, the `x402` payment **MUST BE BLOCKED**. Never fail-open.
4. **No Fake On-Chain Data:** Every receipt shown in the Dashboard and Public Receipt Explorer must correspond to a real **Concordium Testnet** transaction with a clickable, working **Testnet CCDExplorer** link.
5. **No Unnecessary Complexity:** Single agent framework, single agent + counterparty demo flow (no complex multi-agent swarms). Cut any feature not listed in `prd.md`.
6. **End-User Gas = $0:** All `x402` payments and receipt writes in the user flow must use **sponsored transactions** and be explicitly surfaced in the UI (`Gas fee: $0 – Sponsored`).

---

## 3. Core Architecture Rules
- **Identity Layer:** Concordium ID (Testnet) → Agent Registry (**CIS-8004**) → Live *Verified by Concordium* badge → Agent Card containing `policyVersion` and `policyHash`.
- **Policy Layer:** Simple, deterministic JSON policy object (max 3–4 fields: `maxAmountCcd`, `verifiedCounterpartyOnly`, `requiredZkpAttribute`, `isPaused` kill switch). Every save increments `policyVersion` (`v1`, `v2`, ...) and recomputes `policyHash` (SHA-256).
- **Runtime Guard (MCP Tool):** Exposed via a hosted MCP server (+ A2A compatibility). Intercepts payment intent, runs 4 sequential checks:
  1. **Kill Switch Check** (`!policy.isPaused`)
  2. **Counterparty Badge Check** (active *Verified by Concordium* badge in CIS-8004)
  3. **ZKP Attribute Check** (1 built-in Concordium attribute proof, e.g., jurisdiction in EU/EEA or age >= 18)
  4. **Policy Limit Check** (`amount <= policy.maxAmountCcd`)
- **Structured Block Responses:** When blocked, the MCP tool returns a machine-readable JSON error (`code`, `reason`, `policyVersion`, `policyHash`, `remediationHint`) so a **real LLM agent** can reason about the block and adapt in the demo.
- **On-Chain Receipts:** Use the simplest verifiable mechanism on Concordium Testnet (transaction memo or minimal registry/contract event). Store: `actionHash`, `policyVersion`, `policyHash`, `counterpartyBadgeId`, `zkpVerified`, `timestamp`, `outcome`, `txHash`, `explorerUrl`.
- **Public Receipt Explorer:** Publicly accessible page (no login) where anyone pastes an Agent ID/badge to inspect verification status, active `policyVersion`, recent receipts with CCDExplorer links, and click **Download Audit Bundle (JSON)** for EU AI Act Article 12 compliance.

---

## 4. Competitive Differentiation Checklist
Before shipping any milestone, verify these 3 differentiators are front-and-center (especially vs. *Counterparty Guard* and EVM spending caps):
- [ ] **Live Policy Editor + Kill Switch:** Changing a rule or flipping Pause immediately blocks the agent's very next action.
- [ ] **1 Built-In Concordium ZKP Attribute Rule:** Proves privacy-preserving compliance (jurisdiction/age) without exposing human PII.
- [ ] **Versioned Receipts + Public Explorer + Audit Bundle:** Proves *which exact `policyVersion` / `policyHash`* governed each action, with live Testnet CCDExplorer links and 1-click JSON export.
- [ ] **Sponsored Transactions ($0 Gas):** Explicitly visible in both Dashboard and Demo.

---

## 5. Verification Gate Before Every Commit / Phase Completion
1. All secrets/mnemonics are in `.env` (never committed).
2. Policy updates propagate immediately (0-second / next-call effect).
3. Blocked actions return structured errors and (optionally) log blocked attempts.
4. Successful payments produce a real Testnet `txHash` that resolves on Testnet CCDExplorer.
5. UI clearly displays: *Verified by Concordium* badge, `policyVersion`, `policyHash`, Kill Switch state, and `$0 Gas (Sponsored)`.
