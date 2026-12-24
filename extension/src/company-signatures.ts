import { base64UrlOf } from "chrome-vault/src/base64url";
import type { Bytes } from "chrome-vault/src/crypto";
import { bytesStoredAs, signatureBy } from "chrome-vault/src/device-keys";
import type { KeyPairsOfADevice } from "chrome-vault/src/device-keys";
import type { Generation } from "chrome-vault/src/kinds-of-numbers";
import { plain } from "code-checks/values/kind";

export interface PartyOfACompany {
  person: string;
  device: string;
}

export interface PublicKeysInText {
  encryptionPublicKey: string;
  signaturePublicKey: string;
}

export interface DeviceWithPublicKeys
  extends PartyOfACompany, PublicKeysInText {}

interface Enrollment {
  company: string;
  enrolled: DeviceWithPublicKeys;
  signer: PartyOfACompany;
}

interface Grant {
  company: string;
  grant: string;
  granted: DeviceWithPublicKeys;
  signer: PartyOfACompany;
}

interface WrappingOfAKey {
  company: string;
  generation: Generation;
  receiver: PartyOfACompany;
  writer: PartyOfACompany;
  wrappedKey: string;
}

const linesOf = (device: DeviceWithPublicKeys) => [
  device.person,
  device.device,
  device.encryptionPublicKey,
  device.signaturePublicKey,
];

export const digestOfBytes = async (bytes: Bytes) =>
  new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", bytes));

export const textOfAnEnrollment = ({ company, enrolled, signer }: Enrollment) =>
  [
    "pleand-vault/company/enrollment/v1",
    company,
    ...linesOf(enrolled),
    signer.person,
    signer.device,
  ].join("\n");

export const textOfAGrant = ({ company, grant, granted, signer }: Grant) =>
  [
    "pleand-vault/company/grant/v1",
    company,
    grant,
    ...linesOf(granted),
    signer.person,
    signer.device,
  ].join("\n");

export async function textOfAWrapping({
  company,
  generation,
  receiver,
  writer,
  wrappedKey,
}: WrappingOfAKey) {
  return [
    "pleand-vault/company/wrapping/v1",
    company,
    String(plain(generation)),
    receiver.person,
    receiver.device,
    writer.person,
    writer.device,
    base64UrlOf(await digestOfBytes(bytesStoredAs(wrappedKey))),
  ].join("\n");
}

export const signedBy = async (keyPairs: KeyPairsOfADevice, text: string) =>
  base64UrlOf(await signatureBy(keyPairs, text));
