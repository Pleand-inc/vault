import type { OpenVault } from "chrome-vault/src/connection";
import { furtherFilesOfThisDevice } from "chrome-vault/src/further-files";
import {
  accountsOnThisDevice,
  nameOfTheAccountOf,
} from "chrome-vault/src/names-of-the-accounts";
import type { AccountOfAPlace } from "chrome-vault/src/names-of-the-accounts";
import { openVaultOfThisDevice } from "chrome-vault/src/this-device";

export interface AccountWithSettings extends AccountOfAPlace {
  holder: OpenVault;
}

export async function accountsWithSettings() {
  const first = await openVaultOfThisDevice();
  if (first === null) return [];
  const { files } = await furtherFilesOfThisDevice();
  const accounts = await accountsOnThisDevice(first, files);
  return [first, ...files.map(({ holder }) => holder)].map(
    (holder) =>
      ({
        holder,
        account: nameOfTheAccountOf(holder, accounts),
        isTheFirst: holder === first,
      }) satisfies AccountWithSettings,
  );
}
