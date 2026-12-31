import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { beforeEach, test } from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";

import type { ActInAPage } from "chrome-vault/src/act-in-a-page";
import { bytesToB64 } from "chrome-vault/src/crypto";
import { periodOfTheChange } from "chrome-vault/src/entry-screens";
import type { HostRequest } from "chrome-vault/src/host";
import { tab } from "chrome-vault/src/kinds-of-numbers";
import type { Tab } from "chrome-vault/src/kinds-of-numbers";
import { recipesOfADevice } from "chrome-vault/src/recipes";
import { MARK_OF_A_WRITE } from "chrome-vault/src/store";
import { checkForUpdate } from "chrome-vault/src/update";
import { howTheChangeStands } from "chrome-vault/src/words-of-a-change";
import {
  nameOfTheWordsOfTheShopsOf,
  wordsOfTheShopsOn,
} from "chrome-vault/src/words-of-the-shops";
import {
  addressOfTheTestSite,
  bobAtTheTestSite,
  loginThatIsDue,
  oneDeviceWith,
} from "chrome-vault/test/changing-devices";
import { millisecondsMoved } from "chrome-vault/test/fake-server";
import { storageArea } from "chrome-vault/test/fakes";
import {
  builtRecipesOfTheTests,
  shopsOfTheTests,
} from "chrome-vault/test/recipes-of-the-tests";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

const { device, fake } = await oneDeviceWith();
fake.advance(millisecondsMoved.of(Date.now() - plain(fake.now())));

const recipesOfThePopup = async () =>
  recipesOfADevice(
    await wordsOfTheShopsOn(device.holder()),
    builtRecipesOfTheTests,
  );

const idOfX = randomUUID();
const idOfBob = randomUUID();
const tenSeconds = milliseconds.of(10_000);

interface AddressOfATab {
  url: string;
}

interface ChangeOfATab {
  url?: string;
  active?: boolean;
}

interface InjectedAct {
  args: [hosts: string[], act: ActInAPage];
}

class FakeBrowser {
  readonly windows = [{ id: 1 }];
  readonly tabs = new Map<Tab, string>();
  readonly activeTabs = new Array<Tab>();
  readonly opened = new Array<Tab>();
  readonly whenATabAppears = new Array<(tab: { id: Tab }) => void>();
  atAPress = () => {};
  readonly session = storageArea();
  readonly local = device.pages.storage;
  readonly sentToTheHost = new Array<HostRequest>();
  readonly givenToThePages = new Array<InjectedAct["args"]>();
  reloads = 0;
  installed = "1.1.0";
  untilAPageAnswers: Promise<unknown> | undefined;
  isAPageHeld = false;
  letThePagesAnswer = () => {};

  holdThePages() {
    this.untilAPageAnswers = new Promise<void>((resolve) => {
      this.letThePagesAnswer = resolve;
    });
  }

  async answerOfAPage() {
    this.isAPageHeld = this.untilAPageAnswers !== undefined;
    await this.untilAPageAnswers;
  }

  show(id: Tab, url: string) {
    this.tabs.set(id, url);
    this.activeTabs.splice(0, Infinity, id);
    for (const appears of this.whenATabAppears) appears({ id });
  }
}

const browser = new FakeBrowser();

const filesOfTheExtension = new Map<string, () => unknown>([
  ["recipes.json", () => builtRecipesOfTheTests],
  ["server.json", () => null],
  ["manifest.json", () => ({ version: browser.installed })],
]);

Object.assign(globalThis, {
  fetch: async (...sent: Parameters<typeof fetch>) => {
    const request = new Request(...sent);
    if (request.url.startsWith(fake.settings.address))
      return fake.fetch(request);
    return Response.json(
      filesOfTheExtension.get(path.posix.basename(request.url))?.() ?? null,
    );
  },
  chrome: {
    storage: { session: browser.session, local: browser.local },
    windows: { getAll: async () => browser.windows },
    tabs: {
      onCreated: {
        addListener: browser.whenATabAppears.push.bind(browser.whenATabAppears),
      },
      async query() {
        return browser.activeTabs.flatMap((id) => [
          { id, url: browser.tabs.get(id) },
        ]);
      },
      async create({ url }: AddressOfATab) {
        const id = tab.of(browser.opened.length + 1);
        browser.opened.push(id);
        browser.tabs.set(id, url);
        return { id };
      },
      async update(id: Tab, { url, active }: ChangeOfATab) {
        if (url !== undefined) browser.tabs.set(id, url);
        if (active === true) browser.activeTabs.splice(0, Infinity, id);
      },
      async get(id: Tab) {
        const url = browser.tabs.get(id);
        if (url === undefined) throw new Error("No tab with that id");
        return { id, url };
      },
      async remove(id: Tab) {
        browser.tabs.delete(id);
      },
    },
    scripting: {
      async executeScript({ args }: InjectedAct) {
        const [, act] = args;
        browser.givenToThePages.push(args);
        await browser.answerOfAPage();
        if (act.kind === "press" && act.isToClick) browser.atAPress();
        return [{ result: "done" }];
      },
    },
    runtime: {
      getURL: (file: string) => `chrome-extension://vault/${file}` as const,
      getManifest: () => ({ version: "1.1.0" }),
      getPlatformInfo: async () => ({ os: "mac" }),
      reload() {
        browser.reloads += 1;
      },
      async sendNativeMessage(_: string, asked: HostRequest) {
        const { disk } = device.pages;
        browser.sentToTheHost.push(asked);
        if (asked.type === "read") return { ok: true, ...(await disk.file()) };
        if (asked.type === "write")
          await disk.write(asked.vault, asked.baseRevision);
        return { ok: true, revision: "r" };
      },
    },
  },
});

const { changeAPassword } = await import("chrome-vault/src/password-changes");
const { matchOnThisDevice } = await import("chrome-vault/src/matches");

async function until(holds: () => boolean) {
  const last = Date.now() + 20_000;
  while (!holds()) {
    assert.ok(Date.now() < last, "what the test waits for did not come");
    await nextTurn();
  }
}

const untilAPageIsHeld = () => until(() => browser.isAPageHeld);

beforeEach(async () => {
  await device.hold([
    loginThatIsDue({ id: idOfX }),
    loginThatIsDue({ id: idOfBob, username: bobAtTheTestSite }),
  ]);
  browser.session.data.set("dek", bytesToB64(device.dek));
  browser.opened.length = 0;
  browser.windows.splice(0, Infinity, { id: 1 });
  browser.untilAPageAnswers = undefined;
  browser.isAPageHeld = false;
  browser.tabs.clear();
  browser.activeTabs.length = 0;
  browser.atAPress = () => {};
  for (const { data } of [browser.local, browser.session])
    for (const name of ["recipes.json", "words"]) data.delete(name);
});

const tabOfThePerson = tab.of(90);
const tabThatAppears = tab.of(91);
const tabThatAppearsLater = tab.of(92);
const anotherSite = "https://www.example.com/";
const pageOfTheSite = `${addressOfTheTestSite}/beside` as const;

function showAtTheFirstPress(url: string) {
  browser.atAPress = () => {
    browser.atAPress = () => {};
    browser.holdThePages();
    browser.show(tabThatAppears, url);
  };
}

async function endTheChange(change: Promise<void>) {
  browser.letThePagesAnswer();
  await change;
  assert.notEqual((await device.entryOf(idOfX)).password, "old-secret-1");
}

test("an alarm of a browser without a window opens no tab and leaves the file", async () => {
  browser.windows.length = 0;
  const before = JSON.stringify(device.file());

  await changeAPassword();

  assert.deepEqual(browser.opened, []);
  assert.equal(JSON.stringify(device.file()), before);
});

test("storages that hold another list of words in clear begin no change of the login of a shop and give it no choice", async () => {
  const ofAShop = loginThatIsDue({ id: idOfX, username: "smplst" });
  await device.hold([ofAShop]);
  const inClear = { "recipes.json": ["othermall"], words: ["othermall"] };
  await browser.local.set(inClear);
  await browser.session.set(inClear);

  await changeAPassword();

  assert.deepEqual(browser.opened, []);
  assert.equal((await device.entryOf(idOfX)).password, "old-secret-1");
  assert.equal(periodOfTheChange(ofAShop, await recipesOfThePopup()), null);
});

test("no storage but the list itself, no line of the console, no message to the native host, no act in a page, no other entry of the file and no text of the edit screen holds a word of the shops", async (t) => {
  const written = new Array<unknown>();
  for (const name of ["log", "error", "warn", "info", "debug"] as const)
    t.mock.method(console, name, (...line: unknown[]) => written.push(line));
  const x = loginThatIsDue({ id: idOfX });
  await device.hold([x, loginThatIsDue({ id: idOfBob, username: "smplst" })]);
  browser.sentToTheHost.length = 0;

  await changeAPassword();

  const changed = await device.entryOf(idOfX);
  assert.notEqual(changed.password, "old-secret-1");
  const nameOfTheList = nameOfTheWordsOfTheShopsOf(device.holder().vault);
  assert.ok(browser.local.data.has(nameOfTheList));
  const recipes = await recipesOfThePopup();
  assert.notEqual(browser.sentToTheHost.length, 0);
  assert.notEqual(browser.givenToThePages.length, 0);
  const everything = JSON.stringify([
    written,
    browser.sentToTheHost,
    browser.givenToThePages,
    [...browser.local.data].filter(([name]) => name !== nameOfTheList),
    [...browser.session.data],
    (await device.entries()).filter(({ id }) => id !== idOfBob),
    periodOfTheChange(changed, recipes),
    howTheChangeStands(
      changed,
      { entries: [changed], recipes, isConnected: true },
      new Date(),
    ),
  ]);
  for (const word of shopsOfTheTests)
    for (const form of [
      word,
      Buffer.from(word).toString("base64").replace(/=+$/u, ""),
      Buffer.from(word).toString("base64url"),
    ])
      assert.equal(everything.includes(form), false);
});

test("an alarm takes a kept password whose time passed out of the file, also of a login that no change is due for", async () => {
  const { change: _change, ...login } = loginThatIsDue({ id: idOfX });
  await device.hold([
    {
      ...login,
      passwordKept: [
        { password: "gone", until: new Date(Date.now() - 1).toISOString() },
      ],
    },
  ]);

  await changeAPassword();

  assert.equal((await device.entryOf(idOfX)).passwordKept, undefined);
});

test("an alarm that comes while a change runs begins none, and the one after it changes the other login", async () => {
  browser.holdThePages();

  const change = changeAPassword();
  await untilAPageIsHeld();
  await changeAPassword();
  assert.deepEqual(browser.opened, [1]);
  assert.deepEqual([...browser.tabs], [[1, `${addressOfTheTestSite}/sign-in`]]);

  await endTheChange(change);
  assert.equal((await device.entryOf(idOfX)).passwordToChangeSince, undefined);
  assert.equal((await device.entryOf(idOfBob)).password, "old-secret-1");

  await changeAPassword();
  assert.deepEqual(browser.opened, [1, 2]);
  assert.notEqual((await device.entryOf(idOfBob)).password, "old-secret-1");
  assert.equal(browser.tabs.size, 0);
});

test("a tab with a page of the site that appears at a press is closed, and the tab of the person is active again", async () => {
  browser.show(tabOfThePerson, anotherSite);
  showAtTheFirstPress(pageOfTheSite);

  const change = changeAPassword();
  await untilAPageIsHeld();
  await until(() => browser.activeTabs[0] === tabOfThePerson);

  assert.deepEqual([...browser.tabs.keys()], [tabOfThePerson, 1]);
  assert.deepEqual(browser.activeTabs, [tabOfThePerson]);
  await endTheChange(change);
});

test("a tab that appears at a press while the person is at the site stays, and the change goes on", async () => {
  browser.show(tabOfThePerson, `${addressOfTheTestSite}/elsewhere`);
  showAtTheFirstPress(pageOfTheSite);

  const change = changeAPassword();
  await untilAPageIsHeld();
  await endTheChange(change);

  assert.deepEqual([...browser.tabs.keys()], [tabOfThePerson, tabThatAppears]);
});

test("a tab of another site at a press and one of the site two seconds after a press stay", async (t) => {
  browser.show(tabOfThePerson, anotherSite);
  showAtTheFirstPress(anotherSite);

  const change = changeAPassword();
  await untilAPageIsHeld();
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 2_000 });
  browser.show(tabThatAppearsLater, pageOfTheSite);
  await endTheChange(change);

  assert.deepEqual(
    [...browser.tabs.keys()],
    [tabOfThePerson, tabThatAppears, tabThatAppearsLater],
  );
});

test("the session holds the number of the tab of a change and nothing else of it", async () => {
  await matchOnThisDevice();
  browser.holdThePages();
  const names = new Set([...browser.session.data.keys(), MARK_OF_A_WRITE]);

  const change = changeAPassword();
  await untilAPageIsHeld();

  assert.deepEqual(
    [...browser.session.data].filter(
      ([name]) => !names.has(name) || name === "tabs-of-the-changes",
    ),
    [["tabs-of-the-changes", [1]]],
  );
  await endTheChange(change);
  assert.deepEqual(browser.session.data.get("tabs-of-the-changes"), []);
});

test("an installed version waits for the end of a change and is loaded at the first check after it", async () => {
  browser.holdThePages();
  assert.equal(await checkForUpdate({ throttleMs: tenSeconds }), "none");
  browser.installed = "1.1.1";

  const change = changeAPassword();
  await untilAPageIsHeld();

  assert.equal(await checkForUpdate({ throttleMs: tenSeconds }), "none");
  assert.equal(browser.reloads, 0);

  await endTheChange(change);
  assert.equal(await checkForUpdate({ throttleMs: tenSeconds }), "reload");
  assert.equal(browser.reloads, 1);
});
