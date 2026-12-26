import { matchOnThisDevice } from "chrome-vault/src/matches";
import { showHowManyKeysGotAMark } from "chrome-vault/src/number-on-the-icon";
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
  wayToAServer,
} from "chrome-vault/src/this-device";
import { withoutAReload } from "chrome-vault/src/update";
import { UsesEachHour } from "chrome-vault/src/uses-each-hour";
import { plain } from "code-checks/values/kind";

export const USES_ALARM = "read-the-uses";

const uses = new UsesEachHour({
  ...clockOfThisDevice,
  keyOfTheFile: getSessionDek,
  file: readVaultFile,
  write: writeVaultFile,
  local: storageOf(chrome.storage.local),
  issuers: issuersOfThisDevice,
  match: matchOnThisDevice,
  way: wayToAServer,
  alarmAt: (when) => chrome.alarms.create(USES_ALARM, { when: plain(when) }),
  showHowManyKeysGotAMark,
});

export function readTheUsesWhenAnHourPassed() {
  withoutAReload(() => uses.readWhenAnHourPassed()).catch((error: unknown) => {
    if (!(error instanceof Stopped)) console.error(error);
  });
}

export const seeTheMarksOfTheKeys = () => uses.seeTheMarks();
