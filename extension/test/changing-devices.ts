import assert from "node:assert/strict";

import type { ActInAPage, AnswerOfAPage } from "chrome-vault/src/act-in-a-page";
import {
  changeWhatIsDue,
  takeOutWhatPassed,
} from "chrome-vault/src/change-of-a-password";
import type { DeviceOfTheChanges } from "chrome-vault/src/change-of-a-password";
import type { DeviceThatChanges } from "chrome-vault/src/file-of-a-change";
import { moment } from "chrome-vault/src/kinds-of-numbers";
import { oneAtATime } from "chrome-vault/src/match-turns";
import type { ThingOfAPage } from "chrome-vault/src/recipes";
import type {
  ActWithALimit,
  AddressOfATab,
  TabOfAChange,
} from "chrome-vault/src/steps-of-a-change";
import { Stopped } from "chrome-vault/src/stopped";
import type { Entry } from "chrome-vault/src/vault";
import { sharedCompany } from "chrome-vault/test/company-devices";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import {
  entryOf,
  firstDevice,
  twoDevicesThatMatched,
} from "chrome-vault/test/match-devices";
import type { MatchingDevice } from "chrome-vault/test/match-devices";
import {
  builtRecipesOfTheTests,
  shopsOfTheTests,
} from "chrome-vault/test/recipes-of-the-tests";
import { kindOf, plain } from "code-checks/values/kind";
import type { Kind } from "code-checks/values/kind";
import { finite } from "code-checks/values/sets";

export const oneHour = 60 * 60_000;
export const oneDay = 24 * oneHour;
export const startOfTheTests = Date.parse("2026-12-22T03:00:00Z");

export const timeAgo = kindOf(["timeAgo"], finite);

export type TimeAgo = Kind<typeof timeAgo>;

export const agoFromTheStart = (ago: TimeAgo) =>
  new Date(startOfTheTests - plain(ago)).toISOString();

export const addressOfTheTestSite = "http://localhost:47318";
export const aliceAtTheTestSite = "alice@example.com";
export const bobAtTheTestSite = "bob@example.com";

export const loginThatIsDue = (fields: Partial<Entry> = {}) =>
  ({
    ...entryOf("시험 사이트", "old-secret-1"),
    url: addressOfTheTestSite,
    username: aliceAtTheTestSite,
    change: { recipe: "test-site", days: 30 },
    passwordChangedAt: agoFromTheStart(timeAgo.of(31 * oneDay)),
    ...fields,
  }) satisfies Entry;

interface ShownPage {
  selectors: string[];
  texts: string[];
}

const pages = {
  empty: { selectors: [], texts: [] },
  signIn: { selectors: ["#user", "#password", "#sign-in"], texts: [] },
  signedIn: { selectors: ["#signed-in"], texts: [] },
  newPassword: {
    selectors: ["#new-password", "#repeated-password", "#change"],
    texts: ["새 비밀번호를 정해 주세요"],
  },
  changed: { selectors: ["#changed"], texts: ["비밀번호를 바꿨어요"] },
  anotherAnswer: { selectors: [], texts: ["잠시 기다려 주세요"] },
} satisfies Record<string, ShownPage>;

export class TestSite {
  readonly passwords = new Map([
    [aliceAtTheTestSite, "old-secret-1"],
    [bobAtTheTestSite, "old-secret-1"],
  ]);
  readonly asked = new Array<string>();
  readonly newPasswords = new Array<string>();
  readonly signIns = new Array<string>();
  readonly atARequest = new Map<string, () => Promise<unknown>>();
  hostsOfTheRecipe = ["localhost:47318"];
  tabsOpened = 0;
  tabsOpen = 0;
  isTheButtonDisabled = false;
  takesTheNewPassword = true;
  confirms = true;
  answersThePress = true;

  async request(line: string) {
    this.asked.push(line);
    await this.atARequest.get(line)?.();
  }

  givenPassword() {
    const given = this.newPasswords.at(-1);
    assert.ok(given, "the site got no new password");
    return given;
  }
}

function thingOf(act: ActInAPage) {
  if (act.kind === "look") return act.thing;
  return act.kind === "fill" ? act.field : act;
}

class FakeTab implements TabOfAChange {
  private readonly site: TestSite;
  private readonly clock: Pick<DeviceOfTheChanges, "now">;
  private page: ShownPage = pages.empty;
  private values = new Map<string, string>();
  private person: string | null = null;
  private isOpen = false;

  constructor(site: TestSite, clock: Pick<DeviceOfTheChanges, "now">) {
    this.site = site;
    this.clock = clock;
  }

  async open(address: string) {
    if (!this.isOpen) {
      this.isOpen = true;
      this.site.tabsOpened += 1;
      this.site.tabsOpen += 1;
    }
    const { pathname } = new URL(address);
    this.page = pages.empty;
    this.values = new Map();
    await this.site.request(`GET ${pathname}` as const);
    if (pathname === "/sign-in") this.page = pages.signIn;
    else if (this.person !== null) this.page = pages.newPassword;
  }

  async shows() {
    if (!this.isOpen || this.site.tabsOpen === 0)
      return { kind: "closed" } satisfies AddressOfATab;
    return {
      kind: "shown",
      address: addressOfTheTestSite,
    } satisfies AddressOfATab;
  }

  async acts({ hosts, act, milliseconds }: ActWithALimit) {
    assert.deepEqual(hosts, this.site.hostsOfTheRecipe);
    assert.ok(plain(milliseconds) >= 0 && plain(this.clock.now()) > 0);
    return this.answerTo(act);
  }

  async close() {
    if (this.isOpen && this.site.tabsOpen > 0) this.site.tabsOpen -= 1;
    this.isOpen = false;
  }

  private has(thing: ThingOfAPage) {
    return "selector" in thing
      ? this.page.selectors.includes(thing.selector)
      : this.page.texts.some((text) => text.includes(thing.text));
  }

  private async answerTo(act: ActInAPage) {
    const isDisabled =
      act.kind === "press" &&
      act.selector === "#change" &&
      this.site.isTheButtonDisabled;
    if (!this.has(thingOf(act)) || isDisabled)
      return "waits" satisfies AnswerOfAPage;
    if (act.kind === "fill")
      this.values.set(act.field.selector, act.field.value);
    if (act.kind !== "press" || !act.isToClick)
      return "done" satisfies AnswerOfAPage;
    if (act.selector === "#sign-in") {
      await this.signIn();
      return "done" satisfies AnswerOfAPage;
    }
    await this.change();
    return this.site.answersThePress ? ("done" satisfies AnswerOfAPage) : null;
  }

  private async signIn() {
    const user = this.values.get("#user") ?? "";
    const password = this.values.get("#password") ?? "";
    this.site.signIns.push(user);
    await this.site.request("POST /sign-in");
    const isTaken = this.site.passwords.get(user) === password;
    this.person = isTaken ? user : null;
    this.page = isTaken ? pages.signedIn : pages.anotherAnswer;
  }

  private async change() {
    const password = this.values.get("#new-password") ?? "";
    assert.equal(this.values.get("#repeated-password"), password);
    this.site.newPasswords.push(password);
    if (this.site.takesTheNewPassword && this.person !== null)
      this.site.passwords.set(this.person, password);
    this.page =
      this.site.takesTheNewPassword && this.site.confirms
        ? pages.changed
        : pages.anotherAnswer;
    await this.site.request("POST /password");
  }
}

export const deviceThatChanges = (
  device: MatchingDevice,
  match: DeviceThatChanges["match"],
) =>
  ({
    ...device.pages.disk,
    keyOfTheFile: async () => (device.isLocked ? null : device.dek),
    local: device.pages.storage,
    match,
    now: device.fake.now,
    wait: async (waited) => {
      device.fake.advance(waited);
    },
  }) satisfies DeviceThatChanges;

export class ChangesOfADevice {
  readonly device: MatchingDevice;
  readonly site: TestSite;
  readonly match: DeviceOfTheChanges["match"];
  recipes = builtRecipesOfTheTests;
  clockIsAheadBy = 0;

  constructor(device: MatchingDevice, site: TestSite) {
    this.device = device;
    this.site = site;
    this.match = oneAtATime(() => device.match());
  }

  async alarm() {
    const before = this.site.tabsOpened;
    const device = this.asADevice();
    try {
      await takeOutWhatPassed(device);
      await changeWhatIsDue(device);
    } catch (error) {
      if (!(error instanceof Stopped)) throw error;
    }
    return { began: this.site.tabsOpened > before };
  }

  asADevice() {
    const { device } = this;
    const now = () => moment.of(plain(device.fake.now()) + this.clockIsAheadBy);
    return {
      ...deviceThatChanges(device, this.match),
      recipes: async () => this.recipes,
      tab: () => new FakeTab(this.site, { now }),
      now,
    } satisfies DeviceOfTheChanges;
  }
}

export function serverWithTheWords() {
  const fake = serverOfTheTests();
  fake.giveTheWords(shopsOfTheTests);
  return fake;
}

export async function oneDeviceWith(...entries: Entry[]) {
  const fake = serverWithTheWords();
  const { device } = await firstDevice(fake, entries);
  await device.match();
  const site = new TestSite();
  return { fake, device, site, changes: new ChangesOfADevice(device, site) };
}

export async function twoDevicesWith(...entries: Entry[]) {
  const fake = serverWithTheWords();
  const { one: d1, two: d2, key } = await twoDevicesThatMatched(fake, entries);
  const site = new TestSite();
  return {
    fake,
    d1,
    d2,
    key,
    site,
    changes: new ChangesOfADevice(d1, site),
    changesOfD2: new ChangesOfADevice(d2, site),
  };
}

export async function companyWith(login: Entry) {
  const shared = await sharedCompany();
  const { fake, company, d1, e1 } = shared;
  fake.giveTheWords(shopsOfTheTests);
  const entry = { ...login, company: company.id } satisfies Entry;
  await d1.add(entry);
  await d1.match();
  await e1.match();
  const site = new TestSite();
  return {
    ...shared,
    entry,
    site,
    changes: new ChangesOfADevice(d1, site),
    changesOfE1: new ChangesOfADevice(e1, site),
  };
}
