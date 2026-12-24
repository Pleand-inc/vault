import {
  createCipheriv,
  createHash,
  createPrivateKey,
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
} from "node:crypto";
import type { KeyObject } from "node:crypto";

import type { Bytes } from "chrome-vault/src/crypto";
import type { StoredKeyPair } from "chrome-vault/src/device-keys";
import type { Generation } from "chrome-vault/src/kinds-of-numbers";
import { openedByNode } from "chrome-vault/test/opened-by-node";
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

const bytesOfAPoint = 65;
const nameOfTheKey = "pleand-vault/company/key/v1";

const pointOf = (key: KeyObject) =>
  key
    .export({ format: "der", type: "spki" })
    .subarray(-bytesOfAPoint) satisfies Uint8Array;

const publicKeyAt = (point: Uint8Array) =>
  createPublicKey({
    format: "jwk",
    key: {
      kty: "EC",
      crv: "P-256",
      x: Buffer.from(point.subarray(1, 33)).toString("base64url"),
      y: Buffer.from(point.subarray(33)).toString("base64url"),
    },
  });

const keyThatWraps = (
  shared: Uint8Array,
  ofTheWrapping: Uint8Array,
  ofTheDevice: Uint8Array,
) =>
  new Uint8Array(
    hkdfSync(
      "sha256",
      shared,
      Buffer.concat([ofTheWrapping, ofTheDevice]),
      nameOfTheKey,
      32,
    ),
  );

const boundTo = ({ company, generation, person, device }: PlaceByNode) =>
  new TextEncoder().encode(
    [nameOfTheKey, company, String(plain(generation)), person, device].join(
      "\n",
    ),
  );

export function keyUnwrappedByNode(
  wrappedKey: string,
  place: PlaceByNode,
  encryption: StoredKeyPair,
) {
  const bytes = new Uint8Array(Buffer.from(wrappedKey, "base64url"));
  const ofTheWrapping = bytes.slice(1, 1 + bytesOfAPoint);
  const shared = diffieHellman({
    privateKey: createPrivateKey({
      key: Buffer.from(encryption.privateKey, "base64url"),
      format: "der",
      type: "pkcs8",
    }),
    publicKey: publicKeyAt(ofTheWrapping),
  });
  const layout = new Uint8Array(
    Buffer.concat([bytes.slice(0, 1), bytes.slice(1 + bytesOfAPoint)]),
  );
  return openedByNode(
    keyThatWraps(
      shared,
      ofTheWrapping,
      Buffer.from(encryption.publicKey, "base64url"),
    ),
    layout,
    boundTo(place),
  );
}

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
  const ofTheDevice = Buffer.from(encryptionPublicKey, "base64url");
  const ofTheWrapping = pointOf(usedOnce.publicKey);
  const vector = randomBytes(12);
  const cipher = createCipheriv(
    "aes-256-gcm",
    keyThatWraps(
      diffieHellman({
        privateKey: usedOnce.privateKey,
        publicKey: publicKeyAt(ofTheDevice),
      }),
      ofTheWrapping,
      ofTheDevice,
    ),
    vector,
  );
  cipher.setAAD(boundTo(place));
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
