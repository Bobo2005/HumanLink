import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import {
  AccountAddress,
  AccountTransactionSignature,
  verifyMessageSignature,
} from "@concordium/web-sdk";
import { createTestnetClient } from "@humanlink/concordium";

export interface AuthChallenge {
  nonce: string;
  accountAddress: string;
  message: string;
  expiresAt: string;
}

export interface WalletSessionPayload {
  sub: string;
  network: "concordium-testnet";
  iat: number;
  exp: number;
}

export type VerifyWalletSignatureFn = (input: {
  accountAddress: string;
  message: string;
  signature: AccountTransactionSignature;
}) => Promise<boolean>;

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const SESSION_TTL_SECONDS = 24 * 60 * 60;

export async function defaultVerifyWalletSignature(input: {
  accountAddress: string;
  message: string;
  signature: AccountTransactionSignature;
}): Promise<boolean> {
  const addr = AccountAddress.fromBase58(input.accountAddress);
  const client = createTestnetClient();
  const accountInfo = await client.getAccountInfo(addr);
  return verifyMessageSignature(input.message, input.signature, accountInfo);
}

export class WalletAuthManager {
  private readonly challenges = new Map<
    string,
    { accountAddress: string; message: string; expiresAtMs: number }
  >();
  private readonly secret: string;
  private readonly verifySig: VerifyWalletSignatureFn;

  constructor(options?: { secret?: string; verifyWalletSignature?: VerifyWalletSignatureFn }) {
    this.secret =
      options?.secret?.trim() ||
      process.env.AUTH_SESSION_SECRET?.trim() ||
      randomBytes(32).toString("hex");
    this.verifySig = options?.verifyWalletSignature ?? defaultVerifyWalletSignature;
  }

  createChallenge(accountAddress: string): AuthChallenge {
    const cleanAddress = accountAddress.trim();
    // Validate Concordium base58 address format
    AccountAddress.fromBase58(cleanAddress);

    this.pruneExpired();
    const nonce = randomBytes(16).toString("hex");
    const issuedAt = new Date().toISOString();
    const expiresAtMs = Date.now() + CHALLENGE_TTL_MS;
    const message = [
      "Sign in to HumanLink (Concordium Testnet)",
      `Account: ${cleanAddress}`,
      `Nonce: ${nonce}`,
      `Issued: ${issuedAt}`,
    ].join("\n");

    this.challenges.set(nonce, {
      accountAddress: cleanAddress,
      message,
      expiresAtMs,
    });

    return {
      nonce,
      accountAddress: cleanAddress,
      message,
      expiresAt: new Date(expiresAtMs).toISOString(),
    };
  }

  async verifyChallengeAndIssueToken(input: {
    accountAddress: string;
    nonce: string;
    signature: AccountTransactionSignature;
  }): Promise<{ token: string; accountAddress: string; network: "concordium-testnet"; expiresAt: string }> {
    this.pruneExpired();
    const entry = this.challenges.get(input.nonce);
    if (!entry) {
      throw new Error("Sign-in challenge expired or not found. Please try signing in again.");
    }
    if (entry.accountAddress !== input.accountAddress.trim()) {
      throw new Error("Wallet address does not match the sign-in challenge.");
    }
    // Single-use nonce
    this.challenges.delete(input.nonce);

    const valid = await this.verifySig({
      accountAddress: entry.accountAddress,
      message: entry.message,
      signature: input.signature,
    });

    if (!valid) {
      throw new Error("Concordium wallet signature verification failed.");
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const expSec = nowSec + SESSION_TTL_SECONDS;
    const payload: WalletSessionPayload = {
      sub: entry.accountAddress,
      network: "concordium-testnet",
      iat: nowSec,
      exp: expSec,
    };

    const token = this.signToken(payload);
    return {
      token,
      accountAddress: entry.accountAddress,
      network: "concordium-testnet",
      expiresAt: new Date(expSec * 1000).toISOString(),
    };
  }

  verifySessionToken(token?: string): WalletSessionPayload | null {
    if (!token || !token.includes(".")) return null;
    const [encodedPayload, encodedSig] = token.split(".");
    if (!encodedPayload || !encodedSig) return null;

    const expectedSig = createHmac("sha256", this.secret)
      .update(encodedPayload)
      .digest("base64url");

    const a = Buffer.from(encodedSig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return null;
    }

    try {
      const payload = JSON.parse(
        Buffer.from(encodedPayload, "base64url").toString("utf8")
      ) as WalletSessionPayload;
      if (!payload?.sub || typeof payload.exp !== "number") return null;
      if (payload.exp <= Math.floor(Date.now() / 1000)) return null;
      return payload;
    } catch {
      return null;
    }
  }

  private signToken(payload: WalletSessionPayload): string {
    const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
    const sig = createHmac("sha256", this.secret)
      .update(encodedPayload)
      .digest("base64url");
    return `${encodedPayload}.${sig}`;
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [nonce, item] of this.challenges.entries()) {
      if (item.expiresAtMs <= now) {
        this.challenges.delete(nonce);
      }
    }
  }
}
