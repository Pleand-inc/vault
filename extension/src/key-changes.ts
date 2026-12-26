import type { DeviceOfTheKeyChanges } from "chrome-vault/src/change-of-a-key";
import { changeTheKeysOf } from "chrome-vault/src/keys-at-an-alarm";
import { matchOnThisDevice } from "chrome-vault/src/matches";
import { Stopped } from "chrome-vault/src/stopped";
import {
  getSessionDek,
  readVaultFile,
  writeVaultFile,
} from "chrome-vault/src/store";
import {
  clockOfThisDevice,
  issuersOfThisDevice,
  storageOf,
} from "chrome-vault/src/this-device";
import { withoutAReload } from "chrome-vault/src/update";

export const KEY_CHANGE_ALARM = "change-keys";
export const minutesBetweenKeyChanges = 10;

const thisDevice = {
  ...clockOfThisDevice,
  keyOfTheFile: getSessionDek,
  file: readVaultFile,
  write: writeVaultFile,
  local: storageOf(chrome.storage.local),
  issuers: issuersOfThisDevice,
  match: matchOnThisDevice,
} satisfies DeviceOfTheKeyChanges;

let isChanging = false;

async function changeWhatIsDue() {
  if (isChanging) return;
  isChanging = true;
  try {
    await withoutAReload(() => changeTheKeysOf(thisDevice));
  } finally {
    isChanging = false;
  }
}

export function changeTheKeys() {
  changeWhatIsDue().catch((error: unknown) => {
    if (!(error instanceof Stopped)) console.error(error);
  });
}
