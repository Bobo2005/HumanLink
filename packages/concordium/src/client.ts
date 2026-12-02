import { AccountAddress, ContractAddress } from "@concordium/web-sdk";
import { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";
import { credentials } from "@grpc/grpc-js";

export const DEFAULT_TESTNET_RPC = "grpc.testnet.concordium.com:20000";
export const DEFAULT_CIS8004_CONTRACT = "12802,0";
export const AGENT_REGISTRY_MCP_URL = "https://agent-registry-mcp.concordium.com/mcp";

export function assertTestnetNetwork(): void {
  const network = (process.env.CONCORDIUM_NETWORK ?? "testnet").toLowerCase();
  if (network !== "testnet") {
    throw new Error(
      `CONCORDIUM_NETWORK must be "testnet". Received "${network}".`
    );
  }
}

export function parseRpcEndpoint(raw?: string): { host: string; port: number } {
  const value = (raw && raw.trim()) || DEFAULT_TESTNET_RPC;
  const cleaned = value.replace(/^https?:\/\//, "");
  const [host, portStr] = cleaned.split(":");
  const port = portStr ? Number(portStr) : 20000;
  if (!host || Number.isNaN(port)) {
    throw new Error(`Invalid CONCORDIUM_RPC_URL: "${value}"`);
  }
  return { host, port };
}

export function createTestnetClient(rpcUrl?: string): ConcordiumGRPCNodeClient {
  assertTestnetNetwork();
  const { host, port } = parseRpcEndpoint(rpcUrl ?? process.env.CONCORDIUM_RPC_URL);
  return new ConcordiumGRPCNodeClient(host, port, credentials.createSsl());
}

export function parseContractAddress(raw?: string): ContractAddress.Type {
  const value = (raw && raw.trim()) || process.env.CIS8004_REGISTRY_CONTRACT || DEFAULT_CIS8004_CONTRACT;
  const cleaned = value.replace(/[<>]/g, "").trim();
  const [indexStr, subindexStr = "0"] = cleaned.split(",");
  const index = BigInt(indexStr.trim());
  const subindex = BigInt(subindexStr.trim());
  return ContractAddress.create(index, subindex);
}

export async function verifyTestnetAccount(
  client: ConcordiumGRPCNodeClient,
  base58Address: string
): Promise<{ address: string; balanceMicroCcd: bigint; nonce: bigint }> {
  const accountAddress = AccountAddress.fromBase58(base58Address);
  const info = await client.getAccountInfo(accountAddress);
  return {
    address: accountAddress.address,
    balanceMicroCcd: info.accountAmount.microCcdAmount,
    nonce: info.accountNonce.value,
  };
}
