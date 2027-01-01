import { derivedUnder } from "chrome-vault/src/account-keys";
import type { Bytes } from "chrome-vault/src/crypto";
import type { Permission } from "chrome-vault/src/server-of-allowed-keys";

const nameOfTheKeyOfTheSeals = "pleand-vault/account/allowed-key-seal/v1";

const utf8 = (text: string) => new TextEncoder().encode(text);

export interface PlaceOfASeal {
  person: string;
  keyOfTheAccount: Bytes;
}

type PermissionUnderASeal = Pick<Permission, "id" | "askingDevice" | "entry">;

const keyOfTheSeals = async (keyOfTheAccount: Bytes) =>
  globalThis.crypto.subtle.importKey(
    "raw",
    await derivedUnder(keyOfTheAccount, utf8(nameOfTheKeyOfTheSeals)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );

const underTheSeal = (
  person: string,
  { id, askingDevice, entry }: PermissionUnderASeal,
) => utf8([person, askingDevice, id, entry].join("\n"));

export const sealOfAPermission = async (
  { person, keyOfTheAccount }: PlaceOfASeal,
  permission: PermissionUnderASeal,
) =>
  new Uint8Array(
    await globalThis.crypto.subtle.sign(
      "HMAC",
      await keyOfTheSeals(keyOfTheAccount),
      underTheSeal(person, permission),
    ),
  );

export const sealOfAPermissionHolds = async (
  { person, keyOfTheAccount }: PlaceOfASeal,
  permission: PermissionUnderASeal,
  seal: Bytes,
) =>
  globalThis.crypto.subtle.verify(
    "HMAC",
    await keyOfTheSeals(keyOfTheAccount),
    seal,
    underTheSeal(person, permission),
  );
