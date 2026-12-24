import type { PublicKeysOfADevice } from "chrome-vault/src/account-keys";
import { base64UrlOf, bytesOfBase64Url } from "chrome-vault/src/base64url";
import type { Bytes } from "chrome-vault/src/crypto";

const subtle = globalThis.crypto.subtle;
const curve = "P-256";

export interface StoredKeyPair {
  publicKey: string;
  privateKey: string;
}

export interface KeyPairsOfADevice {
  signature: StoredKeyPair;
  encryption: StoredKeyPair;
}

async function stored(pair: CryptoKeyPair) {
  return {
    publicKey: base64UrlOf(
      new Uint8Array(await subtle.exportKey("raw", pair.publicKey)),
    ),
    privateKey: base64UrlOf(
      new Uint8Array(await subtle.exportKey("pkcs8", pair.privateKey)),
    ),
  } satisfies StoredKeyPair;
}

export const newKeyPairForEncryption = async () =>
  stored(
    await subtle.generateKey({ name: "ECDH", namedCurve: curve }, true, [
      "deriveBits",
    ]),
  );

export async function newKeyPairs() {
  return {
    signature: await stored(
      await subtle.generateKey({ name: "ECDSA", namedCurve: curve }, true, [
        "sign",
        "verify",
      ]),
    ),
    encryption: await newKeyPairForEncryption(),
  } satisfies KeyPairsOfADevice;
}

export function bytesStoredAs(text: string) {
  const bytes = bytesOfBase64Url(text);
  if (bytes === null) throw new Error("a stored key is not base64url");
  return bytes;
}

export const publicKeysOf = (pairs: KeyPairsOfADevice) =>
  ({
    encryption: bytesStoredAs(pairs.encryption.publicKey),
    signature: bytesStoredAs(pairs.signature.publicKey),
  }) satisfies PublicKeysOfADevice;

export async function signatureBy(pairs: KeyPairsOfADevice, text: string) {
  const key = await subtle.importKey(
    "pkcs8",
    bytesStoredAs(pairs.signature.privateKey),
    { name: "ECDSA", namedCurve: curve },
    false,
    ["sign"],
  );
  return new Uint8Array(
    await subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      new TextEncoder().encode(text),
    ),
  );
}

export async function isSignedUnder(
  signaturePublicKey: string,
  signature: string,
  text: string,
) {
  try {
    return await subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      await subtle.importKey(
        "raw",
        bytesStoredAs(signaturePublicKey),
        { name: "ECDSA", namedCurve: curve },
        false,
        ["verify"],
      ),
      bytesStoredAs(signature),
      new TextEncoder().encode(text),
    );
  } catch {
    return false;
  }
}

export async function secretSharedBy(
  encryptionPrivateKey: string,
  encryptionPublicKey: Bytes,
) {
  const algorithm = { name: "ECDH", namedCurve: curve };
  return new Uint8Array(
    await subtle.deriveBits(
      {
        name: "ECDH",
        public: await subtle.importKey(
          "raw",
          encryptionPublicKey,
          algorithm,
          false,
          [],
        ),
      },
      await subtle.importKey(
        "pkcs8",
        bytesStoredAs(encryptionPrivateKey),
        algorithm,
        false,
        ["deriveBits"],
      ),
      256,
    ),
  );
}
