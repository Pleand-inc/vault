import {
  changeWhatIsDue,
  takeOutWhatPassed,
} from "chrome-vault/src/change-of-a-password";
import type { DeviceOfTheChanges } from "chrome-vault/src/change-of-a-password";
import { moment } from "chrome-vault/src/kinds-of-numbers";
import { matchOnThisDevice } from "chrome-vault/src/matches";
import { recipesOfTheBuild } from "chrome-vault/src/recipes";
import { thisBuildHasAServer } from "chrome-vault/src/server-settings";
import { Stopped } from "chrome-vault/src/stopped";
import {
  getSessionDek,
  readVaultFile,
  writeVaultFile,
} from "chrome-vault/src/store";
import { OwnTab, TabsOfTheChanges } from "chrome-vault/src/tabs-of-the-changes";
import { storageOf } from "chrome-vault/src/this-device";
import { withoutAReload } from "chrome-vault/src/update";
import { plain } from "code-checks/values/kind";

export const CHANGE_ALARM = "change-passwords";
export const minutesBetweenChanges = 10;

const tabs = new TabsOfTheChanges();

const thisDevice = {
  keyOfTheFile: getSessionDek,
  file: readVaultFile,
  write: writeVaultFile,
  local: storageOf(chrome.storage.local),
  recipes: recipesOfTheBuild,
  hasAServer: thisBuildHasAServer,
  match: matchOnThisDevice,
  tab: () => new OwnTab(tabs),
  now: () => moment.of(Date.now()),
  wait: (time) =>
    new Promise((resolve) => {
      setTimeout(resolve, plain(time));
    }),
} satisfies DeviceOfTheChanges;

let isChanging = false;

const hasAWindow = async () =>
  (await chrome.windows.getAll({ windowTypes: ["normal"] })).length > 0;

async function changeOne() {
  if (isChanging) return;
  isChanging = true;
  try {
    if (await hasAWindow())
      await withoutAReload(() => changeWhatIsDue(thisDevice));
  } finally {
    isChanging = false;
  }
}

async function changeAtAnAlarm() {
  await tabs.closeWhatIsLeft();
  await takeOutWhatPassed(thisDevice);
  await changeOne();
}

const tellUnlessItStopped = (error: unknown) => {
  if (!(error instanceof Stopped)) console.error(error);
};

export function changeAPassword() {
  changeAtAnAlarm().catch(tellUnlessItStopped);
}

export function closeTheTabsOfTheChanges() {
  tabs.closeEach().catch(tellUnlessItStopped);
}
