import "dotenv/config";
import { generateKeyPairSync } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { AccountAddress } from "@concordium/web-sdk";
import { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";
import { credentials } from "@grpc/grpc-js";

type WalletRole =
  | "Owner"
  | "Agent"
  | "Sponsor/Relayer"
  | "Verified Vendor"
  | "Unverified Vendor";

interface RoleConfig {
  role: WalletRole;
  envAddressKey: string;
  keyFileName: string;
  needsFunding: boolean;
  purpose: string;
}

interface LocalKeyRecord {
  role: WalletRole;
  publicKeyHex: string;
  privateKeyHex: string;
  createdAt: string;
  note: string;
}

const ROLES: RoleConfig[] = [
  {
    role: "Owner",
    envAddressKey: "OWNER_WALLET_ADDRESS",
    keyFileName: "owner.local.json",
    needsFunding: true,
    purpose: "Human principal who verifies once on Testnet and updates policies.",
  },
  {
    role: "Agent",
    envAddressKey: "AGENT_WALLET_ADDRESS",
    keyFileName: "agent.local.json",
    needsFunding: true,
    purpose: "Autonomous agent registered in CIS-8004 initiating x402 payments.",
  },
  {
    role: "Sponsor/Relayer",
    envAddressKey: "SPONSOR_WALLET_ADDRESS",
    keyFileName: "sponsor.local.json",
    needsFunding: true,
    purpose: "Covers Concordium Testnet gas fees so end users pay $0 gas.",
  },
  {
    role: "Verified Vendor",
    envAddressKey: "VERIFIED_VENDOR_ADDRESS",
    keyFileName: "verified-vendor.local.json",
    needsFunding: false,
    purpose: "Compliant counterparty with active Verified-by-Concordium badge.",
  },
  {
    role: "Unverified Vendor",
    envAddressKey: "UNVERIFIED_VENDOR_ADDRESS",
    keyFileName: "unverified-vendor.local.json",
    needsFunding: false,
    purpose: "Unverified counterparty used to demonstrate HumanLink blocking.",
  },
];

const DEFAULT_TESTNET_RPC = "grpc.testnet.concordium.com:20000";
const LOCAL_WALLET_DIR = join(process.cwd(), ".local-wallets");

function assertTestnetMode(): void {
  const network = (process.env.CONCORDIUM_NETWORK ?? "testnet").toLowerCase();
  if (network !== "testnet") {
    throw new Error(
      `CONCORDIUM_NETWORK must be "testnet" for this hackathon. Received: "${network}".`
    );
  }
}

function parseRpcEndpoint(raw: string | undefined): { host: string; port: number } {
  const value = (raw && raw.trim()) || DEFAULT_TESTNET_RPC;
  const cleaned = value.replace(/^https?:\/\//, "");
  const [host, portStr] = cleaned.split(":");
  const port = portStr ? Number(portStr) : 20000;
  if (!host || Number.isNaN(port)) {
    throw new Error(`Invalid CONCORDIUM_RPC_URL: "${value}"`);
  }
  return { host, port };
}

function ensureLocalKeyRecord(config: RoleConfig): {
  record: LocalKeyRecord;
  createdNow: boolean;
} {
  if (!existsSync(LOCAL_WALLET_DIR)) {
    mkdirSync(LOCAL_WALLET_DIR, { recursive: true });
  }
  const filePath = join(LOCAL_WALLET_DIR, config.keyFileName);
  if (existsSync(filePath)) {
    const existing = JSON.parse(readFileSync(filePath, "utf8")) as LocalKeyRecord;
    return { record: existing, createdNow: false };
  }

  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const publicKeyHex = publicKey.export({ type: "spki", format: "der" }).toString("hex");
  const privateKeyHex = privateKey.export({ type: "pkcs8", format: "der" }).toString("hex");

  const record: LocalKeyRecord = {
    role: config.role,
    publicKeyHex,
    privateKeyHex,
    createdAt: new Date().toISOString(),
    note: "Local Ed25519 keypair (gitignored). Never commit privateKeyHex.",
  };

  writeFileSync(filePath, JSON.stringify(record, null, 2), { mode: 0o600 });
  return { record, createdNow: true };
}

function formatCcd(microCcd: bigint): string {
  const whole = microCcd / 1_000_000n;
  const frac = (microCcd % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac} CCD` : `${whole} CCD`;
}

async function main(): Promise<void> {
  assertTestnetMode();
  const { host, port } = parseRpcEndpoint(process.env.CONCORDIUM_RPC_URL);

  console.log("=== HumanLink: Concordium Testnet Wallet & Faucet Check ===");
  console.log(`Network : testnet`);
  console.log(`gRPC    : ${host}:${port}`);

  const client = new ConcordiumGRPCNodeClient(host, port, credentials.createSsl());

  let consensusOk = false;
  try {
    const consensus = await client.getConsensusStatus();
    consensusOk = true;
    console.log(
      `Status  : Connected (Best block height: ${consensus.bestBlockHeight.toString()})\n`
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.log(`Status  : Offline / unreachable (${message})`);
    console.log("          Continuing with local key generation & config check.\n");
  }

  const walletsNeedingFaucet: Array<{ role: WalletRole; address?: string; envKey: string }> = [];

  for (const cfg of ROLES) {
    const { record, createdNow } = ensureLocalKeyRecord(cfg);
    const configuredAddress = process.env[cfg.envAddressKey]?.trim();
    const keyStatus = createdNow ? "generated local keypair" : "loaded local keypair";

    if (!configuredAddress) {
      console.log(`[${cfg.role}]`);
      console.log(`  Address : NOT SET (${cfg.envAddressKey} is empty in .env)`);
      console.log(`  Keys    : ${keyStatus} in .local-wallets/${cfg.keyFileName} (pub: ${record.publicKeyHex.slice(0, 16)}...)`);
      console.log(`  Purpose : ${cfg.purpose}\n`);
      if (cfg.needsFunding) {
        walletsNeedingFaucet.push({ role: cfg.role, envKey: cfg.envAddressKey });
      }
      continue;
    }

    let validAddress: AccountAddress.Type;
    try {
      validAddress = AccountAddress.fromBase58(configuredAddress);
    } catch {
      console.log(`[${cfg.role}]`);
      console.log(`  Address : INVALID Base58 (${configuredAddress})`);
      console.log(`  Keys    : ${keyStatus}\n`);
      if (cfg.needsFunding) {
        walletsNeedingFaucet.push({ role: cfg.role, envKey: cfg.envAddressKey });
      }
      continue;
    }

    if (!consensusOk) {
      console.log(`[${cfg.role}]`);
      console.log(`  Address : ${validAddress.address}`);
      console.log(`  Balance : UNKNOWN (Testnet gRPC unreachable)`);
      console.log(`  Keys    : ${keyStatus}\n`);
      continue;
    }

    try {
      const info = await client.getAccountInfo(validAddress);
      const microCcd = info.accountAmount.microCcdAmount;
      const isEmpty = microCcd === 0n;
      console.log(`[${cfg.role}]`);
      console.log(`  Address : ${validAddress.address}`);
      console.log(`  Balance : ${formatCcd(microCcd)}${isEmpty ? " [EMPTY]" : " [FUNDED]"}`);
      console.log(`  Nonce   : ${info.accountNonce.value.toString()}`);
      console.log(`  Explorer: https://ccdexplorer.io/testnet/account/${validAddress.address}\n`);

      if (isEmpty && cfg.needsFunding) {
        walletsNeedingFaucet.push({
          role: cfg.role,
          address: validAddress.address,
          envKey: cfg.envAddressKey,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.log(`[${cfg.role}]`);
      console.log(`  Address : ${validAddress.address}`);
      console.log(`  Status  : Not found on Testnet (${message})\n`);
      if (cfg.needsFunding) {
        walletsNeedingFaucet.push({
          role: cfg.role,
          address: validAddress.address,
          envKey: cfg.envAddressKey,
        });
      }
    }
  }

  if (walletsNeedingFaucet.length > 0) {
    console.log("=== Action Required: Fund Testnet Wallets ===");
    console.log(
      "Concordium accounts require on-chain identity-backed creation via Concordium Wallet (Testnet)."
    );
    console.log("1. Create/open your Testnet accounts in Concordium Wallet (Testnet mode).");
    console.log(
      "2. Request free Test CCD from the official faucet:\n   https://docs.concordium.com/en/mainnet/tutorials/plt/request-ccd.html"
    );
    console.log("3. Copy each Testnet address into your .env file (never commit .env):");
    for (const item of walletsNeedingFaucet) {
      console.log(
        `   - ${item.role}: ${item.envKey}=${item.address ?? "<paste_testnet_address>"}`
      );
    }
    console.log("4. Re-run `npm run setup:testnet` to verify all Testnet balances.\n");
  } else {
    console.log("All required Testnet wallets are configured and funded!");
  }
}

main().catch((error) => {
  console.error("setup-testnet failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
