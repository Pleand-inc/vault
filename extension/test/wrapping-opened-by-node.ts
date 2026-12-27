import {
  createPrivateKey,
  createPublicKey,
  diffieHellman,
  hkdfSync,
} from "node:crypto";

import type { StoredKeyPair } from "chrome-vault/src/device-keys";
import type { UseOfAWrapping } from "chrome-vault/src/wrapping-for-a-public-key";
import { openedByNode } from "chrome-vault/test/opened-by-node";

export const bytesOfAPoint = 65;

export const publicKeyAt = (point: Uint8Array) =>
  createPublicKey({
    format: "jwk",
    key: {
      kty: "EC",
      crv: "P-256",
      x: Buffer.from(point.subarray(1, 33)).toString("base64url"),
      y: Buffer.from(point.subarray(33)).toString("base64url"),
    },
  });

export interface AgreedByNode {
  shared: Uint8Array;
  ofTheWrapping: Uint8Array;
  ofTheReader: Uint8Array;
}

export const keyThatWrapsByNode = (
  { shared, ofTheWrapping, ofTheReader }: AgreedByNode,
  name: string,
) =>
  new Uint8Array(
    hkdfSync(
      "sha256",
      shared,
      Buffer.concat([ofTheWrapping, ofTheReader]),
      name,
      32,
    ),
  );

export const linesBoundTo = ({ name, boundTo }: UseOfAWrapping) =>
  new TextEncoder().encode([name, ...boundTo].join("\n"));

export function unwrappedByNode(
  wrapped: string,
  use: UseOfAWrapping,
  reader: StoredKeyPair,
) {
  const bytes = new Uint8Array(Buffer.from(wrapped, "base64url"));
  const ofTheWrapping = bytes.slice(1, 1 + bytesOfAPoint);
  const shared = diffieHellman({
    privateKey: createPrivateKey({
      key: Buffer.from(reader.privateKey, "base64url"),
      format: "der",
      type: "pkcs8",
    }),
    publicKey: publicKeyAt(ofTheWrapping),
  });
  return openedByNode(
    keyThatWrapsByNode(
      {
        shared,
        ofTheWrapping,
        ofTheReader: Buffer.from(reader.publicKey, "base64url"),
      },
      use.name,
    ),
    new Uint8Array(
      Buffer.concat([bytes.slice(0, 1), bytes.slice(1 + bytesOfAPoint)]),
    ),
    linesBoundTo(use),
  );
}
