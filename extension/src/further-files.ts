import { entriesAfter } from "chrome-vault/src/changed-entries";
import type { ChangeOfEntries } from "chrome-vault/src/changed-entries";
import type { SessionOfTheBrowser } from "chrome-vault/src/clock-of-a-device";
import type { OpenVault } from "chrome-vault/src/connection";
import type { Bytes } from "chrome-vault/src/crypto";
import type { DeviceWithAFile } from "chrome-vault/src/file-of-a-match";
import {
  openedFurtherVault,
  validateFurtherVault,
} from "chrome-vault/src/further-vault";
import type {
  AccountOfAFile,
  FurtherVault,
  OpenedFurtherVault,
} from "chrome-vault/src/further-vault";
import {
  HostError,
  HostUnavailableError,
  callHost,
} from "chrome-vault/src/host";
import {
  getSessionDek,
  markAWrite,
  nameInTheSessionOf,
  updateAFile,
} from "chrome-vault/src/store";
import type { KeptFile } from "chrome-vault/src/store";
import { storageOf } from "chrome-vault/src/this-device";
import type { Entry, VaultWithEntries } from "chrome-vault/src/vault";

export interface FurtherFile extends DeviceWithAFile {
  holder: OpenVault;
  account: AccountOfAFile;
  entries: Entry[];
  session: SessionOfTheBrowser;
}

export interface FurtherFiles {
  files: FurtherFile[];
  areKnownToTheHost: boolean;
  isOneMissing: boolean;
}

type ReadFile =
  | { kind: "open"; file: FurtherFile }
  | { kind: "gone" }
  | { kind: "does-not-open" };

const noneIsKnown = {
  files: [],
  areKnownToTheHost: false,
  isOneMissing: false,
} satisfies FurtherFiles;

async function readFurtherVault(id: string) {
  const { vault, revision } = await callHost({
    type: "further-read",
    furtherVault: id,
  });
  return {
    vault: vault ? validateFurtherVault(vault) : null,
    revision: revision ?? null,
  };
}

export const writeFurtherVault = async (
  vault: VaultWithEntries,
  baseRevision: string | null,
) =>
  callHost({
    type: "further-write",
    vault: validateFurtherVault(vault),
    baseRevision,
  });

export function sessionOf(vault: string) {
  const session = storageOf(chrome.storage.session);
  return {
    get: async (name) => {
      const kept = nameInTheSessionOf(vault, name);
      const { [kept]: value } = await session.get(kept);
      return value === undefined ? {} : { [name]: value };
    },
    set: (items) =>
      session.set(
        Object.fromEntries(
          Object.entries(items).map(([name, value]) => [
            nameInTheSessionOf(vault, name),
            value,
          ]),
        ),
      ),
  } satisfies SessionOfTheBrowser;
}

export const furtherFileOf = ({
  vault,
  keyOfTheFile,
  account,
  entries,
}: OpenedFurtherVault) =>
  ({
    holder: {
      kind: "open",
      keyOfTheFile,
      vault,
      storage: storageOf(chrome.storage.local),
    },
    account,
    entries,
    session: sessionOf(vault),
    keyOfTheFile: async () =>
      (await getSessionDek()) === null ? null : keyOfTheFile,
    file: () => readFurtherVault(vault),
    write: writeFurtherVault,
  }) satisfies FurtherFile;

async function furtherFileNamed(id: string, keyOfTheFirst: Bytes) {
  try {
    const { vault } = await readFurtherVault(id);
    if (vault === null) return { kind: "gone" } satisfies ReadFile;
    const opened = await openedFurtherVault(vault, keyOfTheFirst);
    if (opened !== null)
      return { kind: "open", file: furtherFileOf(opened) } satisfies ReadFile;
  } catch (error) {
    console.error(error);
  }
  return { kind: "does-not-open" } satisfies ReadFile;
}

export async function furtherFileOfThisDevice(id: string) {
  const keyOfTheFirst = await getSessionDek();
  return keyOfTheFirst === null
    ? ({ kind: "locked" } as const)
    : furtherFileNamed(id, keyOfTheFirst);
}

async function listOfTheHost() {
  try {
    const { furtherVaults, unread = [] } = await callHost({
      type: "further-list",
    });
    return furtherVaults === undefined
      ? null
      : { furtherVaults, isOneMissing: unread.length > 0 };
  } catch (error) {
    if (error instanceof HostUnavailableError) return null;
    if (!(error instanceof HostError)) throw error;
    return error.code === "unknown-type"
      ? null
      : { furtherVaults: [], isOneMissing: true };
  }
}

export const furtherVaultsOfTheHost = async () =>
  (await listOfTheHost())?.furtherVaults ?? [];

export async function furtherFilesOfThisDevice() {
  const keyOfTheFirst = await getSessionDek();
  const listed = keyOfTheFirst === null ? null : await listOfTheHost();
  if (keyOfTheFirst === null || listed === null) return noneIsKnown;
  const read = await Promise.all(
    listed.furtherVaults.map((id) => furtherFileNamed(id, keyOfTheFirst)),
  );
  return {
    files: read.flatMap((each) => (each.kind === "open" ? [each.file] : [])),
    areKnownToTheHost: true,
    isOneMissing:
      listed.isOneMissing || read.some(({ kind }) => kind === "does-not-open"),
  } satisfies FurtherFiles;
}

export const keptFileOfAFurtherVault = (id: string) =>
  ({
    read: () => readFurtherVault(id),
    write: writeFurtherVault,
  }) satisfies KeptFile<FurtherVault>;

const fileThatAPersonChanges = (id: string) =>
  ({
    ...keptFileOfAFurtherVault(id),
    write: async (vault, baseRevision) => {
      await writeFurtherVault(vault, baseRevision);
      await markAWrite();
    },
  }) satisfies KeptFile<FurtherVault>;

export const changeTheEntriesOf = (
  { holder }: Pick<FurtherFile, "holder">,
  change: ChangeOfEntries,
) =>
  entriesAfter<FurtherVault>(
    (written) => updateAFile(fileThatAPersonChanges(holder.vault), written),
    holder.keyOfTheFile,
    change,
  );
