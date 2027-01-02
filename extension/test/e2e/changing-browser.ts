import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import type http from "node:http";
import os from "node:os";
import path from "node:path";

import { bytesToB64 } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import { tab as numberOfATab } from "chrome-vault/src/kinds-of-numbers";
import type { Tab } from "chrome-vault/src/kinds-of-numbers";
import {
  longestTimeOfAStep,
  timeBetweenTwoLooks,
} from "chrome-vault/src/steps-of-a-change";
import {
  createVault,
  readEntries,
  validateVault,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Entry, Vault } from "chrome-vault/src/vault";
import { keepTheWordsOfTheShops } from "chrome-vault/src/words-of-the-shops";
import {
  DeviceOfTheTests,
  codeGivenOn,
  keyToKeep,
  listOfDevices,
} from "chrome-vault/test/account-pages";
import { folderOfTheBuild } from "chrome-vault/test/copied-extension";
import { siteOfTheTests } from "chrome-vault/test/e2e/changing-site";
import { giveTheHostsAHome } from "chrome-vault/test/e2e/home-of-a-host";
import {
  buildTheProgramIn,
  programIn,
} from "chrome-vault/test/e2e/program-of-the-vault";
import {
  serverThatGives,
  whatWasSentWith,
} from "chrome-vault/test/e2e/server-that-gives";
import {
  millisecondsMoved,
  serverOfTheTests,
} from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import { shopsOfTheTests } from "chrome-vault/test/recipes-of-the-tests";
import { kindOf, plain } from "code-checks/values/kind";
import type { Kind } from "code-checks/values/kind";
import { finite } from "code-checks/values/sets";
import { milliseconds } from "code-checks/values/time";
import type { Milliseconds } from "code-checks/values/time";
import puppeteer, { TargetType } from "puppeteer-core";
import type {
  Browser,
  EvaluateFunc,
  Page,
  Target,
  TargetFilterCallback,
} from "puppeteer-core";

type AlarmOfTheChanges = "change-passwords" | "change-keys";

export const pixelsOfAPage = kindOf(["pixelsOfAPage"], finite);

export type PixelsOfAPage = Kind<typeof pixelsOfAPage>;

const passwordOfTheVault = "master pw of the changes";
const endOfTheScript = "/src/background.js";
const longerThanAStep = milliseconds.of(longestTimeOfAStep + 1000);
const waitsOfOneStep = 3;

export const sleep = (length: Milliseconds) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, plain(length));
  });

const longestWait = 15_000;
export const longestWaitForAStep = longestTimeOfAStep + longestWait;

export async function waitUntil(
  what: string,
  holds: () => Promise<boolean> | boolean,
  limit = longestWait,
) {
  const end = Date.now() + limit;
  while (Date.now() < end) {
    if (await holds()) return;
    await sleep(milliseconds.of(50));
  }
  throw new Error(`not in time: ${what}`);
}

export function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const root = path.join(os.homedir(), ".cache/puppeteer/chrome");
  const found = fs
    .readdirSync(root)
    .toSorted()
    .toReversed()
    .flatMap((build) => [
      path.join(
        root,
        build,
        "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
      ),
      path.join(root, build, "chrome-linux64/chrome"),
    ])
    .find((candidate) => fs.existsSync(candidate));
  assert.ok(found, "no Chrome for Testing");
  return found;
}

interface VaultToConnect {
  vault: Vault;
  dek: Bytes;
}

export class ServerOfTheChanges {
  isAway = true;
  private fake: ServerOfTheTests | undefined;
  private device: DeviceOfTheTests | undefined;
  private readonly server = serverThatGives((request) =>
    this.answerTo(request),
  );

  async listen() {
    await new Promise<void>((resolve) => {
      this.server.listen(0, "127.0.0.1", () => resolve());
    });
    const address = this.server.address();
    assert.ok(address !== null && typeof address === "object");
    this.fake = serverOfTheTests({
      address: `http://127.0.0.1:${address.port}` as const,
    });
    this.fake.giveTheWords(shopsOfTheTests);
  }

  async itemsOfADeviceWith({ vault, dek }: VaultToConnect) {
    const device = new DeviceOfTheTests(this.fakeOfNow());
    this.device = device;
    const holder = { ...device.vault(vault.id), keyOfTheFile: dek };
    device.holder = holder;
    const { page, screen } = await codeGivenOn(device);
    listOfDevices(await page.confirmKept(keyToKeep(screen), true));
    await keepTheWordsOfTheShops(holder, shopsOfTheTests);
    return Object.fromEntries(device.storage.data);
  }

  async accountOfTheDevice() {
    assert.ok(this.device);
    return {
      fake: this.fakeOfNow(),
      address: this.device.address,
      keyOfTheAccount: await this.device.keyOfTheAccount(),
    };
  }

  close() {
    this.server.close();
    this.server.closeAllConnections();
  }

  fakeOfNow() {
    assert.ok(this.fake);
    this.fake.advance(
      millisecondsMoved.of(Date.now() - plain(this.fake.now())),
    );
    return this.fake;
  }

  private async answerTo(request: http.IncomingMessage) {
    const sent = await whatWasSentWith(request);
    if (this.isAway) return new Response("{}", { status: 503 });
    const fake = this.fakeOfNow();
    return fake.fetch(`${fake.settings.address}${request.url}`, sent);
  }
}

export class ChangingBrowser {
  readonly folder = fs.mkdtempSync(path.join(os.tmpdir(), "vault-change-"));
  readonly extension = path.join(this.folder, "extension");
  readonly linesOfTheConsole = new Array<string>();
  readonly errors = new Array<string>();
  private readonly program = programIn(this.folder);
  private readonly file = path.join(this.folder, "data", "vault.json");
  private readonly profile = path.join(this.folder, "profile");
  private readonly env = { ...process.env, VAULT_FILE: this.file };
  readonly server = new ServerOfTheChanges();
  private readonly made = createVault(passwordOfTheVault, []);
  private running: Browser | undefined;
  private id = "";

  prepare() {
    buildTheProgramIn(this.folder);
    fs.cpSync(folderOfTheBuild({}), this.extension, { recursive: true });
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    execFileSync(
      this.program,
      ["chrome", "connect", "--dir", this.folderOfTheHosts],
      { cwd: this.folder, env: this.env },
    );
    giveTheHostsAHome(
      this.folderOfTheHosts,
      this.program,
      path.join(this.folder, "home"),
    );
  }

  get folderOfTheHosts() {
    return path.join(this.profile, "NativeMessagingHosts");
  }

  get browser() {
    assert.ok(this.running);
    return this.running;
  }

  private launched(further: string[], targetFilter?: TargetFilterCallback) {
    return puppeteer.launch({
      executablePath: findChrome(),
      headless: !process.env.HEADFUL,
      pipe: true,
      userDataDir: this.profile,
      enableExtensions: [this.extension],
      args: [
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-features=HttpsUpgrades,HttpsFirstBalancedModeAutoEnable",
        "--host-resolver-rules=MAP www.example.com:80 127.0.0.1:47318, MAP www.example.com:443 127.0.0.1:9, MAP console.neon.tech 127.0.0.1:9",
        ...further,
      ],
      env: this.env,
      targetFilter,
    });
  }

  async startWithoutADebuggerOnTheScript() {
    this.running = await this.launched(
      [],
      (target) => target.type() !== TargetType.SERVICE_WORKER,
    );
  }

  async start(...further: string[]) {
    this.running = await this.launched(further);
    const script = await this.script();
    this.id = new URL(script.url()).host;
    await waitUntil("the script of the extension runs", () =>
      script.evaluate(() => typeof chrome !== "undefined"),
    );
    return script;
  }

  async connect() {
    await this.server.listen();
    const items = await this.server.itemsOfADeviceWith(await this.made);
    const script = await this.script();
    await script.evaluate(
      (given: typeof items) => chrome.storage.local.set(given),
      items,
    );
  }

  async end() {
    await this.running?.close();
    this.running = undefined;
  }

  async remove() {
    await this.end();
    this.server.close();
    fs.rmSync(this.folder, { recursive: true, force: true });
  }

  address(file: string) {
    return `chrome-extension://${this.id}/${file}` as const;
  }

  async script() {
    const target = await this.browser.waitForTarget(
      (each) =>
        each.type() === TargetType.SERVICE_WORKER &&
        each.url().endsWith(endOfTheScript),
    );
    const worker = await target.worker();
    assert.ok(worker);
    return worker;
  }

  async recordItsReloadInPlaceOfReloading() {
    const script = await this.script();
    await script.evaluate(() => {
      Object.assign(chrome.runtime, {
        reload: () => Object.assign(globalThis, { hasReloaded: true }),
      });
    });
  }

  async hasReloaded() {
    const script = await this.script();
    return script.evaluate(() => "hasReloaded" in globalThis);
  }

  async listenToTheConsole() {
    const script = await this.script();
    script.on("console", (message) =>
      this.linesOfTheConsole.push(message.text()),
    );
  }

  async letTheDebuggerMeetATabBeforeItIsClosed() {
    const script = await this.script();
    await script.evaluate(() => {
      const remove = chrome.tabs.remove.bind(chrome.tabs);
      Object.assign(chrome.tabs, {
        remove: async (id: Tab) => {
          await new Promise((resolve) => {
            setTimeout(resolve, 100);
          });
          await remove(Number(id));
        },
      });
    });
  }

  async letTheClockBeMoved() {
    const script = await this.script();
    await script.evaluate(() => {
      if ("aheadOfTheClock" in globalThis) return;
      const real = Date.now.bind(Date);
      Object.assign(globalThis, { aheadOfTheClock: 0 });
      Date.now = () =>
        real() + Number(Reflect.get(globalThis, "aheadOfTheClock"));
    });
    await script.evaluate((timeOfAWait: Milliseconds) => {
      if ("waitsOfTheSteps" in globalThis) return;
      const wait = setTimeout;
      Object.assign(globalThis, {
        waitsOfTheSteps: 0,
        setTimeout: (run: () => void, length?: Milliseconds) => {
          if (length === timeOfAWait)
            Object.assign(globalThis, {
              waitsOfTheSteps:
                Number(Reflect.get(globalThis, "waitsOfTheSteps")) + 1,
            });
          return wait(run, length === undefined ? undefined : Number(length));
        },
      });
    }, milliseconds.of(timeBetweenTwoLooks));
  }

  private async waitsOfTheSteps() {
    const script = await this.script();
    return script.evaluate(() =>
      Number(Reflect.get(globalThis, "waitsOfTheSteps")),
    );
  }

  private async hasLoadedTheTabOfTheChange() {
    const [id] = await this.numbersOfTheTabs();
    if (id === undefined) return false;
    const script = await this.script();
    return script.evaluate(
      async (tab: Tab) =>
        (await chrome.tabs.get(Number(tab))).status === "complete",
      id,
    );
  }

  async skipTheStepThatWaits() {
    await waitUntil("the tab of the change is loaded", () =>
      this.hasLoadedTheTabOfTheChange(),
    );
    const before = await this.waitsOfTheSteps();
    await waitUntil(
      "a step of the change waits",
      async () => (await this.waitsOfTheSteps()) >= before + waitsOfOneStep,
    );
    await this.skip(longerThanAStep);
  }

  async skip(length: Milliseconds) {
    const script = await this.script();
    await script.evaluate((added: Milliseconds) => {
      const before = Number(Reflect.get(globalThis, "aheadOfTheClock"));
      Object.assign(globalThis, { aheadOfTheClock: before + Number(added) });
    }, length);
  }

  async alarm(name: AlarmOfTheChanges = "change-passwords") {
    this.server.isAway = false;
    const script = await this.script();
    await script.evaluate(
      (given: AlarmOfTheChanges) =>
        chrome.alarms.create(given, { delayInMinutes: 0.001 }),
      name,
    );
  }

  async numbersOfTheTabs() {
    const script = await this.script();
    const numbers = await script.evaluate(async () => {
      const name = "tabs-of-the-changes";
      const { [name]: stored } = await chrome.storage.session.get(name);
      return Array.isArray(stored) ? stored.map(Number) : [];
    });
    return numbers.map((number) => numberOfATab.of(number));
  }

  async tabs() {
    const script = await this.script();
    return script.evaluate(async () =>
      (await chrome.tabs.query({})).map(({ id, active, windowId }) => ({
        id,
        active,
        windowId,
      })),
    );
  }

  bytes() {
    return fs.readFileSync(this.file, "utf8");
  }

  async hold(entries: Entry[]) {
    this.server.isAway = true;
    const { vault, dek } = await this.made;
    const latest = fs.existsSync(this.file)
      ? validateVault(JSON.parse(this.bytes()))
      : vault;
    fs.writeFileSync(
      this.file,
      JSON.stringify(await writeEntries(latest, dek, entries)),
      { mode: 0o600 },
    );
  }

  async entries() {
    const { dek } = await this.made;
    return readEntries(validateVault(JSON.parse(this.bytes())), dek);
  }

  async login(id: string) {
    const found = (await this.entries()).find((entry) => entry.id === id);
    assert.ok(found);
    return found;
  }

  watch(page: Page) {
    page.on("pageerror", (error: unknown) =>
      this.errors.push(`${page.url()}: ${String(error)}` as const),
    );
    return page;
  }

  async pageAt(address: string) {
    const page = this.watch(await this.browser.newPage());
    await page.goto(address);
    return page;
  }

  private isThePopup(target: Target) {
    return target.url() === this.address("popup/popup.html");
  }

  popupIsOpen() {
    return this.browser.targets().some((target) => this.isThePopup(target));
  }

  async popupAfter(opens: () => Promise<unknown>) {
    const [target] = await Promise.all([
      this.browser.waitForTarget((each) => this.isThePopup(each), {
        timeout: 5000,
      }),
      opens(),
    ]);
    const popup = this.watch(await target.asPage());
    await shows(popup, () =>
      [...document.querySelectorAll<HTMLElement>(".screen")].some(
        (screen) => !screen.hidden,
      ),
    );
    return popup;
  }

  async popupOver(tab: Page) {
    await tab.bringToFront();
    const installed = (await this.browser.extensions()).get(this.id);
    assert.ok(installed);
    return this.popupAfter(() => tab.triggerExtensionAction(installed));
  }

  async typeTheMasterPasswordIn(page: Page, field = "#unlock-password") {
    await page.type(field, passwordOfTheVault);
    await page.keyboard.press("Enter");
  }

  async lock() {
    const script = await this.script();
    await script.evaluate(() => chrome.storage.session.remove("dek"));
  }

  async whileAFurtherAccountDoesNotOpen(act: () => Promise<void>) {
    const folder = `${this.file}.further` as const;
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, `${"0".repeat(32)}.json`), "{}");
    try {
      await act();
    } finally {
      fs.rmSync(folder, { recursive: true, force: true });
    }
  }

  async unlockWithoutAPage() {
    const { dek } = await this.made;
    const script = await this.script();
    await script.evaluate(
      (given: string) => chrome.storage.session.set({ dek: given }),
      bytesToB64(dek),
    );
  }

  async unlock(address = `${siteOfTheTests}/elsewhere`) {
    const site = await this.pageAt(address);
    const popup = await this.popupOver(site);
    await popup.type("#unlock-password", passwordOfTheVault);
    await popup.click("#btn-unlock");
    await popup.waitForSelector("#screen-list:not([hidden])");
    await popup.close();
    await site.close();
  }

  async editOver(tab: Page, id: string) {
    const popup = await this.popupOver(tab);
    await popup.waitForSelector("#screen-list:not([hidden])");
    await popup.locator(`.entry[data-id="${id}"] .entry-main`).click();
    await popup.waitForSelector("#screen-edit:not([hidden])");
    return popup;
  }

  async popupInATabBeside(tab: Page, width: PixelsOfAPage) {
    const page = this.watch(await this.browser.newPage());
    const address = this.address("popup/popup.html");
    await waitUntil("the popup is open in a tab", () =>
      page.goto(address).then(
        () => page.url() === address,
        () => false,
      ),
    );
    await page.setViewport({ width: plain(width), height: 600 });
    await tab.bringToFront();
    await page.reload();
    return page;
  }

  async editInATabBeside(tab: Page, id: string, width: PixelsOfAPage) {
    const page = await this.popupInATabBeside(tab, width);
    const main = `.entry[data-id="${id}"] .entry-main` as const;
    await shows(page, (at) => document.querySelector(at) !== null, main);
    await page.$eval(main, (button) => {
      if (button instanceof HTMLElement) button.click();
    });
    await shows(
      page,
      () => document.querySelector("#screen-edit:not([hidden])") !== null,
    );
    return page;
  }
}

export async function comeToAndPress(popup: Page, button: string) {
  await popup.$eval(button, (part) =>
    part.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  await popup.click(button);
}

export const partsThatAreCutOff = (page: Page, parts: string) =>
  page.evaluate((selector) => {
    const { scrollWidth, clientWidth } = document.documentElement;
    const isOutside = [...document.querySelectorAll(selector)]
      .filter((each) => each.getClientRects().length > 0)
      .filter((each) => {
        const { left, right } = each.getBoundingClientRect();
        return (
          left < 0 ||
          right > clientWidth ||
          (each.tagName !== "SELECT" &&
            each.tagName !== "OPTION" &&
            getComputedStyle(each).display !== "inline" &&
            each.scrollWidth > each.clientWidth + 1)
        );
      })
      .map((each) => each.textContent);
    return {
      width: clientWidth,
      isScrolled: scrollWidth > clientWidth,
      isOutside,
    };
  }, parts);

export const shows = <Params extends unknown[]>(
  page: Page,
  holds: EvaluateFunc<Params>,
  ...args: Params
) => page.waitForFunction(holds, { polling: 100, timeout: 15_000 }, ...args);
