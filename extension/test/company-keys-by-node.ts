import {
  createCipheriv,
  createHash,
  diffieHellman,
  generateKeyPairSync,
  randomBytes,
} from "node:crypto";
import type { KeyObject } from "node:crypto";

import type { Bytes } from "chrome-vault/src/crypto";
import type { StoredKeyPair } from "chrome-vault/src/device-keys";
import type { Generation } from "chrome-vault/src/kinds-of-numbers";
import type { UseOfAWrapping } from "chrome-vault/src/wrapping-for-a-public-key";
import {
  bytesOfAPoint,
  keyThatWrapsByNode,
  linesBoundTo,
  publicKeyAt,
  unwrappedByNode,
} from "chrome-vault/test/wrapping-opened-by-node";
import { kindOf, plain } from "code-checks/values/kind";
import type { Kind } from "code-checks/values/kind";
import { count } from "code-checks/values/sets";

export const versionOfALayout = kindOf(["versionOfALayout"], {
  names: count.names,
  holds: (value) => count.holds(value) && value <= 255,
});
export type VersionOfALayout = Kind<typeof versionOfALayout>;

export interface PlaceByNode {
  company: string;
  generation: Generation;
  person: string;
  device: string;
}

const nameOfTheKey = "pleand-vault/company/key/v1";

const pointOf = (key: KeyObject) =>
  key
    .export({ format: "der", type: "spki" })
    .subarray(-bytesOfAPoint) satisfies Uint8Array;

const useAt = ({ company, generation, person, device }: PlaceByNode) =>
  ({
    name: nameOfTheKey,
    boundTo: [company, String(plain(generation)), person, device],
  }) satisfies UseOfAWrapping;

export const keyUnwrappedByNode = (
  wrappedKey: string,
  place: PlaceByNode,
  encryption: StoredKeyPair,
) => unwrappedByNode(wrappedKey, useAt(place), encryption);

export function wrappedByNode(
  key: Bytes,
  place: PlaceByNode,
  {
    encryptionPublicKey,
    version = versionOfALayout.of(1),
  }: {
    encryptionPublicKey: string;
    version?: VersionOfALayout;
  },
) {
  const usedOnce = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const ofTheReader = Buffer.from(encryptionPublicKey, "base64url");
  const ofTheWrapping = pointOf(usedOnce.publicKey);
  const vector = randomBytes(12);
  const shared = diffieHellman({
    privateKey: usedOnce.privateKey,
    publicKey: publicKeyAt(ofTheReader),
  });
  const cipher = createCipheriv(
    "aes-256-gcm",
    keyThatWrapsByNode({ shared, ofTheWrapping, ofTheReader }, nameOfTheKey),
    vector,
  );
  cipher.setAAD(linesBoundTo(useAt(place)));
  return Buffer.concat([
    Uint8Array.of(plain(version)),
    ofTheWrapping,
    vector,
    cipher.update(key),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64url");
}

const letters = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export function fingerprintByNode({
  encryptionPublicKey,
  signaturePublicKey,
}: {
  encryptionPublicKey: string;
  signaturePublicKey: string;
}) {
  const digest = createHash("sha256")
    .update("pleand-vault/company/fingerprint/v1\n")
    .update(Buffer.from(encryptionPublicKey, "base64url"))
    .update(Buffer.from(signaturePublicKey, "base64url"))
    .digest();
  const bits = [...digest.subarray(0, 10)]
    .map((byte) => byte.toString(2).padStart(8, "0"))
    .join("");
  return (bits.match(/.{5}/gu) ?? [])
    .map((five) => letters[Number.parseInt(five, 2)])
    .join("")
    .replaceAll(/(.{4})(?=.)/gu, "$1-");
}
