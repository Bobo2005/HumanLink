# Demo Video Script - HumanLink
**Length:** 2 minutes 45 seconds - 3 minutes max  
**Environment:** Concordium Testnet (`CIS-8004 <12802,0>`)  
**Tone:** Clear, calm, confident, slightly excited  
**Style:** Screen recording + terminal + voiceover  

---

### [0:00 - 0:15] Hook & The Problem (Before: Unguarded Agent)
**(Visual:** Split screen or terminal running `npm run demo:before`. Show a normal AI agent freely paying `unverified-vendor-99` with `verifiedChecked: false`, `zkpChecked: false`, `receiptWritten: false`.)

**Voiceover:**  
"AI agents can already pay APIs and other agents autonomously.  
Right now, this unguarded agent can pay anyone, including unverified or non-compliant endpoints.  
No identity check. No policy gate. No audit trail. If something goes wrong, nobody is accountable."

---

### [0:15 - 0:38] Turn On HumanLink & Verified Badge
**(Visual:** Switch to `http://localhost:3000/dashboard`. Highlight the green **ACTIVE: HUMANLINK RUNTIME GUARD ENABLED** banner, the **Verified by Concordium** badge, the CIS-8004 `<12802,0>` link, and `Policy v1` + `policyHash`.)

**Voiceover:**  
"Meet HumanLink, a runtime policy and accountability layer built on Concordium Testnet.  
The human owner verifies once on Concordium. The agent receives a live Verified by Concordium badge in the CIS-8004 Registry, and every rule is hashed into its Agent Card."

---

### [0:38 - 1:15] After: Real LLM Agent Blocked & Adapting (MCP + x402 + Signed ZKP)
**(Visual:** Run `npm run demo:after` (with `LLM_API_KEY` set; terminal prints `Provider: openai-compatible (...)`) connected to `apps/mcp-server` on port `3001` and the live HTTP `402` vendor API on port `3002`:
1. Agent hits `GET /vendor/unverified-feed` -> receives HTTP `402 Payment Required` -> calls `pay_with_guard`.
2. HumanLink's 4-step fail-closed MCP gate blocks it with `ERR_UNVERIFIED_COUNTERPARTY`, writes a compact `BLOCKED` `RegisterData` receipt on Concordium Testnet (`$0` gas), and returns the structured `GuardBlockError` + live Testnet `explorerUrl`.
3. The real LLM reads the block reason, calls `request_zkp_attestation` over MCP to obtain an Owner-signed Ed25519 Concordium `jurisdiction:EU_EEA` proof for verified vendor `ccd-agent-vendor-01`, and retries `pay_with_guard` against `GET /vendor/market-data`.
4. Payment settles via sponsored `TransferWithMemo` (`sponsoredTx: true`, `gasPaidByUser: 0`), unlocks HTTP `200 OK` market data, and returns a finalized Testnet `txHash`.)

**Voiceover:**  
"Now watch the same task with HumanLink enabled over MCP.  
When the agent tries to pay an unverified vendor, HumanLink blocks it before funds move and returns a structured error.  
The LLM agent reads the block reason, adapts, and switches to a verified EU-compliant vendor that satisfies Concordium's built-in zero-knowledge attribute check, without revealing any personal data."

---

### [1:15 - 1:45] Live Policy Edit & Emergency Kill Switch
**(Visual:** On `/dashboard`:
1. Lower **Max Payment Amount** in the **Live Policy Editor** (e.g., to `1.5 CCD`) and click **Save Policy Rules**. Highlight the instant jump from `v1` to `v2` and the new `policyHash`.
2. Click **FREEZE AGENT (EMERGENCY KILL SWITCH)**. Banner turns red: **PAUSED BY KILL SWITCH**.
3. Trigger the next MCP call -> immediately blocked with `ERR_AGENT_PAUSED` under the new `policyVersion`.
4. Click **RESUME AGENT** to restore active status.)

**Voiceover:**  
"HumanLink gives owners real-time control.  
When I lower the spending limit or hit the Emergency Kill Switch, HumanLink immediately bumps the cryptographic policy version and blocks the agent's very next call."

---

### [1:45 - 2:15] Public Receipt Explorer, Verify On-Chain, CCDExplorer & Audit Bundle
**(Visual:** Switch to `http://localhost:3000/explorer` (auto-loads `ccd-agent-001` immediately):
1. Show active **Verified on CIS-8004 Testnet** status (`<12802,0>`), A2A `/.well-known/agent.json`, policy version history (`v1`, `v2`, ...), and both **`ALLOWED · Sponsored x402 Transfer`** and **`BLOCKED · On-Chain RegisterData Audit`** receipts.
2. Click **Verify On-Chain** on a receipt to prove live from Concordium Testnet that the on-chain `policyHash` and `outcome` match the Explorer row.
3. Click a receipt's **CCDExplorer** link to open the live transaction on `https://ccdexplorer.io/testnet/transaction/...`.
4. Click **Download Audit Bundle (JSON)** and briefly show the exported `EU_AI_ACT_ARTICLE_12` JSON file with zero raw PII.)

**Voiceover:**  
"Every guarded action leaves a compact, privacy-preserving receipt on Concordium Testnet bound to the exact policy hash active at that moment.  
Anyone can verify it on our Public Receipt Explorer, click straight through to CCDExplorer, or download a one-click EU AI Act Article 12 audit bundle."

---

### [2:15 - 2:35] Sponsored Transactions ($0 Gas Highlight)
**(Visual:** Highlight the **`$0 Gas (Sponsored Transaction)`** callout on `/dashboard` and receipt rows.)

**Voiceover:**  
"And end users never touch gas fees. HumanLink's relayer sponsors every Testnet transaction so the user pays zero dollars in gas."

---

### [2:35 - 2:55] Closing & Path to Production
**(Visual:** Show clean `/dashboard` overview + Concordium Testnet badges + GitHub repo.)

**Voiceover:**  
"HumanLink turns autonomous AI agents into accountable agents: verified human backing, real-time owner control, zero-knowledge compliance, and tamper-proof receipts.  
Next up: mainnet deployment, enterprise policy templates, and the Concordium Grants Program.  
This is HumanLink."

---

## Dry-Run Rehearsal Commands (3 Terminals)
```powershell
# Terminal 1: Policy Engine API (port 3002)
npm run dev:api

# Terminal 2: MCP Guard Server (port 3001)
npm run dev:mcp

# Terminal 3: Web Dashboard & Public Explorer (port 3000)
npm run dev:web

# Terminal 4 (Demo Commands):
npm run demo:before
npm run demo:after
```
