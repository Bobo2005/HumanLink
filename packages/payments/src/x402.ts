import {
  AccountAddress,
  AccountTransaction,
  AccountTransactionType,
  CcdAmount,
  DataBlob,
  SimpleTransferPayload,
  SimpleTransferWithMemoPayload,
  TransactionExpiry,
  signTransaction,
} from "@concordium/web-sdk";
import { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";
import { createTestnetClient } from "@humanlink/concordium";
import { resolveSponsorSigner } from "./signer.js";

export interface SponsoredPaymentRequest {
  payeeAddress: string;
  amountCcd: number;
  memoJson?: Record<string, unknown>;
  sponsorAddress?: string;
  sponsorSecret?: string;
  client?: ConcordiumGRPCNodeClient;
}

export interface SponsoredPaymentResult {
  txHash: string;
  sponsoredTx: true;
  gasPaidByUser: 0;
  sponsorAddress: string;
  payeeAddress: string;
  amountCcd: number;
  blockHash: string;
  explorerUrl: string;
}

export interface X402PaymentChallenge {
  error: string;
  protocol: "x402";
  network: "concordium-testnet";
  payeeId: string;
  payeeAddress: string;
  amountCcd: number;
  currency: "CCD";
  memoRequired: boolean;
}

export interface X402HandshakeRequest {
  resourceUrl: string;
  memoJson?: Record<string, unknown>;
  sponsorAddress?: string;
  sponsorSecret?: string;
  client?: ConcordiumGRPCNodeClient;
  fetchImpl?: typeof fetch;
  executePayment?: (req: SponsoredPaymentRequest) => Promise<SponsoredPaymentResult>;
}

export interface X402HandshakeResult {
  resourceUrl: string;
  challengeStatus: 402;
  challenge: X402PaymentChallenge;
  payment: SponsoredPaymentResult;
  unlockedStatus: number;
  resource: unknown;
}

/**
 * Executes a Concordium Testnet x402 payment where the Sponsor wallet covers
 * the network gas fee so the end user/agent pays $0 gas.
 */
export async function executeSponsoredX402Payment(
  request: SponsoredPaymentRequest
): Promise<SponsoredPaymentResult> {
  if (request.amountCcd <= 0 || Number.isNaN(request.amountCcd)) {
    throw new Error(`Invalid payment amountCcd: ${request.amountCcd}`);
  }

  const sponsorAddressStr =
    request.sponsorAddress?.trim() || process.env.SPONSOR_WALLET_ADDRESS?.trim();
  const sponsorSecret =
    request.sponsorSecret?.trim() || process.env.SPONSOR_WALLET_PRIVATE_KEY?.trim();

  if (!sponsorAddressStr || !sponsorSecret) {
    throw new Error(
      "Missing SPONSOR_WALLET_ADDRESS or SPONSOR_WALLET_PRIVATE_KEY for sponsored payment."
    );
  }

  const client = request.client ?? createTestnetClient();
  const sender = AccountAddress.fromBase58(sponsorAddressStr);
  const toAddress = AccountAddress.fromBase58(request.payeeAddress);
  const microCcd = BigInt(Math.round(request.amountCcd * 1_000_000));
  const amount = CcdAmount.fromMicroCcd(microCcd);

  const signer = await resolveSponsorSigner(client, sponsorAddressStr, sponsorSecret);
  const { nonce } = await client.getNextAccountNonce(sender);
  const expiry = TransactionExpiry.futureMinutes(10);

  let transaction: AccountTransaction;
  if (request.memoJson) {
    const memoBytes = new TextEncoder().encode(JSON.stringify(request.memoJson));
    const payload: SimpleTransferWithMemoPayload = {
      amount,
      toAddress,
      memo: new DataBlob(memoBytes.buffer),
    };
    transaction = {
      header: {
        sender,
        nonce,
        expiry,
      },
      type: AccountTransactionType.TransferWithMemo,
      payload,
    };
  } else {
    const payload: SimpleTransferPayload = {
      amount,
      toAddress,
    };
    transaction = {
      header: {
        sender,
        nonce,
        expiry,
      },
      type: AccountTransactionType.Transfer,
      payload,
    };
  }

  const signature = await signTransaction(transaction, signer);
  const txHashObj = await client.sendAccountTransaction(transaction, signature);
  const finalized = await client.waitForTransactionFinalization(txHashObj, 60_000);

  const txHash = txHashObj.toString();
  return {
    txHash,
    sponsoredTx: true,
    gasPaidByUser: 0,
    sponsorAddress: sponsorAddressStr,
    payeeAddress: request.payeeAddress,
    amountCcd: request.amountCcd,
    blockHash: finalized.blockHash.toString(),
    explorerUrl: `https://ccdexplorer.io/testnet/transaction/${txHash}`,
  };
}

/**
 * Requests an x402-protected resource and parses the HTTP 402 Payment Required challenge.
 */
export async function requestX402Challenge(
  resourceUrl: string,
  fetchImpl: typeof fetch = fetch
): Promise<X402PaymentChallenge> {
  const res = await fetchImpl(resourceUrl, {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  if (res.status !== 402) {
    throw new Error(
      `Expected HTTP 402 Payment Required from ${resourceUrl}, received HTTP ${res.status}.`
    );
  }

  const body = (await res.json()) as Partial<X402PaymentChallenge>;
  if (
    body.protocol !== "x402" ||
    !body.payeeAddress ||
    typeof body.amountCcd !== "number" ||
    body.amountCcd <= 0
  ) {
    throw new Error(`Invalid x402 challenge payload returned by ${resourceUrl}.`);
  }

  return {
    error: body.error ?? "Payment Required",
    protocol: "x402",
    network: "concordium-testnet",
    payeeId: body.payeeId ?? "unknown-vendor",
    payeeAddress: body.payeeAddress,
    amountCcd: body.amountCcd,
    currency: "CCD",
    memoRequired: Boolean(body.memoRequired),
  };
}

/**
 * Redeems an x402-protected resource by presenting a finalized Concordium Testnet txHash.
 */
export async function redeemX402Resource(
  resourceUrl: string,
  txHash: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ status: number; resource: unknown }> {
  const res = await fetchImpl(resourceUrl, {
    method: "GET",
    headers: {
      Accept: "application/json",
      "X-PAYMENT-TX": txHash,
      "X-402-PAYMENT-PROOF": txHash,
    },
  });

  const resource = await res.json();
  if (!res.ok) {
    throw new Error(
      `x402 resource redemption failed at ${resourceUrl} (HTTP ${res.status}): ${JSON.stringify(resource)}`
    );
  }

  return { status: res.status, resource };
}

/**
 * Performs a full x402 HTTP 402 -> Sponsored Concordium Testnet Settlement -> HTTP 200 handshake.
 */
export async function executeX402Handshake(
  request: X402HandshakeRequest
): Promise<X402HandshakeResult> {
  const fetchImpl = request.fetchImpl ?? fetch;
  const challenge = await requestX402Challenge(request.resourceUrl, fetchImpl);

  const settle = request.executePayment ?? executeSponsoredX402Payment;
  const payment = await settle({
    payeeAddress: challenge.payeeAddress,
    amountCcd: challenge.amountCcd,
    memoJson: request.memoJson,
    sponsorAddress: request.sponsorAddress,
    sponsorSecret: request.sponsorSecret,
    client: request.client,
  });

  const redeemed = await redeemX402Resource(request.resourceUrl, payment.txHash, fetchImpl);

  return {
    resourceUrl: request.resourceUrl,
    challengeStatus: 402,
    challenge,
    payment,
    unlockedStatus: redeemed.status,
    resource: redeemed.resource,
  };
}
