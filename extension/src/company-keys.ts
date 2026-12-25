import { base64UrlOf, joined } from "chrome-vault/src/base64url";
import { digestOfBytes } from "chrome-vault/src/company-signatures";
import type {
  PartyOfACompany,
  PublicKeysInText,
} from "chrome-vault/src/company-signatures";
import { formatRecoveryKey, randomBytes } from "chrome-vault/src/crypto";
import { bytesStoredAs } from "chrome-vault/src/device-keys";
import type { StoredKeyPair } from "chrome-vault/src/device-keys";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import type { Generation } from "chrome-vault/src/kinds-of-numbers";
import {
  openedByAKeyPair,
  wrappedForAPublicKey,
} from "chrome-vault/src/wrapping-for-a-public-key";
import type { UseOfAWrapping } from "chrome-vault/src/wrapping-for-a-public-key";
import { plain } from "code-checks/values/kind";

const utf8 = (text: string) => new TextEncoder().encode(text);

const nameOfTheKeyThatWraps = "pleand-vault/company/key/v1";
const nameOfAFingerprint = "pleand-vault/company/fingerprint/v1";
const bytesOfAFingerprint = 10;
const bytesOfAKeyOfACompany = countOfBytes.of(32);

export interface PlaceOfAKey extends PartyOfACompany {
  company: string;
  generation: Generation;
}

export const newKeyOfACompany = () =>
  base64UrlOf(randomBytes(bytesOfAKeyOfACompany));

const useAt = ({ company, generation, person, device }: PlaceOfAKey) =>
  ({
    name: nameOfTheKeyThatWraps,
    boundTo: [company, String(plain(generation)), person, device],
  }) satisfies UseOfAWrapping;

export async function keyWrappedFor(
  encryptionPublicKey: string,
  place: PlaceOfAKey,
  key: string,
) {
  return base64UrlOf(
    await wrappedForAPublicKey(
      encryptionPublicKey,
      useAt(place),
      bytesStoredAs(key),
    ),
  );
}

export async function keyIn(
  wrappedKey: string,
  place: PlaceOfAKey,
  encryption: StoredKeyPair,
) {
  const opened = await openedByAKeyPair(
    bytesStoredAs(wrappedKey),
    useAt(place),
    encryption,
  );
  return opened?.length === plain(bytesOfAKeyOfACompany)
    ? base64UrlOf(opened)
    : null;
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
