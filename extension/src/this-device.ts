import type { StorageOfAConnection } from "chrome-vault/src/connection";
import type { DeviceWithAFile } from "chrome-vault/src/file-of-a-match";
import { callHost } from "chrome-vault/src/host";
import { moment } from "chrome-vault/src/kinds-of-numbers";
import type { Server } from "chrome-vault/src/server";
import { settingsOfTheBuild } from "chrome-vault/src/server-settings";
import { getSessionDek, readVaultFile } from "chrome-vault/src/store";

export async function serverOfTheBuild() {
  const settings = await settingsOfTheBuild();
  if (settings === null) return null;
  return {
    settings,
    fetch: (input, init) => fetch(input, init),
    now: () => moment.of(Date.now()),
  } satisfies Server;
}

export const storageOf = (area: chrome.storage.StorageArea) =>
  ({
    get: (name) => area.get(name),
    set: (items) => area.set(items),
    remove: (name) => area.remove(name),
  }) satisfies StorageOfAConnection;

export const fileOfThisDevice = {
  keyOfTheFile: getSessionDek,
  file: readVaultFile,
  write: (vault, baseRevision) =>
    callHost({ type: "write", vault, baseRevision }),
} satisfies DeviceWithAFile;
