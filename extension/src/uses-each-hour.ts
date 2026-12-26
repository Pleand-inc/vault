import { FileOfAChange, openedOn } from "chrome-vault/src/file-of-a-change";
import type { Issuers } from "chrome-vault/src/issuers";
import { issuersOfADevice } from "chrome-vault/src/keys-to-change";
import {
  countOfKeysWithAMark,
  moment,
} from "chrome-vault/src/kinds-of-numbers";
import type {
  CountOfKeysWithAMark,
  Moment,
} from "chrome-vault/src/kinds-of-numbers";
import {
  keepAsSeen,
  keysWithANewMarkAmong,
  marksCarriedBy,
  marksSeenIn,
} from "chrome-vault/src/marks-seen";
import { entriesInUse } from "chrome-vault/src/moves";
import { readTheUsesOn } from "chrome-vault/src/reading-of-uses";
import type { DeviceThatReadsUses } from "chrome-vault/src/reading-of-uses";
import { wordsOfTheShopsOn } from "chrome-vault/src/words-of-the-shops";
import { plain } from "code-checks/values/kind";

export interface DeviceThatReadsEachHour extends DeviceThatReadsUses {
  issuers: Issuers;
  alarmAt: (when: Moment) => Promise<void>;
  showHowManyKeysGotAMark: (count: CountOfKeysWithAMark) => Promise<void>;
}

const nameOfTheLastBeginning = "uses-read-since";
const timeBetweenTwoReadings = 60 * 60_000;

export class UsesEachHour {
  private readonly device: DeviceThatReadsEachHour;
  private isReading = false;
  private lastCount = Promise.resolve();

  constructor(device: DeviceThatReadsEachHour) {
    this.device = device;
  }

  async readWhenAnHourPassed() {
    if (this.isReading) return;
    this.isReading = true;
    try {
      if (await this.beginsNow()) await this.readAndCount();
    } finally {
      this.isReading = false;
    }
  }

  seeTheMarks() {
    return this.inTurn(async () => {
      const carried = await this.marksCarried();
      if (carried === null) return;
      await keepAsSeen(this.device.local, carried);
      await this.device.showHowManyKeysGotAMark(countOfKeysWithAMark.of(0));
    });
  }

  private async beginsNow() {
    const { device } = this;
    if ((await device.keyOfTheFile()) === null) return false;
    const next = await this.nextBeginning();
    if (next !== null) {
      await device.alarmAt(next);
      return false;
    }
    const now = plain(device.now());
    await device.local.set({ [nameOfTheLastBeginning]: now });
    await device.alarmAt(moment.of(now + timeBetweenTwoReadings));
    return true;
  }

  private async nextBeginning() {
    const { [nameOfTheLastBeginning]: kept } = await this.device.local.get(
      nameOfTheLastBeginning,
    );
    if (!moment.is(kept)) return null;
    const passed = plain(this.device.now()) - plain(kept);
    return passed >= 0 && passed < timeBetweenTwoReadings
      ? moment.of(plain(kept) + timeBetweenTwoReadings)
      : null;
  }

  private async readAndCount() {
    try {
      await readTheUsesOn(this.device);
    } finally {
      await this.count();
    }
  }

  private count() {
    return this.inTurn(async () => {
      const carried = await this.marksCarried();
      if (carried === null) return;
      await this.device.showHowManyKeysGotAMark(
        keysWithANewMarkAmong(carried, await marksSeenIn(this.device.local)),
      );
    });
  }

  private async marksCarried() {
    const holder = await openedOn(this.device);
    if (holder === null) return null;
    const file = new FileOfAChange(this.device, holder);
    return marksCarriedBy(entriesInUse(await file.entries()), {
      held: issuersOfADevice(
        await wordsOfTheShopsOn(holder),
        this.device.issuers,
      ),
      now: file.now(),
    });
  }

  private inTurn(run: () => Promise<void>) {
    const ran = this.lastCount.then(run);
    this.lastCount = ran.catch(() => undefined);
    return ran;
  }
}
