import { connectionOf } from "chrome-vault/src/connection";
import type {
  OpenVault,
  StorageOfAConnection,
} from "chrome-vault/src/connection";
import type { DeviceWithAFile } from "chrome-vault/src/file-of-a-match";
import { HostUnavailableError, callHost } from "chrome-vault/src/host";
import { issuersOfTheBuild } from "chrome-vault/src/issuers";
import { moment } from "chrome-vault/src/kinds-of-numbers";
import type { WayToAServer } from "chrome-vault/src/server";
import type { ClockOfAChange } from "chrome-vault/src/steps-of-a-change";
import {
  getSessionDek,
  loadVault,
  readVaultFile,
} from "chrome-vault/src/store";
import { InvalidVaultError, validateVault } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";

export const wayToAServer = {
  fetch: (input, init) => fetch(input, init),
  now: () => moment.of(Date.now()),
} satisfies WayToAServer;

export const clockOfThisDevice = {
  now: wayToAServer.now,
  wait: (time) =>
    new Promise((resolve) => {
      setTimeout(resolve, plain(time));
    }),
} satisfies ClockOfAChange;

export const issuersOfThisDevice = issuersOfTheBuild(wayToAServer);

export const storageOf = (area: chrome.storage.StorageArea) =>
  ({
    get: (name) => area.get(name),
    set: (items) => area.set(items),
    remove: (name) => area.remove(name),
  }) satisfies StorageOfAConnection;

export const fileOfThisDevice = {
  keyOfTheFile: getSessionDek,
  file: readVaultFile,
  write: async (vault, baseRevision) =>
    callHost({ type: "write", vault: validateVault(vault), baseRevision }),
} satisfies DeviceWithAFile;

async function vaultThatCanBeRead() {
  try {
    return await loadVault();
  } catch (error) {
    if (error instanceof HostUnavailableError) return null;
    if (error instanceof InvalidVaultError) return null;
    throw error;
  }
}

export async function openVaultOfThisDevice() {
  const keyOfTheFile = await getSessionDek();
  if (keyOfTheFile === null) return null;
  const vault = await vaultThatCanBeRead();
  if (vault === null) return null;
  return {
    kind: "open",
    keyOfTheFile,
    vault: vault.id,
    storage: storageOf(chrome.storage.local),
  } satisfies OpenVault;
}

export async function serverOfThisDevice() {
  const holder = await openVaultOfThisDevice();
  if (holder === null) return null;
  return (await connectionOf(holder))?.server ?? null;
}
