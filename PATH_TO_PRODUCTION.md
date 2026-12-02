# Path to Production - HumanLink

This document outlines the engineering, compliance, and ecosystem roadmap to take **HumanLink** from its Concordium Testnet MVP to enterprise-grade Mainnet deployment.

---

## 1. Concordium Mainnet Migration Steps

Moving from Concordium Testnet (`grpc.testnet.concordium.com:20000`, CIS-8004 `<12802,0>`) to Concordium Mainnet requires six targeted upgrades:

1. **Mainnet Node & gRPC Endpoint**
   - Switch `CONCORDIUM_NETWORK=mainnet` and point `CONCORDIUM_RPC_URL` to a redundant Concordium Mainnet gRPC cluster with TLS and automatic failover.
2. **Mainnet CIS-8004 Agent Registry Binding**
   - Update `CIS8004_REGISTRY_CONTRACT` to the official Concordium Mainnet CIS-8004 contract address and re-register production Agent IDs with Mainnet-verified human/corporate sponsors.
3. **Production Concordium ID & Verify and Access Flow**
   - Replace demo/testnet proof helpers with live Concordium Wallet / Verify and Access Web3 ID presentation flows, verifying cryptographic identity attribute statements (`jurisdiction:EU_EEA`, `age:>=18`, AML/sanctions non-membership) directly against Mainnet identity providers.
4. **HSM / KMS Sponsor Signer**
   - Migrate `SPONSOR_WALLET_PRIVATE_KEY` out of environment variables into AWS KMS, GCP Cloud HSM, or HashiCorp Vault with per-agent rate limits, CCD float monitoring, and automated top-up alerts for `$0` gas sponsored transactions.
5. **Durable Policy & Receipt Storage**
   - Replace the local JSON-backed `PolicyStore` (`policy-state.local.json`) with PostgreSQL + append-only event sourcing, preserving every `policyVersion` and `policyHash` snapshot for multi-year regulatory retention.
6. **Multi-Tenant Authentication & RBAC**
   - Add OIDC / Concordium Wallet signature authentication on `/dashboard`, `POST /api/policy`, and `POST /api/kill-switch` so only the verified human owner or authorized compliance officers can modify policies or trigger the Emergency Kill Switch.

---

## 2. Concordium 75M CCD Grants Program Milestones

HumanLink aligns with the Concordium ecosystem's focus on verified identity, privacy-preserving compliance, and autonomous agent commerce:

| Milestone | Scope & Deliverables | Target Timeline |
|---|---|---|
| **M1: Mainnet Guard SDK & Registry Adapter** | Publish `@humanlink/mcp-guard` and `@humanlink/concordium` to npm with Mainnet CIS-8004 support, Web3 ID ZKP verifier, and hardened `x402` sponsor relayer. | Weeks 1-4 |
| **M2: Hosted Control Plane & Audit Explorer** | Multi-tenant SaaS dashboard, PostgreSQL policy ledger, webhook alerts for `BLOCKED` events, and public Mainnet Receipt Explorer. | Weeks 5-8 |
| **M3: Framework Integrations** | Drop-in plugins for LangGraph, CrewAI, AutoGen, and OpenAI Agents SDK so developers enable HumanLink with 3 lines of config. | Weeks 9-12 |
| **M4: Enterprise Pilot & Open Audit Standard** | Onboard 3-5 EU AI/fintech design partners; publish an open-source EU AI Act Article 12 JSON Audit Bundle schema for Concordium agents. | Weeks 13-16 |

---

## 3. Enterprise Policy Templates

Organizations can deploy HumanLink with pre-validated policy templates that hash deterministically into `policyHash`:

### Template A: FinTech & Treasury Agent
```json
{
  "maxAmountCcd": 500,
  "verifiedCounterpartyOnly": true,
  "requiredZkpAttribute": "jurisdiction:EU_EEA",
  "isPaused": false
}
```
- **Use case:** Automated invoice settlement, liquidity rebalancing, and vendor API payouts.
- **Guardrail:** Strict CIS-8004 counterparty verification plus EU/EEA jurisdiction proof.

### Template B: Healthcare & Sensitive Data Procurement Agent
```json
{
  "maxAmountCcd": 50,
  "verifiedCounterpartyOnly": true,
  "requiredZkpAttribute": "jurisdiction:EU_EEA",
  "isPaused": false
}
```
- **Use case:** Purchasing anonymized clinical or diagnostic API inferences.
- **Guardrail:** Zero PII leaked in on-chain memos; only `actionHash`, `policyHash`, and `zkpVerified` flags are recorded.

### Template C: Consumer Commerce & Age-Restricted Services
```json
{
  "maxAmountCcd": 25,
  "verifiedCounterpartyOnly": true,
  "requiredZkpAttribute": "age:>=18",
  "isPaused": false
}
```
- **Use case:** Autonomous ticketing, digital goods, or age-gated subscriptions.
- **Guardrail:** Proves `age >= 18` via Concordium's built-in `IdStatementBuilder` ZKP without revealing date of birth.

---

## 4. EU AI Act Article 12 Compliance Roadmap

EU AI Act **Article 12 (Record-Keeping)** requires high-risk AI systems to support automatic logging of events throughout their lifecycle to ensure traceability of system functioning. HumanLink directly maps to these requirements:

| Article 12 Requirement | HumanLink Implementation | Production Hardening |
|---|---|---|
| **Automatic event logging over lifetime** | Every `ALLOWED` and `BLOCKED` `pay_with_guard` decision writes a compact (`<=256` byte) on-chain receipt to Concordium. | Batch Merkle-root anchoring for high-throughput (>1,000 TPS) enterprise workloads. |
| **Traceability of risk-relevant actions** | Receipts bind `actionHash`, `counterpartyBadgeId`, `zkpVerified`, `outcome`, `policyVersion`, and `policyHash`. | Link receipts to W3C Trace Context IDs for full end-to-end LLM call correlation. |
| **Human oversight & intervention records** | Owner Dashboard Kill Switch (`isPaused`) and Live Policy Editor create versioned `policyVersion` transitions (`v1` -> `v2`). | Cryptographically sign every policy change and Kill Switch toggle with the owner's Concordium ID key. |
| **Privacy-preserving audit export** | One-click **Download Audit Bundle (JSON)** (`GET /api/audit-bundle/:agentId`) exports `EU_AI_ACT_ARTICLE_12` JSON with zero raw PII. | Add signed PDF/JSON-LD compliance attestations and automated SIEM/GRC exports (Splunk, Vanta, Drata). |
