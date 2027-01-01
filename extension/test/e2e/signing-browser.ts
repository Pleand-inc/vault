import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

import { bytesToB64 } from "chrome-vault/src/crypto";
import {
  companyNotKeptYet,
  keepTheCompanies,
} from "chrome-vault/src/kept-companies";
import { fileOfThePublicSuffixes } from "chrome-vault/src/public-suffixes";
import { z } from "chrome-vault/src/schemas";
import {
  createVault,
  readEntries,
  validateVault,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import { reasonsOfNoAnswer } from "chrome-vault/src/words-of-a-passkey";
import {
  folderOfTheBuild,
  serverOfABuild,
} from "chrome-vault/test/copied-extension";
import type { VariablesOfABuild } from "chrome-vault/test/copied-extension";
import {
  findChrome,
  pixelsOfAPage,
  sleep,
  waitUntil,
} from "chrome-vault/test/e2e/changing-browser";
import type { PixelsOfAPage } from "chrome-vault/test/e2e/changing-browser";
import {
  giveTheHostsAHome,
  hostIn,
} from "chrome-vault/test/e2e/home-of-a-host";
import {
  buildTheProgramIn,
  programIn,
} from "chrome-vault/test/e2e/program-of-the-vault";
import { putTheServiceIn } from "chrome-vault/test/e2e/service-page";
import type { KindOfACall } from "chrome-vault/test/e2e/service-page";
import { storageArea } from "chrome-vault/test/fakes";
import { plain } from "code-checks/values/kind";
import { place } from "code-checks/values/places";
import type { Place } from "code-checks/values/places";
import { milliseconds } from "code-checks/values/time";
import puppeteer, { TargetType } from "puppeteer-core";
import type {
  Browser,
  Frame,
  HTTPRequest,
  KeyInput,
  Page,
  WebWorker,
} from "puppeteer-core";

export const passwordOfTheVault = "master pw of the passkeys";
const endOfTheScript = "/src/background.js";
const endOfTheQuestion = "/popup/passkey-question.html";
export const nameOfTheElement = "vault-passkey-question";

type Answer = (path: string) => {
  body: string;
  headers?: http.OutgoingHttpHeaders;
};

export const pageWith = (body: string) =>
  `<!doctype html><html lang="ko"><meta charset="utf-8"><title>서비스</title><input id="field"><input id="other">${body}` as const;

const answerOfAPlainPage = ((_path) => ({
  body: pageWith(""),
  headers: {},
})) satisfies Answer;

async function portOf(server: http.Server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(typeof address === "object" && address !== null);
  return address.port;
}

export type WayOfAnExtension =
  | "loaded again"
  | "turned off"
  | "turned on"
  | "removed";

export function recordTheUses() {
  const uses = new Array<string>();
  const told = new Array<string>();
  Object.assign(globalThis, { usesOfTheTests: uses, toldOfTheTests: told });
  if (globalThis.crypto?.subtle) {
    const { subtle } = crypto;
    const make = subtle.generateKey.bind(subtle);
    const sign = subtle.sign.bind(subtle);
    Object.assign(subtle, {
      generateKey: (...given: Parameters<typeof make>) => {
        uses.push("generateKey");
        return make(...given);
      },
      sign: (...given: Parameters<typeof sign>) => {
        uses.push("sign");
        return sign(...given);
      },
    });
  }
  const { runtime } = globalThis.chrome ?? {};
  if (!runtime?.sendMessage) return;
  const send = runtime.sendMessage.bind(runtime);
  Object.assign(runtime, {
    sendMessage: (message: unknown) =>
      send(message).then((answer: unknown) => {
        told.push(JSON.stringify([message, answer]));
        return answer;
      }),
  });
}

export const documentOf = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.outerHTML +
      [...document.querySelectorAll("input, textarea")]
        .map((field) => String(Reflect.get(field, "value")))
        .join("\n"),
  );

export const textsKeptIn = async (
  where: Page | Frame | WebWorker,
  name: string,
) =>
  z
    .array(z.string())
    .parse(
      JSON.parse(
        await where.evaluate(
          (at: string) => JSON.stringify(Reflect.get(globalThis, at)),
          name,
        ),
      ),
    );

export interface PartsOfAPage {
  recorder?: () => void;
  hasItsOwnAuthenticator?: boolean;
  answer?: Answer;
}

const endForAMessage = "Terminating renderer for bad IPC message";
const markOfAStop = "isToStop";
const longestReturnOfTheScript = 5000;
const mostStopsAgain = 3;

export class SigningBrowser {
  readonly folder = fs.mkdtempSync(path.join(os.tmpdir(), "vault-signing-"));
  readonly extension = path.join(this.folder, "extension");
  readonly program = programIn(this.folder);
  readonly file = path.join(this.folder, "data", "vault.json");
  readonly env = { ...process.env, VAULT_FILE: this.file };
  readonly errors = new Array<string>();
  readonly requestsOverTheNetwork = new Array<string>();
  private readonly home = path.join(this.folder, "home");
  private readonly profile = path.join(this.folder, "profile");
  private readonly logOfChrome = path.join(this.folder, "chrome.log");
  private readonly made = createVault(passwordOfTheVault, []);
  private readonly server = this.serverOfPages();
  private readonly otherServer = this.serverOfPages();
  private answerOf: Answer | undefined;
  private running: Browser | undefined;
  site = "";
  otherSite = "";
  id = "";

  private serverOfPages() {
    return http.createServer((request, response) => {
      const answer = this.answerOf ?? answerOfAPlainPage;
      const { body, headers } = answer(request.url ?? "/");
      response
        .writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          ...headers,
        })
        .end(body);
    });
  }

  putTheBuild(variables: VariablesOfABuild) {
    fs.rmSync(this.extension, { recursive: true, force: true });
    fs.cpSync(folderOfTheBuild(variables), this.extension, { recursive: true });
  }

  async prepare(variables: VariablesOfABuild = serverOfABuild) {
    buildTheProgramIn(this.folder);
    this.putTheBuild(variables);
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const hosts = path.join(this.profile, "NativeMessagingHosts");
    this.run("chrome", "connect", "--dir", hosts);
    giveTheHostsAHome(hosts, this.program, this.home);
    this.site = `http://localhost:${await portOf(this.server)}`;
    this.otherSite = `http://localhost:${await portOf(this.otherServer)}`;
  }

  async begin() {
    await this.browser.newPage();
    const pages = await this.browser.pages();
    await Promise.all(pages.slice(0, -1).map((page) => page.close()));
    await this.hold([]);
    await this.unlock();
    this.errors.length = 0;
  }

  async restart() {
    await this.running?.close();
    await waitUntil("Chrome starts again on its profile", () =>
      this.start().then(
        () => true,
        () => false,
      ),
    );
  }

  async beginOnANewProfile(parts: Parameters<SigningBrowser["start"]>[0] = {}) {
    await this.running?.close();
    for (const name of fs.readdirSync(this.profile))
      if (name !== "NativeMessagingHosts")
        fs.rmSync(path.join(this.profile, name), { recursive: true });
    await this.start(parts);
    await this.hold([]);
  }

  get browser() {
    assert.ok(this.running);
    return this.running;
  }

  hasEndedAProcessForItsMessage() {
    return (
      fs.existsSync(this.logOfChrome) &&
      fs.readFileSync(this.logOfChrome, "utf8").includes(endForAMessage)
    );
  }

  async start({ isWithoutTheExtension = false } = {}) {
    fs.rmSync(this.logOfChrome, { force: true });
    this.running = await puppeteer.launch({
      executablePath: findChrome(),
      headless: !process.env.HEADFUL,
      pipe: true,
      userDataDir: this.profile,
      enableExtensions: isWithoutTheExtension ? true : [this.extension],
      args: [
        "--no-first-run",
        "--no-default-browser-check",
        "--enable-logging",
        "--disable-features=HttpsUpgrades,HttpsFirstBalancedModeAutoEnable",
        "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost , EXCLUDE 127.0.0.1",
      ],
      env: { ...this.env, CHROME_LOG_FILE: this.logOfChrome },
    });
    if (!isWithoutTheExtension) await this.learnTheExtension();
  }

  async learnTheExtension() {
    await waitUntil("the script of the extension runs", async () => {
      const script = await this.script();
      this.id = new URL(script.url()).host;
      const isThere = script
        .evaluate(() => typeof chrome !== "undefined")
        .catch(() => false);
      return Promise.race([
        isThere,
        sleep(milliseconds.of(1000)).then(() => false),
      ]);
    });
  }

  async remove() {
    await this.running?.close();
    for (const server of [this.server, this.otherServer]) {
      server.closeAllConnections();
      server.close();
    }
    fs.rmSync(this.folder, { recursive: true, force: true, maxRetries: 10 });
  }

  async popupThatOpens(open: () => Promise<void>) {
    const address = this.address("popup/popup.html");
    const [target] = await Promise.all([
      this.browser.waitForTarget((each) => each.url() === address),
      open(),
    ]);
    return target.asPage();
  }

  async popupOver(page: Page) {
    await page.bringToFront();
    const installed = (await this.browser.extensions()).get(this.id);
    assert.ok(installed);
    return this.popupThatOpens(() => page.triggerExtensionAction(installed));
  }

  async whileTheWriteIsHeldBack(run: () => Promise<void>) {
    const script = await this.script();
    await script.evaluate(() => {
      const send = chrome.runtime.sendNativeMessage.bind(chrome.runtime);
      const released = new Promise((resolve) => {
        addEventListener("let-the-write-go", resolve, { once: true });
      });
      Object.assign(chrome.runtime, {
        sendNativeMessage: async (host: string, message: object) => {
          if (Reflect.get(message, "type") === "write") await released;
          return send(host, message).then((answer: unknown) => answer);
        },
      });
    });
    try {
      await run();
    } finally {
      await script.evaluate(() => {
        dispatchEvent(new Event("let-the-write-go"));
      });
    }
  }

  takeTheVaultAway() {
    fs.rmSync(this.file);
  }

  async withAFurtherPublicSuffix(suffix: string, run: () => Promise<void>) {
    const file = path.join(this.extension, fileOfThePublicSuffixes);
    const list = fs.readFileSync(file, "utf8");
    const start = "// ===BEGIN ICANN DOMAINS===\n";
    fs.writeFileSync(file, list.replace(start, `${start}${suffix}\n`));
    await this.restart();
    await this.unlock();
    try {
      await run();
    } finally {
      fs.writeFileSync(file, list);
      await this.restart();
    }
  }

  recordTheRequestsOf(page: Page) {
    page.on("request", (request) => {
      if (/^https?:/u.test(request.url()))
        this.requestsOverTheNetwork.push(request.url());
    });
  }

  async recordTheRequests() {
    const script = await this.script();
    await script.evaluate(() => {
      const asked = new Array<string>();
      const ask = fetch;
      Object.assign(globalThis, {
        addressesAsked: asked,
        fetch: (address: string, more?: RequestInit) => {
          asked.push(address);
          return ask(address, more);
        },
      });
    });
    return () => textsKeptIn(script, "addressesAsked");
  }

  async onThePageOfTheExtensions(what: WayOfAnExtension) {
    if (what === "removed") {
      await this.browser.uninstallExtension(this.id);
      return;
    }
    const page = await this.browser.newPage();
    await page.goto("chrome://extensions");
    await page.evaluate(
      what === "loaded again"
        ? (`chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true }).then(() => chrome.developerPrivate.reload("${this.id}", { failQuietly: true }))` as const)
        : (`chrome.management.setEnabled("${this.id}", ${what === "turned on"})` as const),
    );
    await page.close();
  }

  address(file: string) {
    return `chrome-extension://${this.id}/${file}` as const;
  }

  private targetOfTheScript() {
    return this.browser
      .targets()
      .findLast(
        (each) =>
          each.type() === TargetType.SERVICE_WORKER &&
          each.url().endsWith(endOfTheScript),
      );
  }

  async script() {
    await waitUntil("a script of the extension is there", () =>
      Boolean(this.targetOfTheScript()),
    );
    const worker = await this.targetOfTheScript()?.worker();
    assert.ok(worker);
    return worker;
  }

  private async standOfTheScript() {
    const session = await this.targetOfTheScript()?.createCDPSession();
    try {
      const said = await Promise.race([
        session?.send("Runtime.evaluate", {
          expression:
            `globalThis.${markOfAStop} ? "to stop" : typeof chrome === "undefined" ? "without chrome" : "whole"` as const,
        }),
        sleep(milliseconds.of(1000)),
      ]);
      return String(said?.result.value);
    } finally {
      await session?.detach().catch(() => undefined);
    }
  }

  private async stopWhatRunsWithoutChrome() {
    const session = await this.browser.target().createCDPSession();
    const { targetInfos } = await session.send("Target.getTargets");
    for (const { type, url, targetId } of targetInfos)
      if (type === "service_worker" && url.endsWith(endOfTheScript))
        await session.send("Target.closeTarget", { targetId });
    await session.detach();
  }

  async stopTheScript() {
    const script = await this.script();
    await script.evaluate((mark: string) => {
      Object.assign(globalThis, { [mark]: true });
    }, markOfAStop);
    await script.close();
    let stand = "";
    const isWhole = () =>
      waitUntil(
        "the script came back whole",
        async () => {
          stand = await this.standOfTheScript().catch(String);
          return stand === "whole";
        },
        longestReturnOfTheScript,
      ).then(
        () => true,
        () => false,
      );
    for (let again = 1; !(await isWhole()); again += 1) {
      assert.equal(stand, "without chrome", "the script did not come back");
      assert.ok(
        again <= mostStopsAgain,
        `the script had no chrome after ${mostStopsAgain} more stops`,
      );
      console.log(
        "  chrome 없이 다시 켜진 스크립트를 다시 멈춤:",
        `${again}번째` as const,
      );
      await this.stopWhatRunsWithoutChrome();
    }
  }

  bytes() {
    return fs.readFileSync(this.file, "utf8");
  }

  async hold(entries: Entry[]) {
    const { vault, dek } = await this.made;
    fs.writeFileSync(
      this.file,
      JSON.stringify(await writeEntries(vault, dek, entries)),
      { mode: 0o600 },
    );
  }

  async entries() {
    const { dek } = await this.made;
    return readEntries(validateVault(JSON.parse(this.bytes())), dek);
  }

  async unlock() {
    const { dek } = await this.made;
    const script = await this.script();
    await script.evaluate(
      (key: string) => chrome.storage.session.set({ dek: key }),
      bytesToB64(dek),
    );
  }

  async knowTheCompany(name: string) {
    const { vault, dek } = await this.made;
    const id = randomUUID();
    const kept = storageArea();
    await keepTheCompanies(
      {
        kind: "open",
        keyOfTheFile: dek,
        vault: vault.id,
        storage: kept,
      },
      { [id]: companyNotKeptYet(name) },
    );
    const script = await this.script();
    await script.evaluate(
      (items: Record<string, unknown>) => chrome.storage.local.set(items),
      Object.fromEntries(kept.data),
    );
    return id;
  }

  async pageOfTheExtension(file: string, recorder?: () => void) {
    const page = await this.browser.newPage();
    this.recordTheRequestsOf(page);
    page.on("pageerror", (error: unknown) =>
      this.errors.push(`${file}: ${String(error)}` as const),
    );
    if (recorder) await page.evaluateOnNewDocument(recorder);
    await waitUntil(`the page ${file} is open`, () =>
      page.goto(this.address(file)).then(
        () => true,
        () => false,
      ),
    );
    await page.bringToFront();
    return page;
  }

  async lock() {
    const script = await this.script();
    await script.evaluate(() => chrome.storage.session.remove("dek"));
  }

  async whileTheProgramDoesNotAnswer(run: () => Promise<void>) {
    const host = hostIn(this.home);
    const away = `${host}-away` as const;
    fs.renameSync(host, away);
    try {
      await run();
    } finally {
      fs.renameSync(away, host);
    }
  }

  async whileTheProgramTakesNoWrite(run: () => Promise<void>) {
    const folder = path.dirname(this.file);
    fs.chmodSync(folder, 0o500);
    try {
      await run();
    } finally {
      fs.chmodSync(folder, 0o700);
    }
  }

  run(...args: string[]) {
    return execFileSync(this.program, args, {
      cwd: this.folder,
      env: this.env,
    });
  }

  async pageAt(address: string, parts: PartsOfAPage = {}) {
    const { hasItsOwnAuthenticator = false, answer = answerOfAPlainPage } =
      parts;
    this.answerOf = answer;
    const page = await this.browser.newPage();
    this.recordTheRequestsOf(page);
    page.on("pageerror", (error: unknown) =>
      this.errors.push(`${address}: ${String(error)}` as const),
    );
    await page.evaluateOnNewDocument(putTheServiceIn, !hasItsOwnAuthenticator);
    if (parts.recorder) await page.evaluateOnNewDocument(parts.recorder);
    if (!address.startsWith(this.site)) {
      await page.setRequestInterception(true);
      page.on("request", (request: HTTPRequest) => {
        const url = new URL(request.url());
        if (url.protocol === "chrome-extension:") {
          void request.continue();
          return;
        }
        const { body, headers } = answer(url.pathname);
        void request.respond({
          status: 200,
          contentType: "text/html; charset=utf-8",
          headers,
          body,
        });
      });
    }
    await page.goto(address);
    await page.bringToFront();
    return page;
  }
}

export const madeToBeFound = {
  authenticatorSelection: { residentKey: "required" },
};

export async function authenticatorOf(page: Page) {
  const session = await page.createCDPSession();
  await session.send("WebAuthn.enable", { enableUI: false });
  const { authenticatorId } = await session.send(
    "WebAuthn.addVirtualAuthenticator",
    {
      options: {
        protocol: "ctap2",
        ctap2Version: "ctap2_1",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    },
  );
  return {
    refuseThePerson: () =>
      session.send("WebAuthn.setUserVerified", {
        authenticatorId,
        isUserVerified: false,
      }),
    held: async () =>
      (await session.send("WebAuthn.getCredentials", { authenticatorId }))
        .credentials,
  };
}

export async function startACall(
  page: Page | Frame,
  kind: KindOfACall,
  asked: object,
) {
  const number = await page.evaluate(
    (of: KindOfACall, text: string) => window.service.start(of, text),
    kind,
    JSON.stringify(asked),
  );
  return place.of(Number(number));
}

export const outcomeOf = (page: Page | Frame, number: Place) =>
  page.evaluate(
    (at: Place) => window.service.outcomes[Number(at)] ?? null,
    number,
  );

export async function settledOutcomeOf(page: Page | Frame, number: Place) {
  await waitUntil(`call ${plain(number)} is settled`, async () =>
    Boolean(await outcomeOf(page, number)),
  );
  const outcome = await outcomeOf(page, number);
  assert.ok(outcome);
  return outcome;
}

export const callsOfTheBrowserIn = (page: Page | Frame) =>
  page.evaluate(() => window.service.callsOfTheBrowser);

export const elementsIn = (page: Page) =>
  page.evaluate(
    (name: string) => document.querySelectorAll(name).length,
    nameOfTheElement,
  );

const longestAnswerToAPress = milliseconds.of(1000);

const pressThatMayRemoveItsFrame = (press: Promise<void>) =>
  Promise.race([press, sleep(longestAnswerToAPress)]);

export const pressTheKey = (page: Page, key: KeyInput) =>
  pressThatMayRemoveItsFrame(page.keyboard.press(key));

interface PointOfThePage {
  x: PixelsOfAPage;
  y: PixelsOfAPage;
}

export const pressAt = (page: Page, { x, y }: PointOfThePage) =>
  pressThatMayRemoveItsFrame(page.mouse.click(plain(x), plain(y)));

const framesOfAQuestion = (page: Page) =>
  page.frames().filter((frame) => frame.url().endsWith(endOfTheQuestion));

export const showsAQuestion = async (page: Page) =>
  (await framesOfAQuestion(page)
    .at(-1)
    ?.evaluate(() => document.querySelector("h1") !== null)
    .catch(() => false)) ?? false;

export async function questionIn(page: Page) {
  await waitUntil("the question is shown", () => showsAQuestion(page));
  const frame = framesOfAQuestion(page).at(-1);
  assert.ok(frame);
  return new ShownQuestion(page, frame);
}

export async function noQuestionIn(page: Page) {
  assert.equal(await elementsIn(page), 0);
  assert.equal(framesOfAQuestion(page).length, 0);
}

export class ShownQuestion {
  readonly page: Page;
  readonly frame: Frame;

  constructor(page: Page, frame: Frame) {
    this.page = page;
    this.frame = frame;
  }

  async text() {
    return this.frame.evaluate(() => document.body.innerText);
  }

  buttons() {
    return this.frame.evaluate(() =>
      [...document.querySelectorAll("button")].map(
        (button) => button.innerText,
      ),
    );
  }

  async waitForTheText(text: string) {
    await waitUntil(`the question says ${text}`, async () =>
      (await this.text()).includes(text),
    );
  }

  async pointOf(name: string) {
    const box = await this.page.evaluate((element: string) => {
      const { x, y } =
        document.querySelector(element)?.getBoundingClientRect() ??
        new DOMRect();
      return { x, y };
    }, nameOfTheElement);
    const button = await this.frame.evaluate((text: string) => {
      const found = [
        ...document.querySelectorAll<HTMLElement>("button, select"),
      ].find((each) => each.innerText.includes(text));
      if (!found) throw new Error(`no button ${text}`);
      found.scrollIntoView({ block: "nearest" });
      const { x, y, width, height } = found.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2 };
    }, name);
    return {
      x: pixelsOfAPage.of(box.x + button.x),
      y: pixelsOfAPage.of(box.y + button.y),
    };
  }

  private isDrawn() {
    return this.frame.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );
  }

  async press(name: string) {
    await this.isDrawn();
    await pressAt(this.page, await this.pointOf(name));
  }

  async pressWhenSeen(name: string) {
    await waitUntil(`a press on ${name} counts`, async () => {
      await sleep(milliseconds.of(900));
      await this.press(name);
      await sleep(milliseconds.of(100));
      const said = await this.text().catch(() => "");
      return !said.includes(reasonsOfNoAnswer["not-seen"]);
    });
  }
}
