import { createDecipheriv, hkdfSync } from "node:crypto";

import type { Wrapping } from "chrome-vault/src/account-keys";
import type { Bytes } from "chrome-vault/src/crypto";

export function openedByNode(key: Bytes, layout: Bytes, bound: Bytes) {
  const decipher = createDecipheriv("aes-256-gcm", key, layout.slice(1, 13));
  decipher.setAAD(bound);
  decipher.setAuthTag(layout.slice(-16));
  return new Uint8Array(
    Buffer.concat([decipher.update(layout.slice(13, -16)), decipher.final()]),
  );
}

export const wrappingOpenedByNode = (
  wrapping: Wrapping,
  name: string,
  keyOfThePerson: Bytes,
) =>
  openedByNode(
    new Uint8Array(hkdfSync("sha256", keyOfThePerson, wrapping.salt, name, 32)),
    wrapping.wrappedKey,
    new TextEncoder().encode(name),
  );
