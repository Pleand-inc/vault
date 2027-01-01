import { createCipheriv, createHmac, hkdfSync, randomBytes } from "node:crypto";

import type { Bytes } from "chrome-vault/src/crypto";
import type { PermissionOfTheFake } from "chrome-vault/test/fake-allowed-keys";
import { plain } from "code-checks/values/kind";

const nameOfADescription = "pleand-vault/allowed-key/description/v1";
const nameOfTheKeyOfTheSeals = "pleand-vault/account/allowed-key-seal/v1";

export interface PlaceOfADescription extends Pick<
  PermissionOfTheFake,
  "id" | "askingDevice" | "entry" | "version"
> {
  person: string;
}

export const sealByNode = (
  { person, askingDevice, id, entry }: PlaceOfADescription,
  keyOfTheAccount: Bytes,
) =>
  createHmac(
    "sha256",
    new Uint8Array(
      hkdfSync(
        "sha256",
        keyOfTheAccount,
        new Uint8Array(0),
        nameOfTheKeyOfTheSeals,
        32,
      ),
    ),
  )
    .update([person, askingDevice, id, entry].join("\n"))
    .digest("base64url");

export const boundToADescription = ({
  person,
  askingDevice,
  id,
  entry,
  version,
}: PlaceOfADescription) =>
  new TextEncoder().encode(
    [nameOfADescription, person, askingDevice, id, entry, plain(version)].join(
      "\n",
    ),
  );

export function descriptionByNode(
  place: PlaceOfADescription,
  keyOfTheQuestions: Bytes,
  seal: string | undefined,
) {
  const vector = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyOfTheQuestions, vector);
  cipher.setAAD(boundToADescription(place));
  return Buffer.concat([
    Uint8Array.of(1),
    vector,
    cipher.update(JSON.stringify({ name: "first", environment: null, seal })),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64url");
}
