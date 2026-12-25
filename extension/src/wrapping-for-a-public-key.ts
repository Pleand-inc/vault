import {
  bytesOfAPublicKey,
  laidOut,
  openedLayout,
} from "chrome-vault/src/account-keys";
import { joined } from "chrome-vault/src/base64url";
import type { Bytes } from "chrome-vault/src/crypto";
import {
  bytesStoredAs,
  newKeyPairForEncryption,
  secretSharedBy,
} from "chrome-vault/src/device-keys";
import type { StoredKeyPair } from "chrome-vault/src/device-keys";

const subtle = globalThis.crypto.subtle;
const utf8 = (text: string) => new TextEncoder().encode(text);

const bytesOfTheVersion = 1;

interface PublicKeysOfAWrapping {
  ofTheWrapping: Bytes;
  ofTheReader: Bytes;
}

export interface UseOfAWrapping {
  name: string;
  boundTo: string[];
}

interface SharedBetween extends PublicKeysOfAWrapping {
  privateKey: string;
  publicKeyOfThePeer: Bytes;
}

async function keyThatWraps(between: SharedBetween, name: string) {
  return subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: joined(between.ofTheWrapping, between.ofTheReader),
      info: utf8(name),
    },
    await subtle.importKey(
      "raw",
      await secretSharedBy(between.privateKey, between.publicKeyOfThePeer),
      "HKDF",
      false,
      ["deriveKey"],
    ),
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

const bytesBoundTo = ({ name, boundTo }: UseOfAWrapping) =>
  utf8([name, ...boundTo].join("\n"));

export async function wrappedForAPublicKey(
  encryptionPublicKey: string,
  use: UseOfAWrapping,
  key: Bytes,
) {
  const usedOnce = await newKeyPairForEncryption();
  const ofTheWrapping = bytesStoredAs(usedOnce.publicKey);
  const ofTheReader = bytesStoredAs(encryptionPublicKey);
  const layout = await laidOut(
    await keyThatWraps(
      {
        privateKey: usedOnce.privateKey,
        publicKeyOfThePeer: ofTheReader,
        ofTheWrapping,
        ofTheReader,
      },
      use.name,
    ),
    key,
    bytesBoundTo(use),
  );
  return joined(
    layout.slice(0, bytesOfTheVersion),
    ofTheWrapping,
    layout.slice(bytesOfTheVersion),
  );
}

export async function openedByAKeyPair(
  wrapped: Bytes,
  use: UseOfAWrapping,
  encryption: StoredKeyPair,
) {
  const endOfThePublicKey = bytesOfTheVersion + bytesOfAPublicKey;
  const ofTheWrapping = wrapped.slice(bytesOfTheVersion, endOfThePublicKey);
  try {
    return await openedLayout(
      await keyThatWraps(
        {
          privateKey: encryption.privateKey,
          publicKeyOfThePeer: ofTheWrapping,
          ofTheWrapping,
          ofTheReader: bytesStoredAs(encryption.publicKey),
        },
        use.name,
      ),
      joined(
        wrapped.slice(0, bytesOfTheVersion),
        wrapped.slice(endOfThePublicKey),
      ),
      bytesBoundTo(use),
    );
  } catch {
    return null;
  }
}
