# Product Requirements Document (PRD) - HumanLink

**Version:** 1.0 (Hackathon MVP)  
**Project:** HumanLink – Runtime Policy & Accountability Layer for AI Agents  
**Network:** Concordium Testnet  
**Deadline:** 9 December 2026, 23:59 UTC  

---

## 1. Problem Statement
Autonomous AI agents can now call APIs, negotiate services, and initiate HTTP-native payments (`x402`). However:
1. **No Human Accountability:** Counterparties cannot verify whether a real, legally accountable human stands behind an agent.
2. **Static / Missing Guardrails:** Once an agent has wallet access, a prompt injection, hallucination, or loop can drain funds or pay unverified/non-compliant vendors.
3. **No Privacy-Preserving Audit Trail:** Regulators (e.g., **EU AI Act Article 12**) require traceable logs of autonomous decisions, yet raw user KYC data cannot be exposed on public blockchains.
4. **Gas Friction:** Requiring end users to manage gas tokens breaks mainstream adoption.

## 2. Product Vision & Goals
**Vision:** Give any AI agent a *Verified-by-Concordium* badge, enforce real-time owner policies (including a privacy-preserving ZKP attribute rule and instant Kill Switch) before every `x402` payment, and emit tamper-proof, versioned on-chain receipts on Concordium Testnet with `$0` gas for end users.

### Success Metrics (Hackathon Judging)
- **End-to-End Reliability:** 100% working live flow on Concordium Testnet (no mocked tx hashes).
- **Real-Time Responsiveness:** Policy edits and Kill Switch toggles take effect on the **very next** agent action.
- **Compliance & Auditability:** Every receipt links to **Testnet CCDExplorer**, binds to an exact `policyVersion` + `policyHash`, and exports cleanly via **Download Audit Bundle (JSON)**.
- **Demo Clarity:** Clear *Before vs. After* contrast using a real LLM agent reacting to structured block errors.

---

## 3. Target Personas
1. **Human Owner (Agent Principal):** Verifies once on Concordium Testnet, sets spending/compliance rules, monitors receipts, and can pause the agent instantly.
2. **Counterparty / Service Provider:** Wants cryptographic proof that an incoming `x402` payment comes from a verified, policy-compliant agent.
3. **Auditor / Regulator / Public Observer:** Uses the Public Receipt Explorer to verify an agent's badge, active policy version, and EU AI Act Article 12 audit bundle without seeing human PII.

---

## 4. Functional Requirements

### FR-1: Identity, Registration & Agent Card (CIS-8004)
- **FR-1.1:** Owner completes one-time identity verification on Concordium Testnet.
- **FR-1.2:** Agent is registered in the **CIS-8004 Agent Registry** and receives a live *Verified by Concordium* badge.
- **FR-1.3:** Agent publishes an **Agent Card** containing its ID, endpoints, `policyVersion`, and `policyHash`.

### FR-2: Runtime Policy Gate (MCP Tool)
Before executing any `x402` payment, the HumanLink MCP Guard Tool **must** evaluate in fail-closed order:
1. **Kill Switch Check:** Reject immediately if `isPaused === true`.
2. **Counterparty Badge Check:** Verify counterparty has an active *Verified by Concordium* badge in CIS-8004 (when `verifiedCounterpartyOnly === true`).
3. **ZKP Attribute Check:** Verify 1 built-in Concordium ZKP attribute proof (e.g., jurisdiction in EU/EEA or age >= 18) without revealing underlying personal data.
4. **Spending Limit Check:** Verify `amountCcd <= maxAmountCcd`.
- **FR-2.1:** If any check fails, block the payment and return a structured error object (`code`, `reason`, `policyVersion`, `policyHash`, `suggestedAction`) so an LLM agent can understand and adapt.

### FR-3: Owner Dashboard & Live Policy Editor
- **FR-3.1:** Display agent status, *Verified by Concordium* badge, current `policyVersion`, and `policyHash`.
- **FR-3.2:** **Live Policy Editor:** Allow real-time updates to `maxAmountCcd`, `verifiedCounterpartyOnly`, and `requiredZkpAttribute`.
- **FR-3.3:** **One-Click Emergency Kill Switch:** Prominent Pause / Resume toggle (`isPaused`) that immediately blocks/unblocks subsequent agent calls.
- **FR-3.4:** **Policy Versioning:** Every policy save increments `policyVersion` (`v1` → `v2`) and recomputes `policyHash`, updating the Agent Card reference.

### FR-4: Sponsored x402 Payments
- **FR-4.1:** Execute allowed `x402` payments on Concordium Testnet using **sponsored transactions**.
- **FR-4.2:** Explicitly display `Gas fee: $0 (Sponsored)` in the Dashboard, payment logs, and Explorer.

### FR-5: Compact On-Chain Receipts
- **FR-5.1:** Write a compact receipt to Concordium Testnet for every guarded action (all `ALLOWED` payments, and optionally `BLOCKED` attempts).
- **FR-5.2:** Each receipt stores: `actionHash`, `policyVersion`, `policyHash`, `counterpartyBadgeId`, `zkpVerified`, `amountCcd`, `sponsoredTx`, `outcome`, `timestamp`, and `txHash`.
- **FR-5.3:** Every receipt in the UI provides a clickable **Testnet CCDExplorer** link.

### FR-6: Public Receipt Explorer & Audit Bundle
- **FR-6.1:** Publicly accessible page where anyone can paste an Agent ID or badge.
- **FR-6.2:** Displays verification status, badge validity, current `policyVersion` / `policyHash`, trust indicators, and receipt history with CCDExplorer links.
- **FR-6.3:** **Download Audit Bundle (JSON):** 1-click export containing agent identity metadata, policy version history, and all on-chain receipts with Testnet tx hashes for EU AI Act Article 12 auditing.

---

## 5. Non-Functional Requirements
- **NFR-1 (Latency):** Policy evaluation + Kill Switch check must complete in `< 500ms` (excluding on-chain settlement).
- **NFR-2 (Privacy):** Zero raw PII (names, passport numbers, addresses) stored on-chain or in public JSON exports.
- **NFR-3 (Fail-Closed):** Any network/RPC error during badge or ZKP verification defaults to `BLOCKED`.
- **NFR-4 (Portability):** Hosted MCP server + A2A endpoint so any standard LLM agent can connect with minimal config.

---

## 6. Out of Scope
- Custom ZK circuits
- Multi-agent swarms
- Multiple agent frameworks
- Mainnet deployment
