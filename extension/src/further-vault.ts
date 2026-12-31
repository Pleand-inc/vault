import {
  DEK_BYTES,
  importDek,
  open,
  randomBytes,
  seal,
} from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import { z } from "chrome-vault/src/schemas";
import {
  InvalidVaultError,
  VAULT_FORMAT,
  VAULT_VERSION,
  aad,
  newBase,
  newIdentifier,
  readEntries,
  unwrapDek,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";

const box = z.looseObject({ iv: z.string(), ct: z.string() });

const furtherVault = z.looseObject({
  format: z.literal(VAULT_FORMAT),
  version: z.literal(VAULT_VERSION),
  id: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  connectedAt: z.string().optional(),
  openedBy: z.looseObject({ vault: z.string(), wrapped: box }),
  account: box,
  data: box.optional(),
});

const accountOfAFile = z.object({ server: z.string(), address: z.string() });

export type FurtherVault = z.infer<typeof furtherVault>;

export type AccountOfAFile = z.infer<typeof accountOfAFile>;

export interface KeyOfAVault {
  vault: string;
  keyOfTheFile: Bytes;
}

export interface OpenedFurtherVault extends KeyOfAVault {
  account: AccountOfAFile;
  entries: Entry[];
}

export function validateFurtherVault(value: unknown) {
  const read = furtherVault.safeParse(value);
  if (!read.success) throw new InvalidVaultError();
  return read.data;
}

export const newKeyOfAVault = () =>
  ({
    vault: newIdentifier(),
    keyOfTheFile: randomBytes(DEK_BYTES),
  }) satisfies KeyOfAVault;

const sealedAccount = async (
  { vault, keyOfTheFile }: KeyOfAVault,
  { server, address }: AccountOfAFile,
) =>
  seal(
    await importDek(keyOfTheFile),
    new TextEncoder().encode(
      JSON.stringify({ server, address } satisfies AccountOfAFile),
    ),
    aad({ id: vault }, "account"),
  );

export async function newFurtherVault(
  own: KeyOfAVault,
  first: KeyOfAVault,
  account: AccountOfAFile,
) {
  const base = newBase(own.vault);
  return (await writeEntries(
    {
      ...base,
      openedBy: {
        vault: first.vault,
        wrapped: await seal(
          await importDek(first.keyOfTheFile),
          own.keyOfTheFile,
          aad(base, "dek/vault"),
        ),
      },
      account: await sealedAccount(own, account),
    },
    own.keyOfTheFile,
    [],
  )) satisfies FurtherVault;
}

export const withTheAccount = async (
  vault: FurtherVault,
  own: KeyOfAVault,
  account: AccountOfAFile,
) =>
  ({
    ...vault,
    account: await sealedAccount(own, account),
    updatedAt: new Date().toISOString(),
  }) satisfies FurtherVault;

export async function openedFurtherVault(
  vault: FurtherVault,
  keyOfTheFirst: Bytes,
) {
  try {
    const keyOfTheFile = await unwrapDek(
      await importDek(keyOfTheFirst),
      vault.openedBy.wrapped,
      aad(vault, "dek/vault"),
    );
    if (keyOfTheFile === null) return null;
    const account = await open(
      await importDek(keyOfTheFile),
      vault.account,
      aad(vault, "account"),
    );
    return {
      vault: vault.id,
      keyOfTheFile,
      account: accountOfAFile.parse(
        JSON.parse(new TextDecoder().decode(account)),
      ),
      entries: await readEntries(vault, keyOfTheFile),
    } satisfies OpenedFurtherVault;
  } catch {
    return null;
  }
}
