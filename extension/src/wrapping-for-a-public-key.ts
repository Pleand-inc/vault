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

export interface UseOfAWrapping {
  name: string;
  boundTo: string[];
}

interface SharedBetween {
  privateKey: string;
  publicKeyOfThePeer: Bytes;
  salt: Bytes;
  name: string;
}

export interface SealForAPublicKey {
  saltUnder: (publicKeyOfTheSeal: Bytes) => Bytes;
  name: string;
  bound: Bytes;
}

async function keySharedBetween(between: SharedBetween) {
  return subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: between.salt,
      info: utf8(between.name),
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

export async function sealedForAPublicKey(
  publicKeyOfTheReader: Bytes,
  { saltUnder, name, bound }: SealForAPublicKey,
  plaintext: Bytes,
) {
  const usedOnce = await newKeyPairForEncryption();
  const publicKeyOfTheSeal = bytesStoredAs(usedOnce.publicKey);
  const layout = await laidOut(
    await keySharedBetween({
      privateKey: usedOnce.privateKey,
      publicKeyOfThePeer: publicKeyOfTheReader,
      salt: saltUnder(publicKeyOfTheSeal),
      name,
    }),
    plaintext,
    bound,
  );
  return joined(
    layout.slice(0, bytesOfTheVersion),
    publicKeyOfTheSeal,
    layout.slice(bytesOfTheVersion),
  );
}

export async function wrappedForAPublicKey(
  encryptionPublicKey: string,
  use: UseOfAWrapping,
  key: Bytes,
) {
  const ofTheReader = bytesStoredAs(encryptionPublicKey);
  return sealedForAPublicKey(
    ofTheReader,
    {
      saltUnder: (ofTheWrapping) => joined(ofTheWrapping, ofTheReader),
      name: use.name,
      bound: bytesBoundTo(use),
    },
    key,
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
      await keySharedBetween({
        privateKey: encryption.privateKey,
        publicKeyOfThePeer: ofTheWrapping,
        salt: joined(ofTheWrapping, bytesStoredAs(encryption.publicKey)),
        name: use.name,
      }),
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
