# HumanLink

**Runtime Policy & Accountability Layer for AI Agents on Concordium Testnet**

HumanLink turns autonomous AI agents into accountable, policy-bound agents. Before an agent spends funds or calls paid APIs over `x402` or MCP (Model Context Protocol), HumanLink enforces a fail-closed, 4-step runtime gate backed by Concordium ID, the CIS-8004 Agent Registry, built-in Concordium Zero-Knowledge Proofs (ZKP), `$0` gas sponsored transactions, and immutable on-chain receipts.

> Built for the **Concordium Trusted Agents Hackathon** (Concordium Testnet).

---

## The Problem

AI agents can already execute autonomous payments and tool calls, but lack runtime accountability:
1. **No verified human backing:** Anyone can spin up an anonymous agent without a verifiable human or corporate sponsor.
2. **No runtime guardrails:** Prompt instructions are soft guardrails; an unguarded agent can still pay unverified endpoints or exceed spending limits.
3. **No instant kill switch:** Owners cannot immediately freeze a misbehaving agent or tighten its spending policy mid-flight.
4. **No verifiable audit trail:** Off-chain logs can be edited or deleted, leaving no tamper-proof record for counterparties or regulators under EU AI Act Article 12.

HumanLink solves all four with cryptographic identity, a fail-closed MCP guard server, live policy versioning, and compact on-chain receipts.

---

## Architecture

```mermaid
flowchart LR
    Owner["Human Owner"] -->|"Edit Rules / Kill Switch"| Dash["Owner Dashboard (/dashboard)"]
    Dash -->|"Save Policy (v1 -> v2, policyHash)"| PolicyStore["Policy Engine API (:3002)"]
    PolicyStore -->|"Sync Policy Hash"| AgentCard["Agent Card (CIS-8004)"]

    LLM["Real AI Agent (LLM)"] -->|"MCP Call: pay_with_guard()"| MCP["MCP Guard Server (:3001)"]
    MCP -->|"1. Check isPaused & Limits"| PolicyStore
    MCP -->|"2. Check Counterparty Badge"| CIS["CIS-8004 Registry (<12802,0>)"]
    MCP -->|"3. Check Built-In ZKP Attribute"| ZKP["Concordium ID / ZKP Verifier"]

    MCP -->|"BLOCKED: GuardBlockError JSON"| LLM
    MCP -->|"ALLOWED"| X402["x402 Sponsored Tx Facilitator"]
    X402 -->|"Settle ($0 User Gas) + Receipt (<=256B)"| Chain["Concordium Testnet"]

    Chain -->|"txHash + CCDExplorer URL"| Explorer["Public Receipt Explorer (/explorer)"]
    Auditor["Regulator / Counterparty"] -->|"Search Badge / Download JSON"| Explorer
```

### 4-Step Fail-Closed Runtime Gate

Every `pay_with_guard` MCP call executes in strict order and fails closed on any error:

1. **Emergency Kill Switch (`isPaused`)**: Immediately rejects with `ERR_AGENT_PAUSED` if the owner froze the agent.
2. **CIS-8004 Counterparty Verification**: Verifies the payee holds an active *Verified by Concordium* badge in CIS-8004 (`<12802,0>`), rejecting with `ERR_UNVERIFIED_COUNTERPARTY` if missing.
3. **Built-In Concordium ZKP Attribute Check**: Verifies Concordium `IdStatementBuilder` attribute proofs (such as `jurisdiction:EU_EEA` or `age:>=18`) without exposing raw PII, rejecting with `ERR_ZKP_ATTRIBUTE_FAILED` if invalid.
4. **Spending Limit Check**: Enforces `amountCcd <= policy.maxAmountCcd`, rejecting with `ERR_LIMIT_EXCEEDED` if over budget.

---

## Monorepo Structure

```text
HumanLink/
├── apps/
│   ├── api/            # Policy Engine, versioned policyHash & Kill Switch REST API (:3002)
│   ├── mcp-server/     # Fail-closed JSON-RPC 2.0 MCP Guard Server (:3001)
│   ├── web/            # Owner Dashboard (/dashboard) & Public Explorer (/explorer) (:3000)
│   └── demo-agent/     # Before vs. After LLM MCP agent runner
├── packages/
│   ├── shared/         # Canonical Zod schemas, types, deterministic SHA-256 policyHash
│   ├── concordium/     # Testnet gRPC client, CIS-8004 <12802,0>, built-in ZKP verifier
│   └── payments/       # Sponsored x402 facilitator & compact <=256B receipt writer
├── scripts/            # Testnet setup, agent registration, payment/receipt tests & seeding
├── agent-card.json     # Published Agent Card synced with policyVersion & policyHash
└── PATH_TO_PRODUCTION.md
```

---

## Concordium Testnet Setup

### Prerequisites
- Node.js 20+ and npm
- Funded Concordium Testnet accounts (request Test CCD from the [Concordium Testnet Faucet](https://docs.concordium.com/en/mainnet/tutorials/plt/request-ccd.html))

### 1. Install Dependencies
```bash
npm install
npm run typecheck
npm run build
```

### 2. Configure Environment
Copy `.env.example` to `.env` and populate your Testnet addresses and sponsor seed phrase (never commit `.env` or wallet files):

```env
# Concordium Testnet
CONCORDIUM_NETWORK=testnet
CONCORDIUM_RPC_URL=grpc.testnet.concordium.com:20000
OWNER_WALLET_ADDRESS=<your-testnet-owner-address>
AGENT_WALLET_ADDRESS=<your-testnet-agent-address>
SPONSOR_WALLET_ADDRESS=<your-testnet-sponsor-address>
SPONSOR_WALLET_PRIVATE_KEY=<your-24-word-testnet-seed-phrase>
VERIFIED_VENDOR_ADDRESS=<your-testnet-verified-vendor-address>
UNVERIFIED_VENDOR_ADDRESS=<your-testnet-unverified-vendor-address>
CIS8004_REGISTRY_CONTRACT=12802,0

# HumanLink Services
POLICY_STORE_URL=http://localhost:3002
MCP_SERVER_PORT=3001
PUBLIC_BASE_URL=http://localhost:3000

# Demo LLM Agent (optional; deterministic fallback runs if unset)
LLM_API_KEY=
```

### 3. Verify Testnet Connection & Agent Registration
```bash
npm run setup:testnet
npm run register:agent
```

---

## Running Locally

Start the three services in separate terminals:

```bash
# Terminal 1: Policy Engine API (port 3002)
npm run dev:api

# Terminal 2: MCP Guard Server (port 3001)
npm run dev:mcp

# Terminal 3: Web Dashboard & Public Explorer (port 3000)
npm run dev:web
```

Open:
- **Owner Dashboard:** `http://localhost:3000/dashboard`
- **Public Receipt Explorer (auto-loads `ccd-agent-001` + live `Verify On-Chain`):** `http://localhost:3000/explorer`
- **A2A Agent Card Discovery:** `http://localhost:3000/.well-known/agent.json` (proxied from `http://localhost:3002/.well-known/agent.json`)
- **Live x402 HTTP `402 Payment Required` Vendor API:** `http://localhost:3002/vendor/market-data`

### Run the Before vs. After Demo
```bash
# Unguarded agent (HTTP 402 -> pays unverified endpoint with no policy or receipt -> HTTP 200)
npm run demo:before

# Guarded real LLM agent over MCP (set LLM_API_KEY in .env for live OpenAI-compatible reasoning;
# receives GuardBlockError + on-chain BLOCKED receipt, calls request_zkp_attestation, adapts to verified EU vendor -> HTTP 200)
npm run demo:after
```

### Run All Tests (Single Command)
```bash
npm test
```

### Hosting / Live Deployment
- **API (`apps/api`)**: Listens on `process.env.PORT || 3002` with CORS enabled (ready for Render, Railway, or Fly.io).
- **Web (`apps/web`)**: Set `VITE_API_BASE_URL` to your deployed API URL (defaults to `http://localhost:3002` locally; ready for Vercel or Netlify).

---

## MCP Integration Guide

HumanLink exposes a JSON-RPC 2.0 MCP endpoint at `POST http://localhost:3001/mcp` (and health check at `GET http://localhost:3001/health`).

### Available Tools
1. `get_agent_status`: Returns the agent's *Verified by Concordium* badge status, Kill Switch state (`isPaused`), and active `policyVersion` / `policyHash`.
2. `list_verified_counterparties`: Lists CIS-8004 verified counterparties available for compliant payments.
3. `request_zkp_attestation`: Issues a trusted Owner-signed Ed25519 Concordium ZKP attribute attestation (`jurisdiction:EU_EEA` or `age:>=18`, zero PII) for a CIS-8004 verified counterparty.
4. `pay_with_guard`: Runs the 4-step fail-closed gate (with live CIS-8004 lookup + Ed25519 ZKP verification). Writes a compact `<=256B` on-chain `RegisterData` receipt on `BLOCKED` attempts, or settles an x402 `TransferWithMemo` payment (`$0` user gas) and unlocks `resourceUrl` on `ALLOWED` attempts.

### Example `tools/call` Request
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "pay_with_guard",
    "arguments": {
      "agentId": "ccd-agent-001",
      "payeeId": "ccd-agent-vendor-01",
      "amountCcd": 0.5,
      "actionDescription": "EU dataset inference API call",
      "zkpProof": {
        "agentId": "ccd-agent-vendor-01",
        "network": "testnet",
        "attribute": "jurisdiction:EU_EEA",
        "statementHash": "sha256:...",
        "proofCommitment": "zkp:...",
        "satisfied": true,
        "disclosedPii": false,
        "issuedAt": "2026-11-30T22:00:00.000Z",
        "expiresAt": "2026-12-01T22:00:00.000Z"
      }
    }
  }
}
```

### Example Structured Block Response (`GuardBlockError`)
When a rule fails, the MCP server returns a structured JSON error so LLM agents can reason and self-correct:

```json
{
  "code": "ERR_UNVERIFIED_COUNTERPARTY",
  "message": "Counterparty 'unverified-vendor-99' does not hold an active Verified by Concordium CIS-8004 badge.",
  "policyVersion": 1,
  "policyHash": "sha256:...",
  "remediation": "Select a verified counterparty registered in CIS-8004 or disable verifiedCounterpartyOnly."
}
```

---

## Live Concordium Testnet Artifacts

All transactions below are real, finalized Concordium Testnet transactions:

| Artifact | Identifier / Hash | Live Testnet Link |
|---|---|---|
| CIS-8004 Agent Registry | `<12802,0>` (`init_CIS-8004`) | [CCDExplorer Contract](https://ccdexplorer.io/testnet/contract/12802/0) |
| Sponsored `x402` Payment (`0.01 CCD`, `$0` user gas) | `a11ae5029e4a63b3c8afc8f31439c533060c7b658778fb62b5a0a3d98ca8f4cb` | [CCDExplorer Tx](https://ccdexplorer.io/testnet/transaction/a11ae5029e4a63b3c8afc8f31439c533060c7b658778fb62b5a0a3d98ca8f4cb) |
| Compact On-Chain Receipt (`185 bytes`, `pv: 1`, `ALLOWED`) | `99b9ccef5ee097a49506fec2549e7e9a94c051ca085920abc08f6d7ba2febb4d` | [CCDExplorer Tx](https://ccdexplorer.io/testnet/transaction/99b9ccef5ee097a49506fec2549e7e9a94c051ca085920abc08f6d7ba2febb4d) |
| Seeded `v1` & `v2` Audit Receipts | `406f0dd5...`, `135a3a7f...`, `c4abaa64...`, `b2e1f36b...`, `633b8417...`, `30a76751...` | Viewable in `/explorer` |

---

## Path to Production

See [PATH_TO_PRODUCTION.md](./PATH_TO_PRODUCTION.md) for the Mainnet migration plan, Concordium 75M CCD Grants Program milestones, enterprise policy templates, and EU AI Act Article 12 compliance roadmap.
