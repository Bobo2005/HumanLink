# System Architecture - HumanLink

**Environment:** Concordium Testnet  
**Integration Standard:** MCP (Model Context Protocol) + A2A + `x402` + CIS-8004  

---

## 1. High-Level Architecture Diagram

```mermaid
flowchart LR
    Owner["Human Owner"] -->|"Edit Rules / Kill Switch"| Dash["Owner Dashboard + Live Policy Editor"]
    Dash -->|"Save Policy (v1 -> v2, policyHash)"| PolicyStore["Policy Engine & Version Store"]
    PolicyStore -->|"Update Policy Hash"| AgentCard["Agent Card (CIS-8004)"]

    LLM["Real AI Agent (LLM)"] -->|"MCP Tool Call: pay_with_guard()"| MCP["HumanLink MCP Guard Server"]
    MCP -->|"1. Check isPaused & Limits"| PolicyStore
    MCP -->|"2. Check Counterparty Badge"| CIS["CIS-8004 Registry (Testnet)"]
    MCP -->|"3. Check Built-In ZKP Attribute"| ZKP["Concordium ID / ZKP Verifier"]

    MCP -->|"BLOCKED: Structured Error"| LLM
    MCP -->|"ALLOWED"| X402["x402 Sponsored Tx Facilitator"]
    X402 -->|"Settle Payment ($0 Gas) + Receipt"| Chain["Concordium Testnet"]

    Chain -->|"txHash + CCDExplorer URL"| Explorer["Public Receipt Explorer + Audit Bundle (JSON)"]
    Auditor["Regulator / Counterparty"] -->|"Paste Badge / Download JSON"| Explorer
```

---

## 2. Component Breakdown

### 2.1 Identity & Registry Layer (Concordium Testnet)
- **Concordium ID:** Human owner verifies once on Testnet, generating an identity object and Verifiable Credential / attribute proof capability.
- **CIS-8004 Agent Registry:** Registers the agent, issues the live *Verified by Concordium* badge, and links the Agent Card.
- **Agent Card:** JSON metadata file exposing `agentId`, `mcpEndpoint`, `badgeId`, `policyVersion`, and `policyHash`.

### 2.2 Policy Engine & Versioning Service
- Stores the active policy (`maxAmountCcd`, `verifiedCounterpartyOnly`, `requiredZkpAttribute`, `isPaused`) and an append-only history of policy versions (`v1`, `v2`, ...).
- On every update from the Live Policy Editor or Emergency Kill Switch:
  1. Increments `policyVersion`.
  2. Computes `policyHash = sha256(canonicalJson(policy))`.
  3. Updates the Agent Card reference immediately so the very next MCP call sees the new rules.

### 2.3 HumanLink MCP Guard Server (Runtime Gate)
Exposes MCP tools (e.g., `check_policy_and_pay`, `get_agent_status`) to any LLM client:
- **Fail-Closed Gate Sequence:**
  1. **Kill Switch:** If `policy.isPaused === true`, abort with `ERR_AGENT_PAUSED`.
  2. **Counterparty Verification:** Query CIS-8004 on Concordium Testnet for the payee's active *Verified by Concordium* badge. If missing/inactive and `verifiedCounterpartyOnly === true`, abort with `ERR_UNVERIFIED_COUNTERPARTY`.
  3. **ZKP Attribute Verification:** Verify Concordium's built-in attribute proof (e.g., `jurisdiction:EU_EEA` or `age >= 18`). If invalid/missing, abort with `ERR_ZKP_ATTRIBUTE_FAILED`.
  4. **Policy Limit Check:** If `amountCcd > policy.maxAmountCcd`, abort with `ERR_LIMIT_EXCEEDED`.
- **LLM-Friendly Error Payload:** Returns structured JSON (`code`, `message`, `policyVersion`, `policyHash`, `remediation`) so the LLM agent can explain the block or pick a compliant alternative.

### 2.4 x402 Sponsored Payment & Receipt Layer
- **Sponsored Transactions:** A sponsor/relayer wallet signs/pays the Concordium Testnet CCD network fee so the end user's gas cost is `$0`.
- **On-Chain Receipt Writing:** Every `ALLOWED` payment (and optionally `BLOCKED` audit events) writes a compact payload (`actionHash`, `policyVersion`, `policyHash`, `counterpartyBadgeId`, `zkpVerified`, `outcome`) via a Testnet transaction memo or minimal contract event.
- **CCDExplorer Integration:** Every receipt stores `txHash` and constructs `https://ccdexplorer.io/testnet/transaction/<txHash>` (or corresponding testnet explorer URL).

### 2.5 Frontend Applications
1. **Owner Dashboard (`/dashboard`)**
   - Agent identity card + live *Verified by Concordium* badge.
   - **Emergency Kill Switch** (Pause / Resume button).
   - **Live Policy Editor** (edit `maxAmountCcd`, `verifiedCounterpartyOnly`, `requiredZkpAttribute`).
   - Live receipt feed showing `policyVersion`, `outcome`, `$0 Gas (Sponsored)`, and Testnet CCDExplorer links.
2. **Public Receipt Explorer (`/explorer`)**
   - Public search bar: paste any `agentId` or badge.
   - Displays verification status, active `policyVersion` / `policyHash`, trust summary, and full receipt table.
   - **Download Audit Bundle (JSON)** button generating an EU AI Act Article 12-aligned audit file.

---

## 3. Core API Contracts (Internal)

| Endpoint / Tool | Method | Purpose |
|---|---|---|
| `GET /api/agent/:id` | REST | Fetch agent status, badge validity, Agent Card, active `policyVersion` & `policyHash` |
| `POST /api/policy` | REST | Save updated policy rules or toggle `isPaused`; returns new `policyVersion` & `policyHash` |
| `GET /api/receipts/:agentId` | REST | List receipts with `policyVersion`, `policyHash`, and Testnet CCDExplorer URLs |
| `GET /api/audit-bundle/:agentId` | REST | Download EU AI Act Article 12 JSON audit bundle |
| `pay_with_guard(payeeId, amountCcd, actionDesc)` | MCP Tool | Runs 4-step runtime gate; executes sponsored `x402` tx + receipt if allowed, or returns structured block error |
