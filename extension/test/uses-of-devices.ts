import type { TestContext } from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";

import { oneAtATime } from "chrome-vault/src/match-turns";
import { readTheUsesOn } from "chrome-vault/src/reading-of-uses";
import type { DeviceThatReadsUses } from "chrome-vault/src/reading-of-uses";
import { Stopped } from "chrome-vault/src/stopped";
import { UsesEachHour } from "chrome-vault/src/uses-each-hour";
import { keysSeenIn, usesIn } from "chrome-vault/src/uses-of-a-key";
import type { Entry } from "chrome-vault/src/vault";
import {
  deviceThatChanges,
  serverWithTheWords,
} from "chrome-vault/test/changing-devices";
import type { TimeAgo } from "chrome-vault/test/changing-devices";
import { sharedCompany } from "chrome-vault/test/company-devices";
import { millisecondsMoved } from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import {
  MatchingDevice,
  entryOf,
  firstDevice,
  twoDevicesThatMatched,
} from "chrome-vault/test/match-devices";
import {
  NeonOfTheTests,
  ofTheProject,
  ofU,
} from "chrome-vault/test/neon-of-the-tests";
import {
  issuersOfTheTests,
  shopsOfTheTests,
} from "chrome-vault/test/recipes-of-the-tests";
import { plain } from "code-checks/values/kind";

process.env["TZ"] = "Asia/Seoul";

export const addressOfNeon = "https://console.neon.tech/";
export const threeInTheAfternoon = "2026-12-26T15:00:00+09:00";
export const aServer = "203.0.113.7";
export const anotherServer = "198.51.100.24";
export const oneMinute = 60_000;
export const oneHour = 60 * oneMinute;
export const oneDay = 24 * oneHour;

export const keyOfNeon = (fields: Partial<Entry> = {}) =>
  ({
    ...entryOf("neon-chat", "key-1"),
    url: addressOfNeon,
    username: "",
    kind: "key",
    scheme: "bearer",
    ...fields,
  }) satisfies Entry;

export const keyOfAnotherService = (title: string, fields: Partial<Entry>) => {
  const { createdAt: _, ...key } = keyOfNeon({
    title,
    url: "https://api.example.com/",
  });
  return { ...key, ...fields } satisfies Entry;
};

export const makerOfNeon = (fields: Partial<Entry> = {}) =>
  ({
    ...entryOf("neon-maker", "maker-key-1"),
    url: addressOfNeon,
    username: "",
    kind: "key",
    scheme: "bearer",
    level: "maker",
    ...fields,
  }) satisfies Entry;

export const timeOn = (fake: ServerOfTheTests) => new Date(plain(fake.now()));

export function moveTo(fake: ServerOfTheTests, time: string) {
  fake.advance(millisecondsMoved.of(Date.parse(time) - plain(fake.now())));
}

const fiftyTurns = async () => {
  for (let turn = 0; turn < 50; turn += 1) await nextTurn();
  return "running" as const;
};

export async function whileTheTimersRun(t: TestContext, run: Promise<unknown>) {
  const over = run.then(() => "over" as const);
  while ((await Promise.race([over, fiftyTurns()])) === "running")
    t.mock.timers.tick(1_000);
}

async function unlessItStopped(run: Promise<void>) {
  try {
    await run;
  } catch (error) {
    if (!(error instanceof Stopped)) throw error;
  }
}

export class UsesOfADevice {
  readonly device: MatchingDevice;
  readonly neon: NeonOfTheTests;
  readonly match: DeviceThatReadsUses["match"];
  readonly alarmsMadeFor = new Array<string>();
  readonly shownOnTheIcon = new Array<string>();
  private readonly eachHour: UsesEachHour;

  constructor(device: MatchingDevice, neon: NeonOfTheTests) {
    this.device = device;
    this.neon = neon;
    this.match = oneAtATime(() => device.match());
    this.eachHour = new UsesEachHour({
      ...this.asADevice(),
      issuers: issuersOfTheTests.issuers,
      alarmAt: async (when) => {
        this.alarmsMadeFor.push(new Date(plain(when)).toISOString());
      },
      showHowManyKeysGotAMark: async (count) => {
        this.shownOnTheIcon.push(plain(count) > 0 ? String(plain(count)) : "");
      },
    });
  }

  get icon() {
    return this.shownOnTheIcon.at(-1) ?? "";
  }

  alarmOrOpening() {
    return unlessItStopped(this.eachHour.readWhenAnHourPassed());
  }

  async alarmAnHourLater() {
    this.device.fake.advance(millisecondsMoved.of(oneHour));
    await this.alarmOrOpening();
  }

  theListIsShown() {
    return this.eachHour.seeTheMarks();
  }

  async linesAskedIn(run: () => Promise<unknown>) {
    const before = this.neon.asked.length;
    await run();
    return this.neon.asked.slice(before).map(({ line }) => line);
  }

  asADevice() {
    return {
      ...deviceThatChanges(this.device, this.match),
      way: { fetch: this.neon.fetch },
    } satisfies DeviceThatReadsUses;
  }

  alarm() {
    return unlessItStopped(readTheUsesOn(this.asADevice()));
  }

  async alarmAfter(length: TimeAgo) {
    this.device.fake.advance(millisecondsMoved.of(plain(length)));
    await this.alarm();
  }

  async seen(id: string) {
    return keysSeenIn(await this.device.entryOf(id));
  }

  async lines(id: string) {
    return usesIn(await this.device.entryOf(id));
  }
}

export function neonAt(fake: ServerOfTheTests) {
  moveTo(fake, threeInTheAfternoon);
  const neon = new NeonOfTheTests(() => timeOn(fake));
  neon.takes("key-1", ofTheProject, "chat-1");
  neon.takes("maker-key-1", ofU, "maker");
  return neon;
}

export async function deviceWithNeon(...entries: Entry[]) {
  const fake = serverWithTheWords();
  const { device } = await firstDevice(fake, entries);
  await device.match();
  const neon = neonAt(fake);
  return { fake, device, neon, uses: new UsesOfADevice(device, neon) };
}

export async function deviceWithoutAnAccount(...entries: Entry[]) {
  const fake = serverWithTheWords();
  const device = new MatchingDevice(fake);
  await device.hold(entries);
  const neon = neonAt(fake);
  return { fake, device, neon, uses: new UsesOfADevice(device, neon) };
}

export async function twoDevicesWithNeon(...entries: Entry[]) {
  const fake = serverWithTheWords();
  const { one: d1, two: d2 } = await twoDevicesThatMatched(fake, entries);
  const neon = neonAt(fake);
  return {
    fake,
    d1,
    d2,
    neon,
    uses: new UsesOfADevice(d1, neon),
    usesOfD2: new UsesOfADevice(d2, neon),
  };
}

export async function companyWithNeon(...entries: Entry[]) {
  const shared = await sharedCompany();
  const { fake, company, d1 } = shared;
  fake.giveTheWords(shopsOfTheTests);
  await d1.add(
    ...entries.map(
      (entry) => ({ ...entry, company: company.id }) satisfies Entry,
    ),
  );
  await d1.match();
  const neon = neonAt(fake);
  return { ...shared, neon, uses: new UsesOfADevice(d1, neon) };
}

export type RunWithNeon = Awaited<ReturnType<typeof deviceWithNeon>>;

export const inSeoul = (time: string) => `${time}:00+09:00` as const;

export const timeOf = (time: string) => new Date(inSeoul(time)).toISOString();

export function isUsedAt(
  { fake, neon }: RunWithNeon,
  time: string,
  from = aServer,
) {
  moveTo(fake, inSeoul(time));
  neon.isUsedFrom("key-1", from);
}

export async function alarmAt({ fake, uses }: RunWithNeon, time: string) {
  moveTo(fake, inSeoul(time));
  await uses.alarm();
}

export async function givesTheValueOfChatTwo(
  { device, neon, fake }: RunWithNeon,
  id: string,
) {
  neon.takes("key-2", ofTheProject, "chat-2");
  await device.change(id, {
    password: "key-2",
    passwordChangedAt: timeOn(fake).toISOString(),
  });
}
