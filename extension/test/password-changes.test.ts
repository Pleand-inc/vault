import assert from "node:assert/strict";
import path from "node:path";
import { beforeEach, test } from "node:test";

import type { ActInAPage } from "chrome-vault/src/act-in-a-page";
import { bytesToB64 } from "chrome-vault/src/crypto";
import type { HostRequest } from "chrome-vault/src/host";
import { tab } from "chrome-vault/src/kinds-of-numbers";
import type { Tab } from "chrome-vault/src/kinds-of-numbers";
import type { RecipesOfABuild } from "chrome-vault/src/recipes";
import { checkForUpdate } from "chrome-vault/src/update";
import {
  addressOfTheTestSite,
  bobAtTheTestSite,
  deviceAloneWith,
  loginThatIsDue,
} from "chrome-vault/test/changing-devices";
import { storageArea } from "chrome-vault/test/fakes";
import { recipesOfTheTests } from "chrome-vault/test/recipes-of-the-tests";
import { milliseconds } from "code-checks/values/time";

const { device } = await deviceAloneWith();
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
  readonly local = storageArea();
  reloads = 0;
  installed = "1.1.0";
  recipes: RecipesOfABuild = recipesOfTheTests;
  untilAPageAnswers: Promise<unknown> = Promise.resolve();
  letThePagesAnswer = () => {};

  holdThePages() {
    this.untilAPageAnswers = new Promise<void>((resolve) => {
      this.letThePagesAnswer = resolve;
    });
  }

  show(id: Tab, url: string) {
    this.tabs.set(id, url);
    this.activeTabs.splice(0, Infinity, id);
    for (const appears of this.whenATabAppears) appears({ id });
  }
}

const browser = new FakeBrowser();

const filesOfTheExtension = new Map<string, () => unknown>([
  ["recipes.json", () => browser.recipes],
  ["server.json", () => null],
  ["manifest.json", () => ({ version: browser.installed })],
]);

Object.assign(globalThis, {
  fetch: async (address: string) =>
    Response.json(
      filesOfTheExtension.get(path.posix.basename(address))?.() ?? null,
    ),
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
      async executeScript({ args: [, act] }: InjectedAct) {
        await browser.untilAPageAnswers;
        if (act.kind === "press" && act.isToClick) browser.atAPress();
        return [{ result: "done" }];
      },
    },
    runtime: {
      getURL: (file: string) => `chrome-extension://vault/${file}` as const,
      getManifest: () => ({ version: "1.1.0" }),
      reload() {
        browser.reloads += 1;
      },
      async sendNativeMessage(_: string, asked: HostRequest) {
        const { disk } = device.pages;
        if (asked.type === "read") return { ok: true, ...(await disk.file()) };
        if (asked.type === "write")
          await disk.write(asked.vault, asked.baseRevision);
        return { ok: true, revision: "r" };
      },
    },
  },
});

const { changeAPassword } = await import("chrome-vault/src/password-changes");

const settled = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 100);
  });

beforeEach(async () => {
  await device.hold([
    loginThatIsDue({ id: "x" }),
    loginThatIsDue({ id: "bob", username: bobAtTheTestSite }),
  ]);
  browser.session.data.set("dek", bytesToB64(device.dek));
  browser.opened.length = 0;
  browser.windows.splice(0, Infinity, { id: 1 });
  browser.untilAPageAnswers = Promise.resolve();
  browser.tabs.clear();
  browser.activeTabs.length = 0;
  browser.atAPress = () => {};
  browser.recipes = recipesOfTheTests;
  browser.local.data.clear();
  browser.session.data.delete("recipes.json");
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

async function endTheChange() {
  browser.letThePagesAnswer();
  await settled();
  assert.notEqual((await device.entryOf("x")).password, "old-secret-1");
}

test("an alarm of a browser without a window opens no tab and leaves the file", async () => {
  browser.windows.length = 0;
  const before = JSON.stringify(device.file());

  changeAPassword();
  await settled();

  assert.deepEqual(browser.opened, []);
  assert.equal(JSON.stringify(device.file()), before);
});

test("an alarm of an extension that was built without a file of words opens no tab and leaves the file", async () => {
  browser.recipes = null;
  const before = JSON.stringify(device.file());

  changeAPassword();
  await settled();

  assert.deepEqual(browser.opened, []);
  assert.equal(JSON.stringify(device.file()), before);
});

test("storages that hold a file of recipes with other words begin no change of the login of a shop", async () => {
  await device.hold([loginThatIsDue({ id: "x", username: "smplst" })]);
  const otherWords = { ...recipesOfTheTests, shopsOfCustomers: ["othermall"] };
  await browser.local.set({ "recipes.json": otherWords });
  await browser.session.set({ "recipes.json": otherWords });

  changeAPassword();
  await settled();

  assert.deepEqual(browser.opened, []);
  assert.equal((await device.entryOf("x")).password, "old-secret-1");
});

test("an alarm takes a kept password whose time passed out of the file, also of a login that no change is due for", async () => {
  const { change: _change, ...login } = loginThatIsDue({ id: "x" });
  await device.hold([
    {
      ...login,
      passwordKept: [
        { password: "gone", until: new Date(Date.now() - 1).toISOString() },
      ],
    },
  ]);

  changeAPassword();
  await settled();

  assert.equal((await device.entryOf("x")).passwordKept, undefined);
});

test("an alarm that comes while a change runs begins none, and the one after it changes the other login", async () => {
  browser.holdThePages();

  changeAPassword();
  await settled();
  changeAPassword();
  await settled();
  assert.deepEqual(browser.opened, [1]);
  assert.deepEqual([...browser.tabs], [[1, `${addressOfTheTestSite}/sign-in`]]);

  browser.letThePagesAnswer();
  await settled();
  assert.equal((await device.entryOf("x")).passwordToChangeSince, undefined);
  assert.notEqual((await device.entryOf("x")).password, "old-secret-1");
  assert.equal((await device.entryOf("bob")).password, "old-secret-1");

  changeAPassword();
  await settled();
  assert.deepEqual(browser.opened, [1, 2]);
  assert.notEqual((await device.entryOf("bob")).password, "old-secret-1");
  assert.equal(browser.tabs.size, 0);
});

test("a tab with a page of the site that appears at a press is closed, and the tab of the person is active again", async () => {
  browser.show(tabOfThePerson, anotherSite);
  showAtTheFirstPress(pageOfTheSite);

  changeAPassword();
  await settled();

  assert.deepEqual([...browser.tabs.keys()], [tabOfThePerson, 1]);
  assert.deepEqual(browser.activeTabs, [tabOfThePerson]);
  await endTheChange();
});

test("a tab that appears at a press while the person is at the site stays, and the change goes on", async () => {
  browser.show(tabOfThePerson, `${addressOfTheTestSite}/elsewhere`);
  showAtTheFirstPress(pageOfTheSite);

  changeAPassword();
  await settled();
  await endTheChange();

  assert.deepEqual([...browser.tabs.keys()], [tabOfThePerson, tabThatAppears]);
});

test("a tab of another site at a press and one of the site two seconds after a press stay", async (t) => {
  browser.show(tabOfThePerson, anotherSite);
  showAtTheFirstPress(anotherSite);

  changeAPassword();
  await settled();
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 2_000 });
  browser.show(tabThatAppearsLater, pageOfTheSite);
  await settled();
  await endTheChange();

  assert.deepEqual(
    [...browser.tabs.keys()],
    [tabOfThePerson, tabThatAppears, tabThatAppearsLater],
  );
});

test("the session holds the number of the tab of a change and nothing else of it", async () => {
  browser.holdThePages();
  const names = [...browser.session.data.keys()];

  changeAPassword();
  await settled();

  assert.deepEqual(
    [...browser.session.data].filter(
      ([name]) => !names.includes(name) || name === "tabs-of-the-changes",
    ),
    [["tabs-of-the-changes", [1]]],
  );
  browser.letThePagesAnswer();
  await settled();
  assert.deepEqual(browser.session.data.get("tabs-of-the-changes"), []);
});

test("an installed version waits for the end of a change and is loaded at the first check after it", async () => {
  browser.holdThePages();
  assert.equal(await checkForUpdate({ throttleMs: tenSeconds }), "none");
  browser.installed = "1.1.1";

  changeAPassword();
  await settled();

  assert.equal(await checkForUpdate({ throttleMs: tenSeconds }), "none");
  assert.equal(browser.reloads, 0);

  browser.letThePagesAnswer();
  await settled();
  assert.equal(await checkForUpdate({ throttleMs: tenSeconds }), "reload");
  assert.equal(browser.reloads, 1);
});
