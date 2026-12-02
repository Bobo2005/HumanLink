import {
  AccountAddress,
  AccountTransaction,
  AccountTransactionType,
  DataBlob,
  RegisterDataPayload,
  TransactionExpiry,
  TransactionHash,
  signTransaction,
} from "@concordium/web-sdk";
import { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";
import { createTestnetClient } from "@humanlink/concordium";
import { Receipt, ReceiptOutcome, ReceiptSchema } from "@humanlink/shared";
import { resolveSponsorSigner } from "./signer.js";
import { executeSponsoredX402Payment } from "./x402.js";

const MAX_CONCORDIUM_MEMO_BYTES = 256;

export interface CompactOnChainMemo {
  hl: 1;
  ag: string;
  ah: string;
  pv: number;
  ph: string;
  cb: string;
  zkp: 0 | 1;
  amt: number;
  sp: 0 | 1;
  out: ReceiptOutcome;
  ts: number;
}

export interface WriteReceiptInput {
  receiptId?: string;
  agentId: string;
  actionHash: string;
  policyVersion: number;
  policyHash: string;
  counterpartyBadgeId: string;
  zkpVerified: boolean;
  amountCcd: number;
  sponsoredTx: boolean;
  outcome: ReceiptOutcome;
  timestamp?: string;
  payeeAddress?: string;
  client?: ConcordiumGRPCNodeClient;
}

export interface ReadReceiptResult {
  finalized: boolean;
  blockHash: string;
  txHash: string;
  transactionType: string;
  payload: CompactOnChainMemo;
  explorerUrl: string;
}

function compactHash(sha256Prefixed: string): string {
  const raw = sha256Prefixed.replace(/^sha256:/, "");
  return raw.slice(0, 24);
}

/**
 * Encodes a HumanLink receipt into a compact <= 256-byte JSON object
 * suitable for Concordium TransferWithMemo or RegisterData.
 */
export function encodeCompactReceiptMemo(input: {
  agentId: string;
  actionHash: string;
  policyVersion: number;
  policyHash: string;
  counterpartyBadgeId: string;
  zkpVerified: boolean;
  amountCcd: number;
  sponsoredTx: boolean;
  outcome: ReceiptOutcome;
  timestamp: string;
}): CompactOnChainMemo {
  const epochSec = Math.floor(Date.parse(input.timestamp) / 1000);
  const memo: CompactOnChainMemo = {
    hl: 1,
    ag: input.agentId.slice(0, 24),
    ah: compactHash(input.actionHash),
    pv: input.policyVersion,
    ph: compactHash(input.policyHash),
    cb: input.counterpartyBadgeId.slice(0, 28),
    zkp: input.zkpVerified ? 1 : 0,
    amt: Number(input.amountCcd.toFixed(4)),
    sp: input.sponsoredTx ? 1 : 0,
    out: input.outcome,
    ts: epochSec,
  };

  const byteLen = Buffer.byteLength(JSON.stringify(memo), "utf8");
  if (byteLen > MAX_CONCORDIUM_MEMO_BYTES) {
    throw new Error(
      `Compact receipt memo exceeded ${MAX_CONCORDIUM_MEMO_BYTES} bytes (${byteLen} bytes).`
    );
  }
  return memo;
}

export function decodeCompactReceiptMemo(hexStr: string): CompactOnChainMemo {
  const cleanHex = hexStr.replace(/^0x/, "");
  const jsonText = Buffer.from(cleanHex, "hex").toString("utf8");
  const parsed = JSON.parse(jsonText) as CompactOnChainMemo;
  if (parsed.hl !== 1 || typeof parsed.pv !== "number" || !parsed.out) {
    throw new Error("Decoded memo is not a valid HumanLink v1 receipt.");
  }
  return parsed;
}

/**
 * Writes a compact receipt to Concordium Testnet:
 * - ALLOWED with payeeAddress & amountCcd > 0: atomic TransferWithMemo (sponsored x402 payment + receipt)
 * - BLOCKED or standalone audit event: RegisterData signed by Sponsor wallet ($0 user gas)
 */
export async function writeOnChainReceipt(input: WriteReceiptInput): Promise<{
  receipt: Receipt;
  txHash: string;
  explorerUrl: string;
  onChainBytes: number;
}> {
  const timestamp = input.timestamp ?? new Date().toISOString();
  const compactMemo = encodeCompactReceiptMemo({
    agentId: input.agentId,
    actionHash: input.actionHash,
    policyVersion: input.policyVersion,
    policyHash: input.policyHash,
    counterpartyBadgeId: input.counterpartyBadgeId,
    zkpVerified: input.zkpVerified,
    amountCcd: input.amountCcd,
    sponsoredTx: input.sponsoredTx,
    outcome: input.outcome,
    timestamp,
  });

  const memoJsonStr = JSON.stringify(compactMemo);
  const onChainBytes = Buffer.byteLength(memoJsonStr, "utf8");
  const client = input.client ?? createTestnetClient();

  let txHash: string;
  let explorerUrl: string;

  if (input.outcome === "ALLOWED" && input.payeeAddress && input.amountCcd > 0) {
    const paymentResult = await executeSponsoredX402Payment({
      payeeAddress: input.payeeAddress,
      amountCcd: input.amountCcd,
      memoJson: compactMemo as unknown as Record<string, unknown>,
      client,
    });
    txHash = paymentResult.txHash;
    explorerUrl = paymentResult.explorerUrl;
  } else {
    const sponsorAddressStr = process.env.SPONSOR_WALLET_ADDRESS?.trim();
    const sponsorSecret = process.env.SPONSOR_WALLET_PRIVATE_KEY?.trim();
    if (!sponsorAddressStr || !sponsorSecret) {
      throw new Error("Missing SPONSOR_WALLET_ADDRESS or SPONSOR_WALLET_PRIVATE_KEY.");
    }

    const sender = AccountAddress.fromBase58(sponsorAddressStr);
    const signer = await resolveSponsorSigner(client, sponsorAddressStr, sponsorSecret);
    const { nonce } = await client.getNextAccountNonce(sender);
    const dataBytes = new TextEncoder().encode(memoJsonStr);

    const payload: RegisterDataPayload = {
      data: new DataBlob(dataBytes.buffer),
    };

    const transaction: AccountTransaction = {
      header: {
        sender,
        nonce,
        expiry: TransactionExpiry.futureMinutes(10),
      },
      type: AccountTransactionType.RegisterData,
      payload,
    };

    const signature = await signTransaction(transaction, signer);
    const txHashObj = await client.sendAccountTransaction(transaction, signature);
    await client.waitForTransactionFinalization(txHashObj, 60_000);

    txHash = txHashObj.toString();
    explorerUrl = `https://ccdexplorer.io/testnet/transaction/${txHash}`;
  }

  const receipt = ReceiptSchema.parse({
    receiptId: input.receiptId ?? `rcpt_${txHash.slice(0, 12)}`,
    agentId: input.agentId,
    actionHash: input.actionHash,
    policyVersion: input.policyVersion,
    policyHash: input.policyHash,
    counterpartyBadgeId: input.counterpartyBadgeId,
    zkpVerified: input.zkpVerified,
    amountCcd: input.amountCcd,
    sponsoredTx: input.sponsoredTx,
    outcome: input.outcome,
    txHash,
    explorerUrl,
    timestamp,
  });

  return { receipt, txHash, explorerUrl, onChainBytes };
}

/**
 * Reads back and decodes a finalized HumanLink receipt directly from Concordium Testnet.
 */
export async function readOnChainReceipt(
  txHash: string,
  client?: ConcordiumGRPCNodeClient
): Promise<ReadReceiptResult> {
  const grpc = client ?? createTestnetClient();
  const status = await grpc.getBlockItemStatus(TransactionHash.fromHexString(txHash));

  if (status.status !== "finalized") {
    throw new Error(`Transaction ${txHash} is not finalized (status: ${status.status}).`);
  }

  const summary = status.outcome.summary as unknown as Record<string, unknown>;
  const txType = String(summary.transactionType ?? "");
  let hexPayload: string | undefined;

  if (txType === "transferWithMemo") {
    const memoObj = summary.memo as { memo?: string } | undefined;
    hexPayload = memoObj?.memo;
  } else if (txType === "dataRegistered") {
    const dataObj = summary.dataRegistered as { data?: string } | string | undefined;
    hexPayload = typeof dataObj === "string" ? dataObj : dataObj?.data;
  }

  if (!hexPayload) {
    throw new Error(
      `No HumanLink memo/data found in transaction ${txHash} (type: ${txType}).`
    );
  }

  const payload = decodeCompactReceiptMemo(hexPayload);
  return {
    finalized: true,
    blockHash: status.outcome.blockHash.toString(),
    txHash,
    transactionType: txType,
    payload,
    explorerUrl: `https://ccdexplorer.io/testnet/transaction/${txHash}`,
  };
}
