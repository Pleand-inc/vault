import { furtherFilesOfThisDevice } from "chrome-vault/src/further-files";
import { HostUnavailableError } from "chrome-vault/src/host";
import { entriesInUse } from "chrome-vault/src/moves";
import { entryFillability } from "chrome-vault/src/site";
import { getSessionDek, loadVault, lock } from "chrome-vault/src/store";
import { InvalidVaultError, readEntries } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";

export interface LoginOfAPage {
  vault: string | null;
  entry: Entry;
}

export type LoginsOfAPage =
  | { state: "ready"; logins: LoginOfAPage[]; isAFileMissing: boolean }
  | { state: "locked" | "disconnected" | "none" };

export const loginsAmong = (
  entries: Entry[],
  { vault, page }: { vault: string | null; page: string },
) =>
  entriesInUse(entries)
    .filter((entry) => entryFillability(entry, page) === "ok")
    .map((entry) => ({ vault, entry }) satisfies LoginOfAPage);

async function loginsOfTheFurtherFiles(page: string) {
  const { files, isOneMissing } = await furtherFilesOfThisDevice();
  return {
    logins: files.flatMap(({ holder: { vault }, entries }) =>
      loginsAmong(entries, { vault, page }),
    ),
    isOneMissing,
  };
}

export async function loginsOfAPage(page: string) {
  const dek = await getSessionDek();
  if (!dek) return { state: "locked" } satisfies LoginsOfAPage;
  let vault;
  try {
    vault = await loadVault();
  } catch (err) {
    if (err instanceof HostUnavailableError)
      return { state: "disconnected" } satisfies LoginsOfAPage;
    throw err;
  }
  if (!vault) return { state: "none" } satisfies LoginsOfAPage;
  let entries: Entry[];
  try {
    entries = await readEntries(vault, dek);
  } catch (err) {
    if (!(err instanceof InvalidVaultError)) throw err;
    await lock();
    return { state: "locked" } satisfies LoginsOfAPage;
  }
  const further = await loginsOfTheFurtherFiles(page);
  return {
    state: "ready",
    logins: [...loginsAmong(entries, { vault: null, page }), ...further.logins],
    isAFileMissing: further.isOneMissing,
  } satisfies LoginsOfAPage;
}
