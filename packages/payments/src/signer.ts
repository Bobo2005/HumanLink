import {
  AccountAddress,
  AccountSigner,
  ConcordiumHdWallet,
  buildAccountSigner,
} from "@concordium/web-sdk";
import { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";

/**
 * Extracts the primary Ed25519 verifyKey hex string from on-chain AccountInfo.
 */
function extractVerifyKeyHex(accountInfo: Awaited<ReturnType<ConcordiumGRPCNodeClient["getAccountInfo"]>>): string | undefined {
  const credentials = accountInfo.accountCredentials;
  const firstCred = credentials[0];
  if (!firstCred || !("value" in firstCred)) {
    return undefined;
  }
  const contents = firstCred.value.contents;
  if (!("credentialPublicKeys" in contents)) {
    return undefined;
  }
  const key0 = contents.credentialPublicKeys.keys[0];
  return key0?.verifyKey?.toLowerCase();
}

/**
 * Resolves an AccountSigner from either a hex private key or a 24-word Concordium seed phrase.
 * When given a seed phrase, automatically matches the derived public key against the on-chain account.
 */
export async function resolveSponsorSigner(
  client: ConcordiumGRPCNodeClient,
  sponsorAddress: string,
  secretOrSeedPhrase: string
): Promise<AccountSigner> {
  const trimmed = secretOrSeedPhrase.trim().replace(/^["']|["']$/g, "");
  if (!trimmed) {
    throw new Error("SPONSOR_WALLET_PRIVATE_KEY is empty.");
  }

  // Hex private key path (64 or 128 hex chars)
  if (!trimmed.includes(" ")) {
    return buildAccountSigner(trimmed);
  }

  // 24-word seed phrase path via ConcordiumHdWallet
  const accountInfo = await client.getAccountInfo(AccountAddress.fromBase58(sponsorAddress));
  const targetVerifyKey = extractVerifyKeyHex(accountInfo);
  if (!targetVerifyKey) {
    throw new Error(`Could not read on-chain credential verifyKey for ${sponsorAddress}.`);
  }

  const wallet = ConcordiumHdWallet.fromSeedPhrase(trimmed, "Testnet");

  for (let idpIndex = 0; idpIndex <= 4; idpIndex++) {
    for (let idIndex = 0; idIndex <= 4; idIndex++) {
      for (let credCounter = 0; credCounter <= 15; credCounter++) {
        const derivedPub = wallet
          .getAccountPublicKey(idpIndex, idIndex, credCounter)
          .toString("hex")
          .toLowerCase();
        if (derivedPub === targetVerifyKey) {
          const signingKeyHex = wallet
            .getAccountSigningKey(idpIndex, idIndex, credCounter)
            .toString("hex");
          return buildAccountSigner(signingKeyHex);
        }
      }
    }
  }

  throw new Error(
    `Seed phrase in SPONSOR_WALLET_PRIVATE_KEY did not match on-chain key for ${sponsorAddress}.`
  );
}
