import { furtherFileOfThisDevice } from "chrome-vault/src/further-files";
import {
  computersWereNotRead,
  furtherVaultAskedFor,
} from "chrome-vault/src/messages-of-the-uses";
import { getSessionDek } from "chrome-vault/src/store";
import {
  openVaultOfThisDevice,
  storageOf,
  wayToAServer,
} from "chrome-vault/src/this-device";
import { usesAtTheComputersOf } from "chrome-vault/src/uses-at-the-computers";

async function usesInTheFirstFile() {
  const holder = await openVaultOfThisDevice();
  return holder === null
    ? computersWereNotRead
    : usesAtTheComputersOf(
        {
          way: wayToAServer,
          session: storageOf(chrome.storage.session),
          keyOfTheFile: getSessionDek,
        },
        holder,
      );
}

export async function answerWithTheUses(message: unknown) {
  const furtherVault = furtherVaultAskedFor(message);
  if (furtherVault === null) return usesInTheFirstFile();
  const read = await furtherFileOfThisDevice(furtherVault);
  return read.kind === "open"
    ? usesAtTheComputersOf(
        { ...read.file, way: wayToAServer },
        read.file.holder,
      )
    : computersWereNotRead;
}
