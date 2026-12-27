import type { DeviceOfTheKeyChanges } from "chrome-vault/src/change-of-a-key";
import {
  failureOfAKeyIn,
  keyBeingMadeIn,
} from "chrome-vault/src/fields-of-a-key-change";
import { issuersOfTheBuild } from "chrome-vault/src/issuers";
import { changeTheKeysOf } from "chrome-vault/src/keys-at-an-alarm";
import { keysAtTheIssuerIn } from "chrome-vault/src/keys-at-the-issuer";
import { oneAtATime } from "chrome-vault/src/match-turns";
import { Stopped } from "chrome-vault/src/stopped";
import type { Entry } from "chrome-vault/src/vault";
import {
  agoFromTheStart,
  deviceThatChanges,
  oneDay,
  serverWithTheWords,
  timeAgo,
} from "chrome-vault/test/changing-devices";
import type { TimeAgo } from "chrome-vault/test/changing-devices";
import { sharedCompany } from "chrome-vault/test/company-devices";
import {
  entryOf,
  firstDevice,
  twoDevicesThatMatched,
} from "chrome-vault/test/match-devices";
import type { MatchingDevice } from "chrome-vault/test/match-devices";
import { shopsOfTheTests } from "chrome-vault/test/recipes-of-the-tests";
import { TestIssuer } from "chrome-vault/test/test-issuer";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

export const addressOfTheKeys = "https://localhost:47319/";

export const keyThatIsDue = (fields: Partial<Entry> = {}) =>
  ({
    ...entryOf("db-dev", "old-key-1"),
    url: addressOfTheKeys,
    username: "",
    kind: "key",
    scheme: "bearer",
    change: { issuer: "test-issuer", days: 30 },
    passwordChangedAt: agoFromTheStart(timeAgo.of(31 * oneDay)),
    ...fields,
  }) satisfies Entry;

export const makerOfTheTests = (fields: Partial<Entry> = {}) =>
  ({
    ...entryOf("db-maker", "maker-key-1"),
    url: addressOfTheKeys,
    username: "",
    kind: "key",
    scheme: "bearer",
    level: "maker",
    ...fields,
  }) satisfies Entry;

export class KeyChangesOfADevice {
  readonly device: MatchingDevice;
  readonly issuer: TestIssuer;
  readonly match: DeviceOfTheKeyChanges["match"];

  constructor(device: MatchingDevice, issuer: TestIssuer) {
    this.device = device;
    this.issuer = issuer;
    this.match = oneAtATime(() => device.match());
  }

  asADevice() {
    return {
      ...deviceThatChanges(this.device, this.match),
      issuers: issuersOfTheBuild({ fetch: this.issuer.fetch }),
    } satisfies DeviceOfTheKeyChanges;
  }

  async alarm() {
    try {
      await changeTheKeysOf(this.asADevice());
    } catch (error) {
      if (!(error instanceof Stopped)) throw error;
    }
  }

  async alarmAfter(time: TimeAgo) {
    this.device.fake.advance(milliseconds.of(plain(time)));
    await this.alarm();
  }

  async stands(id: string) {
    const entry = await this.device.entryOf(id);
    return {
      password: entry.password,
      being: keyBeingMadeIn(entry),
      failure: failureOfAKeyIn(entry),
      listed: keysAtTheIssuerIn(entry).map(({ password }) => password),
    };
  }
}

export const issuerOfKAndM = () => new TestIssuer("old-key-1", "maker-key-1");

export async function oneDeviceWithKeys(...entries: Entry[]) {
  const fake = serverWithTheWords();
  const { device } = await firstDevice(fake, entries);
  await device.match();
  const issuer = issuerOfKAndM();
  return {
    fake,
    device,
    issuer,
    changes: new KeyChangesOfADevice(device, issuer),
  };
}

export async function twoDevicesWithKeys(...entries: Entry[]) {
  const fake = serverWithTheWords();
  const { one: d1, two: d2, key } = await twoDevicesThatMatched(fake, entries);
  const issuer = issuerOfKAndM();
  return {
    fake,
    d1,
    d2,
    key,
    issuer,
    changes: new KeyChangesOfADevice(d1, issuer),
    changesOfD2: new KeyChangesOfADevice(d2, issuer),
  };
}

export async function companyWithKeys(...entries: Entry[]) {
  const shared = await sharedCompany();
  const { fake, company, d1, e1 } = shared;
  fake.giveTheWords(shopsOfTheTests);
  await d1.add(
    ...entries.map(
      (entry) => ({ ...entry, company: company.id }) satisfies Entry,
    ),
  );
  await d1.match();
  await e1.match();
  const issuer = issuerOfKAndM();
  return {
    ...shared,
    issuer,
    changes: new KeyChangesOfADevice(d1, issuer),
    changesOfE1: new KeyChangesOfADevice(e1, issuer),
  };
}
