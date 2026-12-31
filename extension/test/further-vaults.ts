import {
  newFurtherVault,
  newKeyOfAVault,
} from "chrome-vault/src/further-vault";
import type {
  AccountOfAFile,
  KeyOfAVault,
} from "chrome-vault/src/further-vault";
import { writeEntries } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";

export const accountAtHome = {
  server: "https://vault.home.example",
  address: "name@home.example",
} satisfies AccountOfAFile;

export async function furtherVaultWith(entries: Entry[], first: KeyOfAVault) {
  const own = newKeyOfAVault();
  const vault = await writeEntries(
    await newFurtherVault(own, first, accountAtHome),
    own.keyOfTheFile,
    entries,
  );
  return { own, vault };
}
