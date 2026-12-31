import type { Bytes } from "chrome-vault/src/crypto";
import { readEntries, writeEntries } from "chrome-vault/src/vault";
import type { Entry, VaultWithEntries } from "chrome-vault/src/vault";

export type ChangeOfEntries = (entries: Entry[]) => Entry[];

export interface ChangedEntries {
  entries: Entry[];
  isChanged: boolean;
}

export async function entriesAfter<Kept extends VaultWithEntries>(
  update: (change: (vault: Kept | null) => Promise<Kept>) => Promise<unknown>,
  keyOfTheFile: Bytes,
  change: ChangeOfEntries,
) {
  let next = new Array<Entry>();
  let isChanged = false;
  await update(async (vault) => {
    if (vault === null)
      throw new Error("금고 파일이 사라졌어요. 팝업을 다시 열어 주세요");
    const entries = await readEntries(vault, keyOfTheFile);
    next = change(entries);
    isChanged = next !== entries;
    return isChanged ? writeEntries(vault, keyOfTheFile, next) : vault;
  });
  return { entries: next, isChanged } satisfies ChangedEntries;
}
