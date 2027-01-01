import { laidOut, openedLayout } from "chrome-vault/src/account-keys";
import { base64UrlOf, bytesOfTheServer } from "chrome-vault/src/base64url";
import type { Bytes } from "chrome-vault/src/crypto";
import type { KeyWithoutATime } from "chrome-vault/src/keys-for-an-approval";
import { z } from "chrome-vault/src/schemas";
import {
  sealOfAPermission,
  sealOfAPermissionHolds,
} from "chrome-vault/src/seal-of-a-permission";
import type { PlaceOfASeal } from "chrome-vault/src/seal-of-a-permission";
import type {
  ListedPermission,
  Permission,
} from "chrome-vault/src/server-of-allowed-keys";
import { sealedForAPublicKey } from "chrome-vault/src/wrapping-for-a-public-key";
import { plain } from "code-checks/values/kind";

const nameOfACopy = "pleand-vault/allowed-key/v1";
const nameOfADescription = "pleand-vault/allowed-key/description/v1";

const sealedDescription = z.object({ seal: bytesOfTheServer });

const utf8 = (text: string) => new TextEncoder().encode(text);

export interface ReaderOfACopy extends PlaceOfASeal {
  encryptionPublicKey: Bytes;
  keyOfTheQuestions: Bytes;
}

export interface CopyForAnAskingDevice {
  permission: Permission;
  description: Bytes;
  sealedKey: Bytes;
}

export const cipherOfTheQuestions = ({
  keyOfTheQuestions,
}: Pick<ReaderOfACopy, "keyOfTheQuestions">) =>
  globalThis.crypto.subtle.importKey(
    "raw",
    keyOfTheQuestions,
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );

const placeOfADescription = (
  { person }: ReaderOfACopy,
  { id, askingDevice, entry, version }: Permission,
) =>
  utf8(
    [
      nameOfADescription,
      person,
      askingDevice,
      id,
      entry,
      String(plain(version)),
    ].join("\n"),
  );

async function descriptionOf(
  reader: ReaderOfACopy,
  permission: Permission,
  { name, environment }: KeyWithoutATime,
) {
  const seal = base64UrlOf(await sealOfAPermission(reader, permission));
  return laidOut(
    await cipherOfTheQuestions(reader),
    utf8(JSON.stringify({ name, environment, seal })),
    placeOfADescription(reader, permission),
  );
}

function sealIn(plaintext: Bytes) {
  try {
    const read = sealedDescription.safeParse(
      JSON.parse(new TextDecoder().decode(plaintext)),
    );
    return read.success ? read.data.seal : null;
  } catch {
    return null;
  }
}

export async function wasMadeByTheAccount(
  reader: ReaderOfACopy,
  permission: ListedPermission,
) {
  const plaintext = await openedLayout(
    await cipherOfTheQuestions(reader),
    permission.description,
    placeOfADescription(reader, permission),
  );
  const seal = plaintext === null ? null : sealIn(plaintext);
  return seal !== null && sealOfAPermissionHolds(reader, permission, seal);
}

export async function copySealedFor(
  reader: ReaderOfACopy,
  permission: Permission,
  key: KeyWithoutATime,
) {
  const { id, entry, version } = permission;
  return {
    permission,
    description: await descriptionOf(reader, permission, key),
    sealedKey: await sealedForAPublicKey(
      reader.encryptionPublicKey,
      {
        saltUnder: () => reader.keyOfTheQuestions,
        name: [nameOfACopy, id, entry, String(plain(version))].join("\n"),
        bound: new Uint8Array(0),
      },
      utf8(JSON.stringify(key)),
    ),
  } satisfies CopyForAnAskingDevice;
}
