import {
  bytesOfAPublicKey,
  laidOut,
  openedLayout,
} from "chrome-vault/src/account-keys";
import { base64UrlOf, joined } from "chrome-vault/src/base64url";
import { digestOfBytes } from "chrome-vault/src/company-signatures";
import type {
  PartyOfACompany,
  PublicKeysInText,
} from "chrome-vault/src/company-signatures";
import { formatRecoveryKey, randomBytes } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import {
  bytesStoredAs,
  newKeyPairForEncryption,
  secretSharedBy,
} from "chrome-vault/src/device-keys";
import type { StoredKeyPair } from "chrome-vault/src/device-keys";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import type { Generation } from "chrome-vault/src/kinds-of-numbers";
import { plain } from "code-checks/values/kind";

const subtle = globalThis.crypto.subtle;
const utf8 = (text: string) => new TextEncoder().encode(text);

const nameOfTheKeyThatWraps = "pleand-vault/company/key/v1";
const nameOfAFingerprint = "pleand-vault/company/fingerprint/v1";
const bytesOfAFingerprint = 10;
const bytesOfAKeyOfACompany = countOfBytes.of(32);
const bytesOfTheVersion = 1;

export interface PlaceOfAKey extends PartyOfACompany {
  company: string;
  generation: Generation;
}

interface PublicKeysOfAWrapping {
  ofTheWrapping: Bytes;
  ofTheDevice: Bytes;
}

export const newKeyOfACompany = () =>
  base64UrlOf(randomBytes(bytesOfAKeyOfACompany));

async function keyThatWraps(
  privateKey: string,
  sharedWith: Bytes,
  { ofTheWrapping, ofTheDevice }: PublicKeysOfAWrapping,
) {
  return subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: joined(ofTheWrapping, ofTheDevice),
      info: utf8(nameOfTheKeyThatWraps),
    },
    await subtle.importKey(
      "raw",
      await secretSharedBy(privateKey, sharedWith),
      "HKDF",
      false,
      ["deriveKey"],
    ),
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

const boundTo = ({ company, generation, person, device }: PlaceOfAKey) =>
  utf8(
    [
      nameOfTheKeyThatWraps,
      company,
      String(plain(generation)),
      person,
      device,
    ].join("\n"),
  );

export async function keyWrappedFor(
  encryptionPublicKey: string,
  place: PlaceOfAKey,
  key: string,
) {
  const usedOnce = await newKeyPairForEncryption();
  const ofTheWrapping = bytesStoredAs(usedOnce.publicKey);
  const ofTheDevice = bytesStoredAs(encryptionPublicKey);
  const layout = await laidOut(
    await keyThatWraps(usedOnce.privateKey, ofTheDevice, {
      ofTheWrapping,
      ofTheDevice,
    }),
    bytesStoredAs(key),
    boundTo(place),
  );
  return base64UrlOf(
    joined(
      layout.slice(0, bytesOfTheVersion),
      ofTheWrapping,
      layout.slice(bytesOfTheVersion),
    ),
  );
}

export async function keyIn(
  wrappedKey: string,
  place: PlaceOfAKey,
  encryption: StoredKeyPair,
) {
  const bytes = bytesStoredAs(wrappedKey);
  const endOfThePublicKey = bytesOfTheVersion + bytesOfAPublicKey;
  const ofTheWrapping = bytes.slice(bytesOfTheVersion, endOfThePublicKey);
  try {
    const opened = await openedLayout(
      await keyThatWraps(encryption.privateKey, ofTheWrapping, {
        ofTheWrapping,
        ofTheDevice: bytesStoredAs(encryption.publicKey),
      }),
      joined(bytes.slice(0, bytesOfTheVersion), bytes.slice(endOfThePublicKey)),
      boundTo(place),
    );
    return opened?.length === plain(bytesOfAKeyOfACompany)
      ? base64UrlOf(opened)
      : null;
  } catch {
    return null;
  }
}

export async function fingerprintOf({
  encryptionPublicKey,
  signaturePublicKey,
}: PublicKeysInText) {
  const digest = await digestOfBytes(
    joined(
      utf8(`${nameOfAFingerprint}\n`),
      bytesStoredAs(encryptionPublicKey),
      bytesStoredAs(signaturePublicKey),
    ),
  );
  return formatRecoveryKey(digest.slice(0, bytesOfAFingerprint));
}
