import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

import type { Row } from "chrome-vault/src/account";
import {
  accept,
  allowKeys,
  connectAFurtherAccount,
  connectAfterTheQuestion,
  connectTheCommands,
  headingOfTheOtherAccounts,
  headingOfTheMacs,
  messagesOfTheMacs,
  questionOfAnotherAccount,
  questionOfTheEndOfAMac,
  theCommandsAreConnected,
  thisMac,
  anotherDeviceApprovesNow,
  compareWithThePageOfTheDevice,
  deviceOfAMember,
  endInACompany,
  headingOfTheDevicesOfACompany,
  headingOfTheDevicesThatWait,
  labelOfTheRootToCompare,
  noOtherDeviceApproves,
  noOtherDeviceHoldsTheKey,
  nobodyApprovesButThisDeviceMay,
  questionOfApprovingOnThisDevice,
  questionOfTheEndInACompany,
  sentenceOfTheEndInACompany,
  sentenceOfTheEntriesKeptAsOnesOfThePerson,
  sentenceOfTheRemovedEntries,
  sentencesOfACompany,
  theNeedOfTheCompaniesIsNotKnown,
} from "chrome-vault/src/account-words";
import { keyOfTheQuestionsOf } from "chrome-vault/src/asking-device-keys";
import { base64UrlOf } from "chrome-vault/src/base64url";
import { connectionOf } from "chrome-vault/src/connection";
import type { StorageOfAConnection } from "chrome-vault/src/connection";
import { bytesToB64 } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import { bytesStoredAs } from "chrome-vault/src/device-keys";
import {
  openedFurtherVault,
  validateFurtherVault,
} from "chrome-vault/src/further-vault";
import {
  countOfEntries,
  moment,
  version,
} from "chrome-vault/src/kinds-of-numbers";
import type { CountOfEntries, Moment } from "chrome-vault/src/kinds-of-numbers";
import { passkeyIn } from "chrome-vault/src/passkey-of-a-service";
import type { SettingsOfTheServer } from "chrome-vault/src/server-settings";
import { messageThatStartsAMatch } from "chrome-vault/src/state-of-the-match";
import type { OutcomeOfAMatch } from "chrome-vault/src/state-of-the-match";
import {
  STATE_OF_THE_COMPANIES,
  STATE_OF_THE_MATCH,
} from "chrome-vault/src/store";
import {
  createVault,
  readEntries,
  unlockWithPassword,
  unlockWithRecoveryKey,
  validateVault,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Entry, Vault } from "chrome-vault/src/vault";
import {
  answeredAfterActingWith,
  furtherDeviceOf,
} from "chrome-vault/test/account-pages";
import { askingMacOf } from "chrome-vault/test/asking-mac";
import { entryWith } from "chrome-vault/test/asks-of-a-service";
import { bytesOf } from "chrome-vault/test/authenticators";
import {
  endsTheDevice,
  firstDeviceAt,
  leaves,
  rootsOf,
  setMember,
} from "chrome-vault/test/company-devices";
import type { MemberDevice } from "chrome-vault/test/company-devices";
import { fingerprintByNode } from "chrome-vault/test/company-keys-by-node";
import { takeTheServerOutOfTheConnection } from "chrome-vault/test/connections-of-an-earlier-version";
import { folderOfTheBuild } from "chrome-vault/test/copied-extension";
import { waitUntil } from "chrome-vault/test/e2e/changing-browser";
import { cliTerminalOf } from "chrome-vault/test/e2e/cli-terminal";
import { giveTheHostsAHome } from "chrome-vault/test/e2e/home-of-a-host";
import { MacWithCommands } from "chrome-vault/test/e2e/mac-with-commands";
import {
  buildTheProgramIn,
  programIn,
} from "chrome-vault/test/e2e/program-of-the-vault";
import { putTheServiceIn } from "chrome-vault/test/e2e/service-page";
import {
  documentOf,
  pageWith,
  recordTheUses,
  textsKeptIn,
} from "chrome-vault/test/e2e/signing-browser";
import { Visit } from "chrome-vault/test/e2e/visit";
import { lastingIn } from "chrome-vault/test/entries-in-a-company";
import type { CompanyOfTheFake } from "chrome-vault/test/fake-companies";
import {
  bytesAskedAs,
  millisecondsMoved,
  serverOfTheTests,
} from "chrome-vault/test/fake-server";
import type { Plan } from "chrome-vault/test/fake-server";
import {
  writingsOf,
  writingsOfBytes,
} from "chrome-vault/test/service-of-the-tests";
import type { Registered } from "chrome-vault/test/service-of-the-tests";
import { plain } from "code-checks/values/kind";
import puppeteer, { TargetType } from "puppeteer-core";
import type { Browser, EvaluateFunc, Page } from "puppeteer-core";

const SHOTS = process.env.SHOTS_DIR;
const PASSWORD = "account page pw 1";
const PASSWORD_OF_AN_ENTRY = "S3cret!pw#42";
const ADDRESS = "name@company.example";
const ADDRESS_WITH_A_PASSKEY = "passkey@company.example";
const ADDRESS_THAT_KEEPS_A_PASSKEY = "keeps-a-passkey@company.example";
const ADDRESS_OF_A_SECOND_MEMBER = "second-member@company.example";
const ADDRESS_WITH_A_MAC = "mac@company.example";
const ADDRESS_BESIDE_A_FURTHER_ONE = "beside-a-further-one@company.example";
const headingsOfTheMacs =
  process.platform === "darwin" ? [headingOfTheMacs] : [];
const ALICE = "alice@example.com";
const BOB = "bob@example.com";
const CAROL = "carol@example.com";
const NAME_OF_64_CHARACTERS = "사무실에서쓰는긴이름의컴퓨터"
  .repeat(5)
  .slice(0, 64);
const ADDRESS_OF_AN_OPEN_SERVER = "https://open.company.example";
const ADDRESS_OF_A_SERVER_OF_100_CHARACTERS =
  `https://${"a".repeat(63)}.${"b".repeat(12)}.company.example` as const;
const NAME_OF_A_COMPANY_OF_40_CHARACTERS = "이름이긴우리회사"
  .repeat(5)
  .slice(0, 40);
const NAME_OF_A_SECOND_COMPANY_OF_40_CHARACTERS = "두번째로긴회사이름"
  .repeat(5)
  .slice(0, 40);
const pathOfTheBackground =
  /^\/api\/(?:(?:entries|companies)(?:[/?].*)?|devices|words-of-the-shops|offered-keys|approvals)$/u;
const pathOfTheBackgroundWithoutACompany =
  /^\/api\/(?:entries(?:[/?].*)?|companies|words-of-the-shops|offered-keys|approvals)$/u;
const LOGIN_FORM =
  '<form><input type="email" name="email"><input type="password" name="password"></form>';
const SIZE_OF_THE_POPUP = { width: 360, height: 600 };
const WIDE = { width: 900, height: 1000 };
const NARROW = { width: 320, height: 800 };

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const root = path.join(os.homedir(), ".cache/puppeteer/chrome");
  const builds = fs.existsSync(root)
    ? fs.readdirSync(root).toSorted().toReversed()
    : [];
  for (const build of builds) {
    const candidates = [
      "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
      "chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
      "chrome-linux64/chrome",
    ].map((p) => path.join(root, build, p));
    const found = candidates.find((p) => fs.existsSync(p));
    if (found) return found;
  }
  throw new Error(
    "Chrome for Testing 을 찾지 못했습니다. CHROME_PATH 를 지정하세요.",
  );
}

let step = 0;
const log = (msg: string) =>
  console.log(`  ${String(++step).padStart(2)}. ${msg}`);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vault-account-e2e-"));
const VAULT_BIN = programIn(tmp);

function portOf(address: ReturnType<http.Server["address"]>) {
  if (typeof address === "object" && address !== null) return address.port;
  throw new Error(`서버 주소에 포트가 없다: ${address}`);
}

const held = new Map<string, Promise<void>>();

function holdAt(line: string) {
  const releases = new Array<() => void>();
  held.set(
    line,
    new Promise<void>((resolve) => {
      releases.push(resolve);
    }),
  );
  return () => {
    held.delete(line);
    for (const release of releases) release();
  };
}

function headersOf(request: http.IncomingMessage) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers))
    if (typeof value === "string") headers.set(name, value);
  return headers;
}

async function bodyOf(request: http.IncomingMessage) {
  const chunks = new Array<Buffer>();
  for await (const chunk of request)
    if (Buffer.isBuffer(chunk)) chunks.push(chunk);
  return Buffer.concat(chunks);
}

const httpServer = http.createServer().listen(0, "127.0.0.1");
await new Promise((r) => httpServer.once("listening", r));
const ADDRESS_OF_THE_SERVER =
  `http://127.0.0.1:${portOf(httpServer.address())}` as const;
const fake = serverOfTheTests({
  address: ADDRESS_OF_THE_SERVER,
  mailDomain: "company.example",
  passkeyDomain: "localhost",
});

let nowOfTheServer = () => Date.now();

async function answerOfTheFake(request: http.IncomingMessage) {
  const body = await bodyOf(request);
  fake.advance(millisecondsMoved.of(nowOfTheServer() - plain(fake.now())));
  await held.get(`${request.method} ${request.url}`);
  return fake.fetch(`${ADDRESS_OF_THE_SERVER}${request.url}`, {
    method: request.method,
    headers: headersOf(request),
    body: body.length === 0 ? undefined : body,
  });
}

httpServer.on("request", (request, response) => {
  answerOfTheFake(request).then(
    async (answer) =>
      response
        .writeHead(answer.status, { "content-type": "application/json" })
        .end(await answer.text()),
    () => request.socket.destroy(),
  );
});

const service = http
  .createServer((request, response) =>
    response
      .writeHead(200, { "content-type": "text/html; charset=utf-8" })
      .end(pageWith(request.url === "/login" ? LOGIN_FORM : "")),
  )
  .listen(0, "127.0.0.1");
await new Promise((r) => service.once("listening", r));
const ADDRESS_OF_THE_SERVICE =
  `http://localhost:${portOf(service.address())}/` as const;

buildTheProgramIn(tmp);
const BUILT_EXT_DIR = folderOfTheBuild({});

const until = <Params extends unknown[]>(
  page: Page,
  fn: EvaluateFunc<Params>,
  ...args: Params
) => page.waitForFunction(fn, { polling: 50 }, ...args);

const away = {
  kind: "answer",
  acting: false,
  status: 503,
  body: { error: "a-service-is-away" },
} satisfies Plan;

const browsers = new Array<Browser>();
const pageErrors = new Array<string>();
const lineOfARefusedRequest = "Failed to load resource";
const requestsOfPages = new Array<{ from: string; to: string }>();
const watch = (page: Page) => {
  page.on("request", (request) => {
    if (request.url().startsWith(ADDRESS_OF_THE_SERVER))
      requestsOfPages.push({
        from: new URL(page.url()).pathname,
        to: new URL(request.url()).pathname,
      });
  });
  page.on("pageerror", (e: unknown) =>
    pageErrors.push(
      `${page.url()}: ${e instanceof Error ? e.message : String(e)}`,
    ),
  );
  page.on(
    "console",
    (m) =>
      m.type() === "error" &&
      !m.text().startsWith(lineOfARefusedRequest) &&
      pageErrors.push(`${page.url()}: ${m.text()}`),
  );
  return page;
};

async function deviceOf(name: string) {
  const folder = path.join(tmp, name);
  const vaultFile = path.join(folder, "data", "vault.json");
  const profile = path.join(folder, "profile");
  const downloads = path.join(folder, "downloads");
  const hosts = path.join(profile, "NativeMessagingHosts");
  const env = { ...process.env, VAULT_FILE: vaultFile };
  const browser = await puppeteer.launch({
    executablePath: findChrome(),
    headless: !process.env.HEADFUL,
    pipe: true,
    userDataDir: profile,
    enableExtensions: [BUILT_EXT_DIR],
    args: ["--no-first-run", "--no-default-browser-check"],
    env,
  });
  browsers.push(browser);
  const worker = await browser.waitForTarget(
    (t) =>
      t.type() === TargetType.SERVICE_WORKER &&
      t.url().endsWith("/src/background.js"),
  );
  const origin = `chrome-extension://${new URL(worker.url()).host}` as const;
  const cdp = await browser.target().createCDPSession();
  await cdp.send("Browser.setDownloadBehavior", {
    behavior: "allow",
    downloadPath: downloads,
  });
  const open = async (file: string) => {
    const page = watch(await browser.newPage());
    await page.setViewport(WIDE);
    await page.goto(`${origin}/${file}`);
    return page;
  };
  return {
    name,
    browser,
    vaultFile,
    downloads,
    open,
    account: async () => {
      const page = await open("account/account.html");
      await settled(page);
      return page;
    },
    connectTheHost: () => {
      execFileSync(VAULT_BIN, ["chrome", "connect", "--dir", hosts], {
        cwd: folder,
        env,
      });
      giveTheHostsAHome(hosts, VAULT_BIN, path.join(folder, "home"));
    },
    standsOn: (mac: MacWithCommands) => mac.answersTheBrowserOf(hosts),
  };
}

type Device = Awaited<ReturnType<typeof deviceOf>>;

const settled = (page: Page) =>
  until(page, () => {
    const lines = [...document.querySelectorAll(".waiting")];
    return lines.length > 0 && lines.every((line) => line.textContent === "");
  });

const untilTheHeadingIs = (page: Page, heading: string) =>
  until(
    page,
    (text: string) => document.querySelector("#heading")?.textContent === text,
    heading,
  );

const headingOf = (page: Page) =>
  page.$eval("#heading", (e) => e.textContent ?? "");

const textOf = (page: Page) =>
  page.$eval("body", (e) => (e instanceof HTMLElement ? e.innerText : ""));

const namesOfTheButtons = (page: Page, within = "main") =>
  page.$$eval(`${within} button`, (buttons) =>
    buttons.map((b) => b.textContent ?? ""),
  );

async function buttonOf(page: Page, name: string, within = "main") {
  for (const button of await page.$$(`${within} button`))
    if ((await button.evaluate((b) => b.textContent)) === name) return button;
  throw new Error(`"${name}" 버튼이 없다: ${await textOf(page)}`);
}

async function press(page: Page, name: string, within = "main") {
  await (await buttonOf(page, name, within)).click();
}

async function pressAndSettle(page: Page, name: string, within = "main") {
  await press(page, name, within);
  await settled(page);
}

async function typeInto(page: Page, selector: string, typed: string) {
  await page.$eval(selector, (e) => {
    if (e instanceof HTMLInputElement) e.value = "";
  });
  await page.type(selector, typed);
}

const fieldOf = (page: Page, selector: string) =>
  page.$eval(selector, (e) => ({
    label:
      document.querySelector(`label[for="${e.id}"]` as const)?.textContent ??
      "",
    type: e.getAttribute("type"),
    autocomplete: e.getAttribute("autocomplete"),
    inputmode: e.getAttribute("inputmode"),
    autocorrect: e.getAttribute("autocorrect"),
    autocapitalize: e.getAttribute("autocapitalize"),
    invalid: e.getAttribute("aria-invalid"),
    hasTheFocus: document.activeElement === e,
    pixelsOfTheText: Number.parseFloat(getComputedStyle(e).fontSize),
    pixelsOfARem: Number.parseFloat(
      getComputedStyle(document.documentElement).fontSize,
    ),
    described: (e.getAttribute("aria-describedby") ?? "")
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent ?? ""),
  }));

const alertOf = (page: Page) =>
  page.evaluate(() => {
    const alert = document.querySelector("[role=alert]");
    return alert === null
      ? null
      : {
          text: alert.textContent ?? "",
          hasTheFocus: document.activeElement === alert,
          isAboveTheStep:
            alert.getBoundingClientRect().bottom <=
            (document.querySelector("#step")?.getBoundingClientRect().top ?? 0),
        };
  });

const topOf = async (page: Page, name: string) =>
  (await (await buttonOf(page, name)).boundingBox())?.y;

async function fitsANarrowWindow(page: Page, name: string) {
  await page.setViewport(NARROW);
  const widths = await page.evaluate(() => {
    const dialog = document.querySelector("dialog[open]");
    return {
      page: document.documentElement.scrollWidth,
      window: document.documentElement.clientWidth,
      rightOfTheDialog: dialog?.getBoundingClientRect().right ?? 0,
      dialog: dialog?.scrollWidth ?? 0,
      insideOfTheDialog: dialog?.clientWidth ?? 0,
    };
  });
  if (SHOTS)
    await page.screenshot({ path: path.join(SHOTS, `narrow-${name}.png`) });
  await page.setViewport(WIDE);
  if (SHOTS)
    await page.screenshot({ path: path.join(SHOTS, `wide-${name}.png`) });
  assert.ok(widths.page <= widths.window, `${name}: 옆으로 스크롤된다`);
  assert.ok(widths.rightOfTheDialog <= NARROW.width, `${name}: 물음이 넘친다`);
  assert.ok(widths.dialog <= widths.insideOfTheDialog, `${name}: 물음 안`);
}

function writeTheFileOf(device: Device, vault: Vault) {
  fs.mkdirSync(path.dirname(device.vaultFile), {
    recursive: true,
    mode: 0o700,
  });
  fs.writeFileSync(
    device.vaultFile,
    `${JSON.stringify(vault, null, 2)}\n` as const,
    { mode: 0o600 },
  );
}

async function newVaultOf(device: Device) {
  const { vault, dek, recoveryKey } = await createVault(PASSWORD);
  writeTheFileOf(device, vault);
  return { keyOfTheFile: bytesToB64(dek), dek, recoveryKey };
}

const vaultIn = (device: Device) =>
  validateVault(JSON.parse(fs.readFileSync(device.vaultFile, "utf8")));

async function holdInTheFile(device: Device, dek: Bytes, entries: Entry[]) {
  writeTheFileOf(device, await writeEntries(vaultIn(device), dek, entries));
}

const withoutItsEntries = (vault: Vault) => ({
  ...vault,
  data: null,
  updatedAt: null,
});

const entryTitled = (title: string, notes = "") =>
  ({
    id: randomUUID(),
    title,
    url: "https://example.com",
    username: "name",
    password: PASSWORD_OF_AN_ENTRY,
    notes,
  }) satisfies Entry;

async function titlesListedBy(device: Device) {
  const terminal = cliTerminalOf(VAULT_BIN, {
    ...process.env,
    VAULT_FILE: device.vaultFile,
  })("login", "list");
  await terminal.expect("마스터 비밀번호: ");
  terminal.type(PASSWORD);
  await terminal.expect("개");
  assert.equal(await terminal.exit(), 0);
  return terminal.screen;
}

const partOfTheEntries = (page: Page) =>
  page.evaluate(() => {
    const section = document.querySelector("#entries");
    const top = section?.getBoundingClientRect().top ?? 0;
    return {
      heading: section?.querySelector("h2")?.textContent ?? "",
      sentences: [...(section?.querySelectorAll("p") ?? [])].map(
        (p) => p.textContent ?? "",
      ),
      isBelowTheDevicesAndTheButtons: [".devices", ".actions"].every(
        (part) =>
          top >=
          (document.querySelector(part)?.getBoundingClientRect().bottom ??
            Infinity),
      ),
    };
  });

const untilTheEntriesSay = (page: Page, sentence: string) =>
  until(
    page,
    (said: string) =>
      [...document.querySelectorAll("#entries p")].some(
        (p) => p.textContent === said,
      ),
    sentence,
  );

const placesOf = (page: Page) =>
  page.$$eval(".devices, .actions", (parts) =>
    parts.map((part) => part.getBoundingClientRect().top),
  );

const lockAsTheExtensionDoes = (page: Page) =>
  page.evaluate(
    (names: string[]) => chrome.storage.session.remove(names),
    ["dek", STATE_OF_THE_MATCH, STATE_OF_THE_COMPANIES],
  );

const lastingOnTheAccount = (address = ADDRESS) =>
  [...fake.personOf(address).entries.values()].filter((kept) => !kept.deleted);

async function untilTheAccountKeeps(count: CountOfEntries) {
  for (let tries = 0; tries < 200; tries++) {
    if (lastingOnTheAccount().length === plain(count)) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.equal(lastingOnTheAccount().length, count);
}

async function aMatchThatLeaves(page: Page, kind: OutcomeOfAMatch["kind"]) {
  if (kind === "stopped") fake.next("GET /api/entries", away);
  await page.evaluate(
    (message: typeof messageThatStartsAMatch) =>
      chrome.runtime.sendMessage(message),
    messageThatStartsAMatch,
  );
  await until(
    page,
    async (name: string, left: string) => {
      const { [name]: stored } = await chrome.storage.session.get(name);
      return JSON.stringify(stored ?? null).includes(left);
    },
    STATE_OF_THE_MATCH,
    `"kind":"${kind}"` as const,
  );
}

async function addInThePopupOf(
  device: Device,
  title: string,
  company?: CompanyOfTheFake,
) {
  const popup = await device.open("popup/popup.html");
  await popup.waitForSelector("#btn-add", { visible: true });
  await popup.click("#btn-add");
  if (company !== undefined) await popup.select("#edit-place", company.id);
  await popup.$eval("#edit-name", (e) => {
    if (e instanceof HTMLInputElement) e.value = "";
  });
  await popup.type("#edit-name", title);
  await popup.type("#edit-username", "name");
  await popup.type("#edit-password", PASSWORD_OF_AN_ENTRY);
  await popup.click("#btn-save");
  await until(
    popup,
    (added: string) =>
      [...document.querySelectorAll(".entry-title")].some((e) =>
        (e.textContent ?? "").includes(added),
      ),
    title,
  );
  await popup.close();
}

const askedBesidesTheEntries = () =>
  fake.asked.filter(
    ({ path: asked }) => !/^\/api\/(?:entries|companies)/u.test(asked),
  ).length;

const unlock = (page: Page, keyOfTheFile: string) =>
  page.evaluate(
    (dek: string) => chrome.storage.session.set({ dek }),
    keyOfTheFile,
  );

const storagesOf = (page: Page) =>
  page.evaluate(async () => ({
    local: JSON.stringify(await chrome.storage.local.get(null)),
    session: JSON.stringify(await chrome.storage.session.get(null)),
    localStorage: localStorage.length,
    sessionStorage: sessionStorage.length,
    databases: (await indexedDB.databases()).length,
  }));

const lock = (page: Page) =>
  page.evaluate(() => chrome.storage.session.remove("dek"));

const linesAsked = () =>
  fake.asked.map((a) => `${a.method} ${a.path}` as const);

const countOf = (line: string) => fake.askedOf(line).length;

const codeOfTheMail = (address = ADDRESS) => {
  const code = fake.codeMailedTo(address);
  assert.ok(code, "코드가 메일로 가지 않았다");
  return code;
};

const stateOfAFile = (file: string) => ({
  bytes: fs.readFileSync(file, "utf8"),
  changed: fs.statSync(file).mtimeMs,
});

async function toTheStepOfTheAddress(
  page: Page,
  server: string = ADDRESS_OF_THE_SERVER,
) {
  await typeInto(page, "#field-server", server);
  await press(page, "서버 찾기");
  await page.waitForSelector("#field-address");
}

const serverShownOn = (page: Page) =>
  page.$$eval(".server p", (parts) =>
    parts.map((part) => part.textContent ?? ""),
  );

async function answerAsAServerWith(page: Page, settings: SettingsOfTheServer) {
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    void (request.url().startsWith(settings.address)
      ? request.respond({
          status: 200,
          contentType: "application/json",
          headers: { "access-control-allow-origin": "*" },
          body: JSON.stringify(settings),
        })
      : request.continue());
  });
}

const storageOn = (page: Page) =>
  ({
    get: (name) =>
      page.evaluate(
        (kept: string) =>
          chrome.storage.local.get<Record<string, unknown>>(kept),
        name,
      ),
    set: (items) =>
      page.evaluate(
        (kept: Record<string, unknown>) => chrome.storage.local.set(kept),
        items,
      ),
    remove: (name) =>
      page.evaluate((kept: string) => chrome.storage.local.remove(kept), name),
  }) satisfies StorageOfAConnection;

async function toTheStepOfTheCode(page: Page, address = ADDRESS) {
  await toTheStepOfTheAddress(page);
  await typeInto(page, "#field-address", address);
  await pressAndSettle(page, "코드 받기");
  await page.waitForSelector("#field-code");
}

async function withTheCode(page: Page, address = ADDRESS) {
  await typeInto(page, "#field-code", codeOfTheMail(address));
  await pressAndSettle(page, "연결");
}

const groupsOfTheKey = (page: Page) =>
  page.$$eval(".key-in-groups span", (groups) =>
    groups.map((g) => g.textContent ?? ""),
  );

const keepTheClipboardInThePage = (page: Page) =>
  page.evaluate(() =>
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: async (text: string) => {
        document.body.dataset.copied = text;
      },
    }),
  );

const copiedIn = (page: Page) =>
  page.$eval("body", (body) => body.dataset.copied);

async function stopTheClocksAt(page: Page, stoppedAt: Moment) {
  nowOfTheServer = () => plain(stoppedAt);
  await page.evaluate((now: Moment) => {
    Object.defineProperty(Date, "now", { value: () => now });
  }, stoppedAt);
}

const untilTheQuestionIsOpen = (page: Page) =>
  until(page, () => document.querySelector("dialog")?.open === true);

async function pressToEndThisDevice(page: Page) {
  await press(page, "연결 끊기");
  await untilTheQuestionIsOpen(page);
}

async function holdAnAuthenticator(page: Page) {
  const webAuthn = await page.createCDPSession();
  await webAuthn.send("WebAuthn.enable", { enableUI: false });
  await webAuthn.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      ctap2Version: "ctap2_1",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
      hasPrf: true,
    },
  });
}

const untilTheOptionsAre = (page: Page, state: string) =>
  until(
    page,
    (expected: string) =>
      document.querySelector<HTMLElement>("#status")?.dataset.state ===
      expected,
    state,
  );

async function openByTheMasterPassword(page: Page, field: string) {
  await typeInto(page, field, PASSWORD);
  await page.click("#btn-unlock");
}

const wrappingsByAPasskey = () =>
  fake
    .personOf(ADDRESS_WITH_A_PASSKEY)
    .wrappings.filter(({ kind }) => kind === "passkey");

const rowsOf = (page: Page) =>
  page.$$eval(".devices li", (rows) =>
    rows.map((row) => ({
      name: row.querySelector(".name")?.firstChild?.textContent ?? "",
      isThisDevice: row.querySelector(".this-device")?.textContent ?? "",
      added: row.querySelector(".added")?.textContent ?? "",
      buttons: [...row.querySelectorAll("button")].map(
        (b) => b.textContent ?? "",
      ),
    })),
  );

const questionOf = (page: Page) =>
  page.evaluate(() => {
    const dialog = document.querySelector("dialog");
    return {
      isOpen: dialog?.open ?? false,
      text: dialog?.querySelector("p")?.textContent ?? "",
      further: [...(dialog?.querySelectorAll("p") ?? [])]
        .slice(1)
        .map((p) => p.textContent ?? ""),
      buttons: [...(dialog?.querySelectorAll("button") ?? [])].map(
        (b) => b.textContent ?? "",
      ),
      holdsTheFocus: dialog?.contains(document.activeElement) ?? false,
    };
  });

const startAMatchFrom = (page: Page) =>
  page.evaluate(
    (message: typeof messageThatStartsAMatch) =>
      chrome.runtime.sendMessage(message),
    messageThatStartsAMatch,
  );

const untilTheCompaniesSay = (page: Page, said: string) =>
  until(
    page,
    (sentence: string) =>
      (document.querySelector("#companies")?.textContent ?? "").includes(
        sentence,
      ),
    said,
  );

const untilTheStateNames = (page: Page, named: string) =>
  until(
    page,
    async (name: string, address: string) =>
      JSON.stringify(await chrome.storage.session.get(name)).includes(address),
    STATE_OF_THE_COMPANIES,
    named,
  );

const untilNothingWaits = (page: Page) =>
  until(
    page,
    () => document.querySelector('.company li [id^="approve-"]') === null,
  );

const partsOfThePage = (page: Page) =>
  page.evaluate(() => {
    const parts = [
      ...document.querySelectorAll(
        "main :is(.actions, .company, #entries):not(.company *, .devices *, .rows *)",
      ),
    ];
    const edges = parts.map((part) => part.getBoundingClientRect());
    return {
      headings: [...document.querySelectorAll("main h2")].map(
        (h2) => h2.textContent ?? "",
      ),
      places: parts.map((part) => part.className),
      areBelowEachOther: edges.every(
        ({ top }, at) => top >= (edges[at - 1]?.bottom ?? 0),
      ),
    };
  });

const companiesOnThePage = (page: Page) =>
  page.$$eval(".company", (parts) =>
    parts.map((part) => ({
      name: part.querySelector("h2")?.textContent ?? "",
      text: part.textContent ?? "",
      buttons: [...part.querySelectorAll("button")].map(
        (button) => button.textContent ?? "",
      ),
    })),
  );

const companiesThatSay = async (page: Page, said: string) =>
  (await companiesOnThePage(page))
    .filter(({ text }) => text.includes(said))
    .map(({ name }) => name);

async function partOfTheCompanyOn(page: Page, { name }: CompanyOfTheFake) {
  const part = (await companiesOnThePage(page)).find(
    (each) => each.name === name,
  );
  assert.ok(part);
  return part;
}

async function saidOfTheSignedDevicesIn(page: Page, company: CompanyOfTheFake) {
  const { text } = await partOfTheCompanyOn(page, company);
  return [headingOfTheDevicesOfACompany, labelOfTheRootToCompare].filter(
    (said) => text.includes(said),
  );
}

const untilTheCompanySays = (
  page: Page,
  { name }: CompanyOfTheFake,
  said: string,
) =>
  until(
    page,
    (heading: string, sentence: string) =>
      [...document.querySelectorAll(".company")].some(
        (part) =>
          part.querySelector("h2")?.textContent === heading &&
          (part.textContent ?? "").includes(sentence),
      ),
    name,
    said,
  );

const waitingOnThePage = (page: Page) =>
  page.$$eval('.company li:has([id^="approve-"])', (rows) =>
    rows.map((row) => {
      const button = row.querySelector("button");
      return {
        company:
          row.closest(".company")?.querySelector("h2")?.textContent ?? "",
        address: row.querySelector(".name")?.textContent ?? "",
        fingerprint: row.querySelector(".fingerprint")?.textContent ?? "",
        letters: row.querySelector(".letters")?.textContent ?? "",
        button: button?.textContent ?? "",
        describedBy: (button?.getAttribute("aria-describedby") ?? "")
          .split(" ")
          .map((id) => document.getElementById(id)?.textContent ?? "")
          .join(" "),
      };
    }),
  );

const signedOnThePage = (page: Page) =>
  page.$$eval('.company li:not(:has([id^="approve-"]))', (rows) =>
    rows.map((row) => ({
      address: row.querySelector(".name")?.firstChild?.textContent ?? "",
      mark: row.querySelector(".this-device")?.textContent ?? "",
      buttons: [...row.querySelectorAll("button")].map(
        (button) => button.textContent ?? "",
      ),
    })),
  );

const saidOfTheCompaniesLeft = (page: Page) =>
  page.$$eval("#left-companies p", (sentences) =>
    sentences.map((p) => p.textContent ?? ""),
  );

const idOfTheEndIn = (company: CompanyOfTheFake, device: string) =>
  `end-${company.id}-${device}` as const;

const titlesOf = (entries: Entry[]) => entries.map(({ title }) => title);

async function entriesOf(device: Device, dek: Bytes) {
  return readEntries(vaultIn(device), dek);
}

async function untilTheTestSees(isSeen: () => boolean | Promise<boolean>) {
  for (let tries = 0; tries < 200 && !(await isSeen()); tries++)
    await new Promise((r) => setTimeout(r, 50));
  assert.ok(await isSeen(), isSeen.toString());
}

async function fitsThePopup(popup: Page, name: string) {
  await popup.setViewport(SIZE_OF_THE_POPUP);
  const widths = await popup.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    window: document.documentElement.clientWidth,
  }));
  if (SHOTS)
    await popup.screenshot({ path: path.join(SHOTS, `popup-${name}.png`) });
  assert.ok(widths.page <= widths.window, `팝업 ${name}: 옆으로 스크롤된다`);
}

const addressOf60Characters = (letter: string) =>
  `${letter.repeat(60 - "@company.example".length)}@company.example` as const;

async function deviceThatWaitsIn(company: CompanyOfTheFake, letter: string) {
  const address = addressOf60Characters(letter);
  setMember(fake, company, { address, mayManage: false });
  const device = await firstDeviceAt(fake, address);
  await device.match();
  return { address, device };
}

async function companyLedBy(address: string, name: string = address) {
  const company = fake.companies.add(name);
  setMember(fake, company, { address, mayManage: true });
  const root = await firstDeviceAt(fake, address);
  await root.match();
  return { company, root };
}

async function connectedDeviceOf(
  name: string,
  address: string,
  givenKey?: string,
) {
  const device = await deviceOf(name);
  device.connectTheHost();
  const { dek, keyOfTheFile } = await newVaultOf(device);
  const page = await device.account();
  await unlock(page, keyOfTheFile);
  await page.evaluateOnNewDocument(recordTheUses);
  await page.reload();
  await page.waitForSelector("#field-server");
  await toTheStepOfTheCode(page, address);
  await withTheCode(page, address);
  if (givenKey !== undefined) {
    await typeInto(page, "#field-connection-key", givenKey);
    await pressAndSettle(page, "연결");
  }
  const connectionKey = givenKey ?? (await groupsOfTheKey(page)).join("-");
  await page.reload();
  await untilTheHeadingIs(page, "연결된 기기");
  return { device, page, dek, connectionKey };
}

type ConnectedDevice = Awaited<ReturnType<typeof connectedDeviceOf>>;

const macsOn = (page: Page) =>
  page.$$eval(".macs", (sections) =>
    sections.map((section) => ({
      heading: section.querySelector("h2")?.textContent ?? "",
      names: [...section.querySelectorAll(".name")].map(
        (name) => name.textContent ?? "",
      ),
      buttons: [...section.querySelectorAll("button")].map(
        (button) => button.textContent ?? "",
      ),
    })),
  );

async function askedAt(page: Page, name: string) {
  await press(page, name, ".macs");
  await untilTheQuestionIsOpen(page);
  return questionOf(page);
}

async function closeTheQuestion(page: Page) {
  await page.keyboard.press("Escape");
  assert.equal((await questionOf(page)).isOpen, false);
}

async function keyOfTheQuestionsOn({ device, page, dek }: ConnectedDevice) {
  const connection = await connectionOf({
    kind: "open",
    keyOfTheFile: dek,
    vault: vaultIn(device).id,
    storage: storageOn(page),
  });
  const [mac] = fake.personOf(ADDRESS_WITH_A_MAC).askingDevices;
  assert.ok(connection && mac);
  return keyOfTheQuestionsOf(bytesStoredAs(connection.keyOfTheAccount), {
    encryption: bytesAskedAs(mac.encryptionPublicKey),
    signature: bytesAskedAs(mac.signaturePublicKey),
  });
}

const accountsNamedOn = (page: Page) =>
  page.evaluate(() => ({
    own: document.querySelector("#name-of-the-account")?.textContent ?? "",
    heading: document.querySelector("#other-accounts h2")?.textContent ?? "",
    others: [...document.querySelectorAll("#other-accounts a")].map(
      (link) => link.textContent ?? "",
    ),
  }));

async function connectsAFurtherAccount() {
  const connected = await connectedDeviceOf(
    "two-accounts",
    ADDRESS_BESIDE_A_FURTHER_ONE,
  );
  const { device, page } = connected;
  const further = addressOf60Characters("h");
  await settled(page);
  await Promise.all([
    page.waitForNavigation(),
    press(page, connectAFurtherAccount),
  ]);
  await page.waitForSelector("#field-server");
  assert.equal(
    await page.$eval("#field-server", (e) =>
      e instanceof HTMLInputElement ? e.value : null,
    ),
    ADDRESS_OF_THE_SERVER,
  );
  await fitsANarrowWindow(page, "server-of-a-further-account");
  await toTheStepOfTheCode(page, further);
  await withTheCode(page, further);
  await untilTheHeadingIs(page, "연결 키를 보관해 주세요");
  await page.reload();
  await untilTheHeadingIs(page, "연결된 기기");
  await page.waitForSelector("#name-of-the-account:not(:empty)");
  assert.deepEqual(await accountsNamedOn(page), {
    own: further,
    heading: headingOfTheOtherAccounts,
    others: [ADDRESS_BESIDE_A_FURTHER_ONE],
  });
  await fitsANarrowWindow(page, "further-account");
  log(
    "다른 계정 연결하기: 첫 계정의 서버가 채워진 새 페이지에서 연결하고, 다시 연 페이지에 그 계정의 이름과 첫 계정으로 가는 링크",
  );

  await addInThePopupOf(device, "첫 계정의 항목");
  const popup = await device.open("popup/popup.html");
  await popup.waitForSelector("#btn-add", { visible: true });
  await popup.click(".entry-main");
  await popup.waitForSelector("#edit-place", { visible: true });
  const places = await popup.$$eval("#edit-place option", (options) =>
    options.map((option) => ({
      name: option.textContent ?? "",
      value: option.value,
    })),
  );
  assert.deepEqual(
    places.map(({ name }) => name),
    [
      `개인 (${ADDRESS_BESIDE_A_FURTHER_ONE})` as const,
      `개인 (${further})` as const,
    ],
  );
  await fitsThePopup(popup, "places-of-two-accounts");
  const [, placeAtTheFurtherOne] = places;
  assert.ok(placeAtTheFurtherOne);
  await untilTheTestSees(
    () => lastingOnTheAccount(ADDRESS_BESIDE_A_FURTHER_ONE).length === 1,
  );
  await popup.select("#edit-place", placeAtTheFurtherOne.value);
  await popup.type("#edit-url", ADDRESS_OF_THE_SERVICE);
  await popup.click("#btn-save");
  await until(
    popup,
    (name: string) =>
      document.querySelector(".entry .entry-marks")?.textContent === name,
    further,
  );
  await fitsThePopup(popup, "entry-of-a-further-account");
  await popup.close();
  await untilTheTestSees(
    () =>
      lastingOnTheAccount(ADDRESS_BESIDE_A_FURTHER_ONE).length === 0 &&
      lastingOnTheAccount(further).length === 1,
  );
  log(
    "보관할 곳을 다른 계정으로 바꾼 항목: 팝업의 줄에 그 계정의 이름이 나오고, 첫 계정에서 지워지고 다른 계정에 올라감",
  );
  return { connected, further };
}

async function furtherFileOn({ device, dek }: ConnectedDevice) {
  const folder = `${device.vaultFile}.further` as const;
  const [file, ...others] = fs
    .readdirSync(folder)
    .filter((name) => !name.startsWith("."));
  assert.ok(file);
  assert.deepEqual(others, []);
  const opened = await openedFurtherVault(
    validateFurtherVault(
      JSON.parse(fs.readFileSync(path.join(folder, file), "utf8")),
    ),
    dek,
  );
  assert.ok(opened);
  return opened;
}

async function keyOfTheFurtherAccountOn(connected: ConnectedDevice) {
  const { keyOfTheFile, vault } = await furtherFileOn(connected);
  const connection = await connectionOf({
    kind: "open",
    keyOfTheFile,
    vault,
    storage: storageOn(connected.page),
  });
  assert.ok(connection);
  return bytesStoredAs(connection.keyOfTheAccount);
}

async function approvesForTheFurtherAccount() {
  const { connected, further } = await connectsAFurtherAccount();
  const mac = await askingMacOf(
    {
      fake,
      address: further,
      keyOfTheAccount: await keyOfTheFurtherAccountOn(connected),
    },
    NAME_OF_64_CHARACTERS,
  );
  const approval = mac.asksForALogin(new URL(ADDRESS_OF_THE_SERVICE).origin);
  const popup = await connected.device.open("popup/popup.html");
  await popup.waitForSelector(".approval", { visible: true });
  assert.equal(
    await popup.$eval(".approval p", (line) => line.textContent),
    further,
  );
  await fitsThePopup(popup, "approval-of-a-further-account");
  await popup
    .locator('.approval button[aria-disabled="false"]')
    .filter((button) => button.textContent === "승인")
    .click();
  await until(
    popup,
    () =>
      document.querySelector(".approval .msg")?.textContent === "승인했어요",
  );
  await popup.close();
  assert.equal(mac.loginGivenTo(approval)["password"], PASSWORD_OF_AN_ENTRY);
  log(
    "다른 계정의 Mac 이 물은 로그인: 카드의 맨 위에 그 계정의 이름이 나오고, 승인하면 그 계정의 항목이 그 Mac 에게 감",
  );
  return { connected, further };
}

type DeviceOfTwoAccounts = Awaited<
  ReturnType<typeof approvesForTheFurtherAccount>
>;

async function connectsTheCommandsOfTheFurtherAccount(
  mac: MacWithCommands,
  { connected, further }: DeviceOfTwoAccounts,
) {
  const { device, page } = connected;
  const ofTheFirst = mac.connection();
  device.standsOn(mac);
  await page.reload();
  await settled(page);
  await pressAndSettle(page, connectTheCommands, ".macs");
  assert.ok((await textOf(page)).includes(theCommandsAreConnected));
  const { vault } = await furtherFileOn(connected);
  const { person, account } = mac.connectionOfTheAccountIn(vault);
  assert.deepEqual(
    { person, account },
    { person: fake.personOf(further).id, account: further },
  );
  assert.deepEqual(mac.connection(), ofTheFirst);
  await fitsANarrowWindow(page, "macs-of-a-further-account");
  log(
    "다른 계정의 페이지에서 연결한 명령: 그 계정의 연결이 따로 생기고, 첫 계정의 연결은 그대로임",
  );
}

async function connectsTheCommandsOfAMac() {
  const mac = new MacWithCommands(path.join(tmp, "mac"));
  mac.build();
  const connected = await connectedDeviceOf("d7", ADDRESS_WITH_A_MAC);
  const { device, page } = connected;
  await page.evaluate(
    (deviceName: string) =>
      chrome.storage.local.set({
        settings: { autoLockMinutes: 1440, deviceName },
      }),
    NAME_OF_64_CHARACTERS,
  );
  device.standsOn(mac);
  await page.reload();
  await settled(page);
  assert.deepEqual(await macsOn(page), [
    { heading: headingOfTheMacs, names: [], buttons: [connectTheCommands] },
  ]);
  await fitsANarrowWindow(page, "macs-button");

  mac.makesNoKeys();
  await pressAndSettle(page, connectTheCommands, ".macs");
  assert.ok((await textOf(page)).includes(messagesOfTheMacs.notConnected));
  await fitsANarrowWindow(page, "macs-not-connected");
  mac.makesKeys();
  fake.next("POST /api/asking-devices", {
    kind: "answer",
    acting: false,
    status: 409,
    body: { reason: "another-state" },
  });
  await pressAndSettle(page, connectTheCommands, ".macs");
  assert.ok((await textOf(page)).includes(messagesOfTheMacs.tooManyMacs));
  await fitsANarrowWindow(page, "macs-too-many");
  log("키를 만들지 못한 Mac 과 11대째 Mac: 문장과 버튼, 좁은 창에 맞음");

  await pressAndSettle(page, connectTheCommands, ".macs");
  assert.ok((await textOf(page)).includes(theCommandsAreConnected));
  assert.deepEqual(await macsOn(page), [
    {
      heading: headingOfTheMacs,
      names: [`${NAME_OF_64_CHARACTERS}${thisMac}`],
      buttons: [allowKeys, "연결 끊기"],
    },
  ]);
  await fitsANarrowWindow(page, "macs");
  const writings = writingsOfBytes(await keyOfTheQuestionsOn(connected));
  const kept = [
    JSON.stringify(await storagesOf(page)),
    await documentOf(page),
    mac.textOfItsFiles(),
  ].join("\n");
  assert.deepEqual(
    writings.filter((written) => kept.includes(written)),
    [],
  );
  log(
    "명령을 연결한 Mac: 64자 이름의 한 줄. 질문의 키는 확장의 저장소에도 Mac 의 파일에도 없음",
  );

  const end = await askedAt(page, "연결 끊기");
  assert.equal(end.text, questionOfTheEndOfAMac(NAME_OF_64_CHARACTERS));
  assert.deepEqual(end.buttons, ["연결 끊기", "취소"]);
  await fitsANarrowWindow(page, "question-end-of-a-mac");
  await closeTheQuestion(page);

  mac.holds({
    ...mac.connection(),
    person: randomUUID(),
    device: randomUUID(),
  });
  await page.reload();
  await settled(page);
  const another = await askedAt(page, connectTheCommands);
  assert.equal(another.text, questionOfAnotherAccount);
  assert.deepEqual(another.buttons, [connectAfterTheQuestion, "취소"]);
  await fitsANarrowWindow(page, "question-another-account");
  await press(page, connectAfterTheQuestion, "dialog");
  await until(
    page,
    (said: string) => document.body.innerText.includes(said),
    theCommandsAreConnected,
  );
  assert.equal(mac.connection().person, fake.personOf(ADDRESS_WITH_A_MAC).id);
  log("다른 계정에 연결된 Mac: 물은 뒤에 이 계정에 연결함");
  return mac;
}

async function visitOn({ browser }: Device) {
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(putTheServiceIn, true);
  await page.goto(ADDRESS_OF_THE_SERVICE);
  await page.bringToFront();
  return new Visit(page);
}

async function popupOver({ browser }: Device, page: Page) {
  const [installed] = (await browser.extensions()).values();
  assert.ok(installed);
  const [target] = await Promise.all([
    browser.waitForTarget((each) => each.url().endsWith("/popup/popup.html")),
    page.triggerExtensionAction(installed),
  ]);
  return watch(await target.asPage());
}

async function fillTheFormOn(device: Device) {
  const form = watch(await device.browser.newPage());
  await form.goto(`${ADDRESS_OF_THE_SERVICE}login`);
  await form.bringToFront();
  const popup = await popupOver(device, form);
  const fill = '.entry.match [data-action="fill"]';
  await popup.waitForSelector(fill);
  await popup.click(fill);
  await until(
    form,
    (password: string) =>
      document.querySelector<HTMLInputElement>("input[type=password]")
        ?.value === password,
    PASSWORD_OF_AN_ENTRY,
  );
  await form.close();
}

async function registeredOn(device: Device, name: string) {
  const visit = await visitOn(device);
  const call = await visit.create({ name, handle: Buffer.from(name) });
  await (await visit.question()).pressWhenSeen("금고에 보관");
  const registered = await call.registered();
  await visit.page.close();
  return registered;
}

async function signsInOn(device: Device, name: string, registered: Registered) {
  const visit = await visitOn(device);
  const call = await visit.get();
  await (await visit.question()).pressWhenSeen(name);
  assert.deepEqual(await call.signedInBy(registered), Buffer.from(name));
  await visit.page.close();
}

const untilTheMatchesBring = (
  from: ConnectedDevice,
  to: ConnectedDevice,
  count: CountOfEntries,
) =>
  waitUntil(`the second device holds ${plain(count)} passkeys`, async () => {
    await startAMatchFrom(from.page);
    await startAMatchFrom(to.page);
    const entries = await entriesOf(to.device, to.dek);
    return entries.filter((entry) => passkeyIn(entry)).length === plain(count);
  });

try {
  const first = await deviceOf("d1");
  const second = await deviceOf("d2");

  const withoutAVault = await second.account();
  assert.match(await textOf(withoutAVault), /금고를 먼저 만들어 주세요/);
  assert.equal(
    await withoutAVault.$eval("main a", (a) => a.textContent),
    "금고 설정",
  );
  assert.match(
    await withoutAVault.$eval("main a", (a) => a.getAttribute("href") ?? ""),
    /options\/options\.html$/,
  );
  assert.equal(await withoutAVault.$("input"), null);
  await fitsANarrowWindow(withoutAVault, "no-vault");
  await withoutAVault.close();

  first.connectTheHost();
  second.connectTheHost();
  const withoutAFile = await first.account();
  assert.match(await textOf(withoutAFile), /금고를 먼저 만들어 주세요/);
  assert.equal(await withoutAFile.$("input"), null);
  await withoutAFile.close();
  log(
    "금고 프로그램이 답하지 않는 기기와 금고 파일이 없는 기기: 문장과 금고 설정 링크, 칸 없음",
  );

  const vaultOfTheFirst = await newVaultOf(first);
  const keyOfTheFirst = vaultOfTheFirst.keyOfTheFile;
  const options = await first.open("options/options.html");
  await unlock(options, keyOfTheFirst);
  const optionsOfTheSecond = await second.open("options/options.html");
  const vaultOfTheSecond = await newVaultOf(second);
  await unlock(optionsOfTheSecond, vaultOfTheSecond.keyOfTheFile);
  await optionsOfTheSecond.evaluate(
    (deviceName: string) =>
      chrome.storage.local.set({
        settings: { autoLockMinutes: 1440, deviceName },
      }),
    NAME_OF_64_CHARACTERS,
  );
  await optionsOfTheSecond.close();
  await options.reload();
  const fileBefore = vaultIn(first);
  await options.waitForSelector("#way-to-the-account a", { visible: true });
  assert.deepEqual(
    await options.$$eval("a", (links) =>
      links
        .filter((a) => a.textContent === "회사 계정")
        .map((a) => a.getAttribute("href")),
    ),
    ["../account/account.html"],
  );
  const popup = await first.open("popup/popup.html");
  await popup.close();
  await lock(options);
  const locked = await first.account();
  assert.match(
    await textOf(locked),
    /금고가 잠겨 있어요\. 금고를 연 뒤에 이 페이지를 다시 열어 주세요/,
  );
  assert.equal(await locked.$("input"), null);
  await fitsANarrowWindow(locked, "locked");
  await locked.close();
  assert.deepEqual(linesAsked(), []);
  log(
    "설정 페이지에 회사 계정 링크 하나, 설정·팝업·잠금에서 서버로 간 요청 없음, 잠긴 금고의 문장",
  );

  await unlock(options, keyOfTheFirst);
  const page = await first.account();
  assert.equal(await headingOf(page), "회사 계정에 연결");
  assert.deepEqual(await namesOfTheButtons(page), ["서버 찾기"]);
  assert.equal(await page.$("#field-address"), null);
  const server = await fieldOf(page, "#field-server");
  assert.equal(server.label, "회사 서버 주소");
  assert.equal(server.type, "url");
  assert.equal(server.autocomplete, "off");
  assert.equal(server.autocorrect, "off");
  assert.equal(server.autocapitalize, "off");
  assert.ok(server.pixelsOfTheText >= server.pixelsOfARem);
  assert.equal(server.invalid, null);
  assert.deepEqual(server.described, [
    "회사 금고 사이트의 주소를 넣어 주세요",
    "",
  ]);
  assert.deepEqual(linesAsked(), []);
  await fitsANarrowWindow(page, "server");
  const topOfFinding = await topOf(page, "서버 찾기");
  log(
    "서버 걸음: 제목, 레이블, 설명, 버튼, 칸의 힌트. 누르기 전에는 요청 없음",
  );

  await typeInto(page, "#field-server", "name@company.example");
  await pressAndSettle(page, "서버 찾기");
  const noAddress = await fieldOf(page, "#field-server");
  assert.equal(noAddress.invalid, "true");
  assert.ok(noAddress.hasTheFocus);
  assert.equal(
    noAddress.described[1],
    "주소를 확인해 주세요. 예: vault.example.com",
  );
  assert.equal(await topOf(page, "서버 찾기"), topOfFinding);
  assert.deepEqual(linesAsked(), []);
  await fitsANarrowWindow(page, "server-no-address");
  fake.next("GET /api/settings", away);
  await typeInto(page, "#field-server", `${ADDRESS_OF_THE_SERVER}/install`);
  await pressAndSettle(page, "서버 찾기");
  assert.equal(
    (await fieldOf(page, "#field-server")).described[1],
    "이 주소에서 회사 서버를 찾지 못했어요. 주소를 확인하거나 잠시 뒤에 다시 시도해 주세요",
  );
  assert.equal(await topOf(page, "서버 찾기"), topOfFinding);
  await fitsANarrowWindow(page, "server-not-found");
  log(
    "주소가 아닌 글은 요청 없이, 서버의 한 페이지의 주소는 그 서버에 요청 하나 뒤에 칸에 메시지와 포커스, 메시지가 버튼을 밀지 않음",
  );

  const releaseTheSettings = holdAt("GET /api/settings");
  await press(page, "서버 찾기");
  await press(page, "서버 찾기");
  await until(page, () =>
    [...document.querySelectorAll(".waiting")].some(
      (line) => line.textContent === "확인하는 중이에요",
    ),
  );
  releaseTheSettings();
  await page.waitForSelector("#field-address");
  assert.equal(countOf("GET /api/settings"), 2);
  assert.equal(linesAsked().length, 2);
  log(
    "서버 찾기를 두 번 눌러도 요청 하나, 답을 기다리는 동안 확인하는 중이에요",
  );

  const pageOfALongServer = await first.account();
  await answerAsAServerWith(pageOfALongServer, {
    ...fake.settings,
    address: ADDRESS_OF_A_SERVER_OF_100_CHARACTERS,
    name: NAME_OF_64_CHARACTERS,
  });
  await toTheStepOfTheAddress(
    pageOfALongServer,
    ADDRESS_OF_A_SERVER_OF_100_CHARACTERS,
  );
  assert.deepEqual(await serverShownOn(pageOfALongServer), [
    NAME_OF_64_CHARACTERS,
    ADDRESS_OF_A_SERVER_OF_100_CHARACTERS,
  ]);
  await fitsANarrowWindow(pageOfALongServer, "address-of-a-long-server");
  await pageOfALongServer.close();
  log("이름이 64자이고 주소가 100자인 서버의 주소 걸음");

  const pageOfAnOpenServer = await first.account();
  await answerAsAServerWith(pageOfAnOpenServer, {
    ...fake.settings,
    address: ADDRESS_OF_AN_OPEN_SERVER,
    mailDomain: undefined,
  });
  await toTheStepOfTheAddress(pageOfAnOpenServer, ADDRESS_OF_AN_OPEN_SERVER);
  const anyAddress = await fieldOf(pageOfAnOpenServer, "#field-address");
  assert.equal(anyAddress.label, "메일 주소");
  assert.deepEqual(anyAddress.described, ["이 주소로 코드를 보내요", ""]);
  await typeInto(pageOfAnOpenServer, "#field-address", "other.example");
  await pressAndSettle(pageOfAnOpenServer, "코드 받기");
  const notAnAddress = await fieldOf(pageOfAnOpenServer, "#field-address");
  assert.equal(notAnAddress.described[1], "메일 주소를 확인해 주세요");
  assert.ok(notAnAddress.hasTheFocus);
  await fitsANarrowWindow(pageOfAnOpenServer, "address-of-an-open-server");
  await pageOfAnOpenServer.close();
  await page.bringToFront();
  log("메일 도메인이 없는 서버: 메일 주소 칸, 주소가 아닌 글은 칸에 메시지");

  assert.equal(await headingOf(page), "회사 계정에 연결");
  assert.deepEqual(await serverShownOn(page), [
    fake.settings.name,
    ADDRESS_OF_THE_SERVER,
  ]);
  assert.deepEqual(await namesOfTheButtons(page), [
    "코드 받기",
    "서버 주소 바꾸기",
  ]);
  const address = await fieldOf(page, "#field-address");
  assert.equal(address.label, "회사 메일");
  assert.equal(address.type, "email");
  assert.equal(address.autocomplete, "email");
  assert.ok(address.pixelsOfTheText >= address.pixelsOfARem);
  assert.equal(address.invalid, null);
  assert.deepEqual(address.described, [
    "@company.example 메일로 코드를 보내요",
    "",
  ]);
  assert.equal(await alertOf(page), null);
  assert.equal(await page.$("#entries"), null);
  await fitsANarrowWindow(page, "address");
  const topBefore = await topOf(page, "코드 받기");
  const askedBeforeTheAddress = linesAsked();
  log("주소 걸음: 제목, 서버의 이름과 주소, 레이블, 설명, 버튼, 칸의 힌트");

  await typeInto(page, "#field-address", "name@example.com");
  await pressAndSettle(page, "코드 받기");
  const refused = await fieldOf(page, "#field-address");
  assert.equal(refused.invalid, "true");
  assert.ok(refused.hasTheFocus);
  assert.equal(refused.described[1], "@company.example 메일을 입력해 주세요");
  assert.equal(
    await page.$eval("#field-address", (e) =>
      e instanceof HTMLInputElement ? e.value : "",
    ),
    "name@example.com",
  );
  assert.equal(await topOf(page, "코드 받기"), topBefore);
  assert.deepEqual(linesAsked(), askedBeforeTheAddress);
  await fitsANarrowWindow(page, "address-message");
  log(
    "다른 도메인: 요청 없음, 칸에 메시지와 포커스, 메시지가 버튼을 밀지 않음",
  );

  await typeInto(page, "#field-address", " Name@Company.example ");
  await pressAndSettle(page, "코드 받기");
  await page.waitForSelector("#field-code");
  assert.deepEqual(await namesOfTheButtons(page), [
    "연결",
    "코드 다시 받기",
    "메일 주소 바꾸기",
  ]);
  const code = await fieldOf(page, "#field-code");
  assert.equal(code.label, "메일로 온 코드");
  assert.equal(code.autocomplete, "one-time-code");
  assert.equal(code.inputmode, "numeric");
  assert.ok(code.pixelsOfTheText >= code.pixelsOfARem);
  assert.equal(code.invalid, null);
  assert.ok(code.hasTheFocus);
  assert.deepEqual(code.described, [`${ADDRESS}로 코드를 보냈어요`, ""]);
  assert.equal(await alertOf(page), null);
  assert.equal(countOf("POST /api/codes"), 1);
  assert.equal(await page.$("#entries"), null);
  await fitsANarrowWindow(page, "code");
  log("코드 걸음: 보낸 주소, 칸의 힌트, 버튼 셋, 경고 없음, 항목 구역 없음");

  await typeInto(page, "#field-code", "000000");
  await pressAndSettle(page, "연결");
  const wrong = await fieldOf(page, "#field-code");
  assert.equal(wrong.invalid, "true");
  assert.ok(wrong.hasTheFocus);
  assert.equal(
    wrong.described[1],
    "코드가 맞지 않거나 시간이 지났어요. 코드를 다시 받아 주세요",
  );
  await fitsANarrowWindow(page, "code-message");
  log("틀린 코드: 칸에 메시지, 유효하지 않음 표시, 포커스");

  await typeInto(page, "#field-code", "123");
  await pressAndSettle(page, "코드 다시 받기");
  assert.equal(countOf("POST /api/codes"), 2);
  assert.match(await textOf(page), /코드를 다시 보냈어요/);
  assert.equal(
    await page.$eval("#field-code", (e) =>
      e instanceof HTMLInputElement ? e.value : "x",
    ),
    "",
  );

  const twin = await first.account();
  await toTheStepOfTheCode(twin);
  await page.bringToFront();
  const stateOfTheReload = await storagesOf(page);
  assert.ok(!stateOfTheReload.local.includes(ADDRESS));
  log("코드 다시 받기: 요청 하나 더, 빈 칸, 문장. 주소는 저장소에 없음");

  fake.next("PUT /api/keys/recovery", away);
  fake.next("PUT /api/keys/recovery", away);
  const release = holdAt("POST /api/tickets");
  await typeInto(page, "#field-code", codeOfTheMail());
  await press(page, "연결");
  await press(page, "연결");
  await until(
    page,
    () =>
      document.querySelector("#waiting")?.textContent === "확인하는 중이에요",
  );
  release();
  await settled(page);
  assert.equal(countOf("POST /api/tickets"), 2);
  assert.equal(await headingOf(page), "연결된 기기");
  assert.match(await textOf(page), /연결 키를 아직 보관하지 않았어요/);
  log(
    "연결을 두 번 눌러도 요청 하나, 답을 기다리는 동안 확인하는 중이에요. 키를 못 올린 첫 기기는 목록과 문장",
  );

  await until(
    twin,
    () => document.querySelector("#heading")?.textContent === "연결된 기기",
  );
  assert.equal(countOf("POST /api/devices"), 1);
  await twin.close();
  log("같은 기기의 다른 페이지가 저장소를 따라 목록을 보임, 기기 추가는 한 번");

  let further = await second.account();
  await toTheStepOfTheCode(further);
  await withTheCode(further);
  assert.equal(await headingOf(further), "연결 키 입력");
  assert.deepEqual(
    await further.$$eval("#step form > *", (parts) =>
      parts.map(
        (part) =>
          (part.querySelector("label, button") ?? part).textContent ?? "",
      ),
    ),
    [
      "연결된 기기의 계정 페이지에서 '다른 기기 연결하기'를 눌러 일회용 키를 만들어 주세요",
      "연결 키",
      "연결",
    ],
  );
  await fitsANarrowWindow(further, "without-a-wrapping");
  log("감싼 키가 없는 계정: 제목, 일회용 키를 만들라는 문장, 칸, 연결의 순서");

  await press(page, "연결 키 새로 만들기");
  const newKey = await questionOf(page);
  assert.ok(newKey.isOpen);
  assert.ok(newKey.holdsTheFocus);
  assert.equal(
    newKey.text,
    "연결 키를 새로 만들까요? 전에 보관한 키는 쓸 수 없게 돼요",
  );
  assert.deepEqual(newKey.buttons, ["연결 키 새로 만들기", "취소"]);
  await fitsANarrowWindow(page, "question-new-key");
  const putsBefore = countOf("PUT /api/keys/recovery");
  await press(page, "취소", "dialog");
  assert.equal((await questionOf(page)).isOpen, false);
  assert.equal(countOf("PUT /api/keys/recovery"), putsBefore);
  assert.equal(
    await page.evaluate(() => document.activeElement?.textContent),
    "연결 키 새로 만들기",
  );
  log(
    "연결 키 새로 만들기의 물음: 문장, 버튼, 취소는 요청 없이 포커스를 돌려줌",
  );

  await press(page, "연결 키 새로 만들기");
  await press(page, "연결 키 새로 만들기", "dialog");
  await untilTheHeadingIs(page, "연결 키를 보관해 주세요");
  const groups = await groupsOfTheKey(page);
  assert.equal(groups.length, 8);
  assert.ok(groups.every((group) => group.length === 4));
  const connectionKey = groups.join("-");
  assert.match(
    await textOf(page),
    /다른 기기를 연결할 때 이 키를 넣어요\. 이 화면을 닫으면 다시 볼 수 없어요/,
  );
  assert.deepEqual(await namesOfTheButtons(page), [
    "복사",
    "파일로 저장",
    "완료",
  ]);
  assert.equal(
    await page.$eval("label[for=kept]", (e) => e.textContent),
    "연결 키를 보관했어요",
  );
  await fitsANarrowWindow(page, "key-to-keep");
  await press(page, "파일로 저장");
  const fileOfTheKey = path.join(first.downloads, "vault-connection-key.txt");
  for (let tries = 0; tries < 100 && !fs.existsSync(fileOfTheKey); tries++)
    await new Promise((r) => setTimeout(r, 50));
  assert.equal(
    fs.readFileSync(fileOfTheKey, "utf8"),
    `${connectionKey}\n` as const,
  );
  await keepTheClipboardInThePage(page);
  await press(page, "복사");
  await until(page, () => document.querySelector(".toast.show") !== null);
  assert.equal(await copiedIn(page), connectionKey);
  assert.equal(
    await page.$eval(".toast", (e) => e.textContent),
    "연결 키를 복사했어요",
  );
  log("보관할 연결 키: 4자씩 8묶음, 문장, 파일과 클립보드에 같은 키");

  await aMatchThatLeaves(page, "stopped");
  await aMatchThatLeaves(page, "ended");
  assert.equal((await groupsOfTheKey(page)).join("-"), connectionKey);
  assert.equal(await headingOf(page), "연결 키를 보관해 주세요");
  assert.equal(await page.$("#entries"), null);
  log("연결 키가 보이는 동안 맞추기가 멈추고 끝나도 화면은 그대로");

  await pressAndSettle(page, "완료");
  const notKept = await page.$eval("#kept", (e) => ({
    invalid: e.getAttribute("aria-invalid"),
    hasTheFocus: document.activeElement === e,
    message:
      document.getElementById(e.getAttribute("aria-describedby") ?? "")
        ?.textContent ?? "",
  }));
  assert.deepEqual(notKept, {
    invalid: "true",
    hasTheFocus: true,
    message: "연결 키를 보관한 뒤에 눌러 주세요",
  });
  assert.equal((await groupsOfTheKey(page)).join("-"), connectionKey);
  await fitsANarrowWindow(page, "key-to-keep-message");
  const storagesWithTheKey = await storagesOf(page);
  assert.ok(!storagesWithTheKey.local.includes(connectionKey));
  assert.ok(!storagesWithTheKey.session.includes(connectionKey));
  assert.ok(!storagesWithTheKey.session.includes(ADDRESS));
  assert.equal(storagesWithTheKey.localStorage, 0);
  assert.equal(storagesWithTheKey.sessionStorage, 0);
  assert.equal(storagesWithTheKey.databases, 0);
  log("체크 없이 완료: 메시지, 키는 그대로. 저장소 어디에도 연결 키 없음");

  await page.reload();
  await settled(page);
  assert.equal(await headingOf(page), "연결된 기기");
  assert.match(await textOf(page), /연결 키를 아직 보관하지 않았어요/);
  assert.equal(await page.$(".key-in-groups"), null);
  log("완료 전에 닫은 페이지: 목록과 문장, 연결 키는 다시 안 보임");

  await further.reload();
  await settled(further);
  await toTheStepOfTheCode(further);
  await withTheCode(further);
  assert.equal(await headingOf(further), "연결 키 입력");
  assert.deepEqual(await namesOfTheButtons(further), ["연결"]);
  const ticket = (
    fake.askedOf("GET /api/keys").at(-1)?.headers.get("authorization") ?? ""
  ).replace("Bearer ", "");
  assert.equal(ticket.length, 36);
  const withATicket = await storagesOf(further);
  assert.ok(!withATicket.local.includes(ticket));
  assert.ok(!withATicket.session.includes(ticket));
  assert.deepEqual(
    [
      withATicket.localStorage,
      withATicket.sessionStorage,
      withATicket.databases,
    ],
    [0, 0, 0],
  );
  const key = await fieldOf(further, "#field-connection-key");
  assert.equal(key.label, "연결 키");
  assert.equal(key.autocomplete, "off");
  assert.equal(key.autocorrect, "off");
  assert.equal(key.autocapitalize, "off");
  assert.ok(key.pixelsOfTheText >= key.pixelsOfARem);
  assert.deepEqual(key.described, [
    "보관한 연결 키나, 연결된 기기에서 만든 일회용 키예요",
    "",
  ]);
  assert.doesNotMatch(await textOf(further), /다른 기기 연결하기/);
  await fitsANarrowWindow(further, "connection-key");
  await typeInto(further, "#field-connection-key", "AAAA-BBBB");
  await pressAndSettle(further, "연결");
  const wrongKey = await fieldOf(further, "#field-connection-key");
  assert.equal(wrongKey.invalid, "true");
  assert.ok(wrongKey.hasTheFocus);
  assert.equal(
    wrongKey.described[1],
    "연결 키가 맞지 않아요. 보관한 키를 다시 확인해 주세요",
  );
  await fitsANarrowWindow(further, "connection-key-message");
  await typeInto(
    further,
    "#field-connection-key",
    connectionKey.toLowerCase().replaceAll("-", " "),
  );
  await pressAndSettle(further, "연결");
  assert.equal(await headingOf(further), "연결된 기기");
  const rowsOfTheSecond = await rowsOf(further);
  assert.deepEqual(
    rowsOfTheSecond.map((row) => [row.name, row.isThisDevice]),
    [
      [NAME_OF_64_CHARACTERS, "이 기기"],
      ["Mac", ""],
    ],
  );
  assert.ok(rowsOfTheSecond.every((row) => row.added === "방금"));
  assert.ok(rowsOfTheSecond.every((row) => row.buttons.join() === "연결 끊기"));
  log(
    "연결 키 걸음: 제목, 칸의 힌트, 틀린 키의 메시지. 맞는 키로 둘째 기기 연결, 이 기기가 첫 줄",
  );

  const { connectedAt, ...fileAfter } = vaultIn(first);
  assert.ok(connectedAt);
  assert.deepEqual(fileAfter, { ...fileBefore, updatedAt: connectedAt });
  log(
    "연결하고 연결 키를 만드는 동안 금고 파일에는 연결한 시각만 한 번 쓰이고 나머지는 그대로",
  );

  assert.deepEqual(await namesOfTheButtons(page, ".devices + .actions"), [
    "다른 기기 연결하기",
    connectAFurtherAccount,
    "연결 키 새로 만들기",
  ]);
  fake.next("PUT /api/keys/admission", away);
  await pressAndSettle(page, "다른 기기 연결하기");
  assert.equal(
    (await alertOf(page))?.text,
    "지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요",
  );
  assert.equal(await headingOf(page), "연결된 기기");
  assert.equal(await page.$(".key-in-groups"), null);
  log(
    "기기 목록 바로 아래에 다른 기기 연결하기, 다른 계정 연결하기, 그다음 연결 키 새로 만들기. 서버가 없으면 경고와 목록, 키 없음",
  );

  const madeAt = Date.now();
  await stopTheClocksAt(page, moment.of(madeAt));
  await pressAndSettle(page, "다른 기기 연결하기");
  assert.equal(await headingOf(page), "일회용 키");
  const oneTimeKey = (await groupsOfTheKey(page)).join("-");
  assert.match(oneTimeKey, /^([0-9A-Z]{4}-){3}[0-9A-Z]{4}$/);
  assert.match(
    await textOf(page),
    /새 기기의 연결 키 칸에 이 키를 넣어 주세요\. 10분 동안 한 번 쓸 수 있어요/,
  );
  assert.deepEqual(await namesOfTheButtons(page), ["복사", "닫기"]);
  assert.equal(await page.$(".devices"), null);
  await fitsANarrowWindow(page, "one-time-key");
  await keepTheClipboardInThePage(page);
  await press(page, "복사");
  await until(page, () => document.querySelector(".toast.show") !== null);
  assert.equal(await copiedIn(page), oneTimeKey);
  assert.equal(
    await page.$eval(".toast", (e) => e.textContent),
    "일회용 키를 복사했어요",
  );
  const storagesWithTheOneTimeKey = await storagesOf(page);
  assert.ok(!storagesWithTheOneTimeKey.local.includes(oneTimeKey));
  assert.ok(!storagesWithTheOneTimeKey.session.includes(oneTimeKey));
  assert.equal(storagesWithTheOneTimeKey.localStorage, 0);
  assert.equal(storagesWithTheOneTimeKey.sessionStorage, 0);
  assert.equal(storagesWithTheOneTimeKey.databases, 0);
  log(
    "일회용 키: 제목, 4자씩 4묶음, 문장, 버튼 둘, 클립보드에 같은 키. 저장소 어디에도 없음",
  );

  const connectedByTheKey = await furtherDeviceOf(fake, oneTimeKey);
  await stopTheClocksAt(page, moment.of(madeAt + 599_000));
  await new Promise((r) => setTimeout(r, 2500));
  assert.equal((await groupsOfTheKey(page)).join("-"), oneTimeKey);
  await stopTheClocksAt(page, moment.of(madeAt + 600_000));
  await untilTheHeadingIs(page, "연결된 기기");
  await settled(page);
  assert.equal(await page.$(".key-in-groups"), null);
  assert.equal((await rowsOf(page)).length, 3);
  assert.equal(countOf("DELETE /api/keys/admission"), 0);
  nowOfTheServer = () => Date.now();
  log(
    "그 키로 기기가 연결된 뒤에도 9분 59초까지 키가 보이고, 10분에 키가 빠지고 새로 읽은 목록이 나옴. 키를 거두는 요청 없음",
  );

  await page.reload();
  await settled(page);
  await pressAndSettle(page, "다른 기기 연결하기");
  assert.equal(await headingOf(page), "일회용 키");
  await page.reload();
  await settled(page);
  assert.equal(await headingOf(page), "연결된 기기");
  assert.equal(await page.$(".key-in-groups"), null);
  assert.equal(countOf("DELETE /api/keys/admission"), 0);
  await pressAndSettle(page, "다른 기기 연결하기");
  await lock(page);
  await until(page, () => document.querySelector(".key-in-groups") === null);
  assert.match(await textOf(page), /금고가 잠겨 있어요/);
  await unlock(options, keyOfTheFirst);
  await until(page, () => document.querySelector(".devices") !== null);
  await settled(page);
  await pressAndSettle(page, "다른 기기 연결하기");
  await pressAndSettle(page, "닫기");
  assert.equal(await headingOf(page), "연결된 기기");
  assert.equal(await page.$(".key-in-groups"), null);
  assert.equal(countOf("DELETE /api/keys/admission"), 1);
  const listsBefore = countOf("GET /api/devices");
  await stopTheClocksAt(page, moment.of(Date.now() + 600_000));
  await new Promise((r) => setTimeout(r, 1500));
  assert.equal(countOf("GET /api/devices"), listsBefore);
  nowOfTheServer = () => Date.now();
  log(
    "새로 고침과 잠금은 키를 거두는 요청 없이 키를 치우고, 닫기는 요청 하나와 함께 목록으로. 닫은 키의 10분이 지나도 페이지는 아무것도 읽지 않음",
  );

  await connectedByTheKey.page.endADevice(
    connectedByTheKey.list,
    thisDeviceIn(connectedByTheKey.list.rows),
  );

  await page.reload();
  await settled(page);
  await untilTheEntriesSay(page, "아직 보관한 항목이 없어요");
  assert.deepEqual(await partOfTheEntries(page), {
    heading: "항목",
    sentences: ["아직 보관한 항목이 없어요"],
    isBelowTheDevicesAndTheButtons: true,
  });
  log(
    "항목이 없는 계정: 기기 목록과 버튼 아래에 제목 항목과 아직 보관한 항목이 없어요",
  );

  const three = ["entry-one", "entry-two", "entry-three"].map((title) =>
    entryTitled(title),
  );
  await holdInTheFile(first, vaultOfTheFirst.dek, three);
  await lockAsTheExtensionDoes(page);
  await until(page, () => document.querySelector(".devices") === null);
  const releaseTheList = holdAt("GET /api/entries");
  await unlock(options, keyOfTheFirst);
  await until(page, () => document.querySelector("#entries p") !== null);
  assert.deepEqual((await partOfTheEntries(page)).sentences, [
    "항목을 계정과 맞추고 있어요",
  ]);
  releaseTheList();
  await untilTheEntriesSay(page, "항목 3개를 계정에 보관하고 있어요");
  assert.equal((await partOfTheEntries(page)).sentences.length, 1);
  log(
    "항목 셋을 가진 기기: 첫 맞추기가 서버를 기다리는 동안 항목을 계정과 맞추고 있어요, 끝나면 항목 3개를 계정에 보관하고 있어요",
  );

  const fileOfTheSecondBefore = vaultIn(second);
  await further.reload();
  await settled(further);
  await untilTheEntriesSay(further, "항목 3개를 계정에 보관하고 있어요");
  const fileOfTheSecond = vaultIn(second);
  assert.deepEqual(
    withoutItsEntries(fileOfTheSecond),
    withoutItsEntries(fileOfTheSecondBefore),
  );
  assert.deepEqual(
    await unlockWithPassword(fileOfTheSecond, PASSWORD),
    vaultOfTheSecond.dek,
  );
  assert.deepEqual(
    await unlockWithRecoveryKey(fileOfTheSecond, vaultOfTheSecond.recoveryKey),
    vaultOfTheSecond.dek,
  );
  const listed = await titlesListedBy(second);
  for (const { title } of three) assert.ok(listed.includes(title), title);
  log(
    "빈 금고의 둘째 기기가 계정의 항목 셋을 받음: vault login list 가 제목 셋을 보이고, 금고 id 와 키 포장은 그대로이고, 마스터 비밀번호와 복구 키로 열림",
  );

  await (await buttonOf(page, "연결 키 새로 만들기")).focus();
  const placesBefore = await placesOf(page);
  await addInThePopupOf(first, "entry-of-the-popup");
  await untilTheEntriesSay(page, "항목 4개를 계정에 보관하고 있어요");
  assert.equal(
    await page.evaluate(() => document.activeElement?.textContent),
    "연결 키 새로 만들기",
  );
  assert.deepEqual(await placesOf(page), placesBefore);
  log(
    "팝업에서 항목을 더하면 열린 페이지가 새로 고침 없이 항목 4개로 바뀌고, 포커스와 목록·버튼의 자리는 그대로",
  );

  await further.close();
  await addInThePopupOf(second, "entry-of-the-second");
  await untilTheAccountKeeps(countOfEntries.of(5));
  further = await second.account();
  await page.reload();
  await settled(page);
  await untilTheEntriesSay(page, "항목 5개를 계정에 보관하고 있어요");
  log(
    "계정 페이지를 닫은 연결된 기기의 팝업에서 더한 항목이 계정에 올라가고, 첫 기기가 받음",
  );

  const [one, two] = three;
  assert.ok(one && two);
  const unreadable = randomUUID();
  fake.personOf(ADDRESS).entries.set(unreadable, {
    version: version.of(1),
    deleted: false,
    ciphertext: base64UrlOf(Uint8Array.of(1, 2, 3)),
    changedAt: new Date(),
  });
  await holdInTheFile(first, vaultOfTheFirst.dek, [
    one,
    two,
    entryTitled("entry-too-large", "n".repeat(70_000)),
  ]);
  await page.reload();
  await settled(page);
  await untilTheEntriesSay(page, "항목 2개를 계정에 보관하고 있어요");
  assert.deepEqual((await partOfTheEntries(page)).sentences, [
    "항목 2개를 계정에 보관하고 있어요",
    "항목 1개는 너무 커서 계정에 두지 못했어요. 메모를 줄이면 다음에 올라가요",
    "계정의 항목 1개는 이 기기에서 읽지 못했어요",
  ]);
  await fitsANarrowWindow(page, "entries");
  log(
    "너무 큰 항목 하나와 읽지 못한 암호문 하나: 문장 셋, 좁은 창에서 옆으로 스크롤되지 않음",
  );

  fake.next("GET /api/entries", away);
  await page.reload();
  await settled(page);
  await untilTheEntriesSay(
    page,
    "항목을 계정과 맞추지 못했어요. 잠시 뒤에 다시 맞춰요",
  );
  assert.equal((await partOfTheEntries(page)).sentences.length, 1);
  fake.personOf(ADDRESS).entries.delete(unreadable);
  log("서버가 항목 목록에 503 을 답한 맞추기: 맞추지 못했다는 문장 하나");

  await press(page, "연결 키 새로 만들기");
  const questionBeforeTheMatch = await questionOf(page);
  assert.ok(questionBeforeTheMatch.isOpen);
  await aMatchThatLeaves(page, "ended");
  assert.deepEqual(await questionOf(page), questionBeforeTheMatch);
  await press(page, "취소", "dialog");
  log("물음이 열린 동안 맞추기가 끝나도 물음은 그대로");

  const fileAfterTheEntries = stateOfAFile(first.vaultFile);
  const person = fake.personOf(ADDRESS);

  await page.reload();
  await settled(page);
  assert.deepEqual(
    (await rowsOf(page)).map((row) => [row.name, row.isThisDevice]),
    [
      ["Mac", "이 기기"],
      [NAME_OF_64_CHARACTERS, ""],
    ],
  );
  await fitsANarrowWindow(page, "devices");
  const endsBefore = askedBesidesTheEntries();
  const endOfTheOther = (await page.$$(".devices li button"))[1];
  assert.ok(endOfTheOther);
  await endOfTheOther.focus();
  await page.keyboard.press("Enter");
  await untilTheQuestionIsOpen(page);
  const end = await questionOf(page);
  assert.equal(
    end.text,
    `${NAME_OF_64_CHARACTERS}의 연결을 끊을까요? 끊으면 되돌릴 수 없어요`,
  );
  assert.deepEqual(end.buttons, ["연결 끊기", "취소"]);
  await fitsANarrowWindow(page, "question-end");
  for (let tabs = 0; tabs < 4; tabs++) {
    await page.keyboard.press("Tab");
    assert.ok((await questionOf(page)).holdsTheFocus, `Tab ${tabs + 1}`);
  }
  await page.keyboard.press("Escape");
  assert.equal((await questionOf(page)).isOpen, false);
  assert.equal(askedBesidesTheEntries(), endsBefore);
  assert.ok(
    await endOfTheOther.evaluate((button) => document.activeElement === button),
  );
  log(
    "끊기 전의 물음: 키보드로 열면 포커스가 안에 머물고, Escape 는 요청 없이 닫고 버튼으로 돌아감",
  );

  fake.next("GET /api/devices", away);
  await page.reload();
  await settled(page);
  assert.deepEqual(await alertOf(page), {
    text: "지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요",
    hasTheFocus: true,
    isAboveTheStep: true,
  });
  await fitsANarrowWindow(page, "alert");
  await page.reload();
  await settled(page);
  assert.equal(await alertOf(page), null);
  log(
    "서버가 없을 때: 걸음 위의 경고가 포커스를 받음. 메시지가 없으면 경고도 없음",
  );

  await endOfTheOtherOn(page);
  await press(page, "연결 끊기", "dialog");
  await until(
    page,
    () => document.querySelectorAll(".devices li").length === 1,
  );
  assert.equal(countOf(`POST /api/devices/${person.devices[1]?.id}:end`), 1);
  assert.equal((await rowsOf(page)).length, 1);
  assert.match(
    await textOf(page),
    new RegExp(`${NAME_OF_64_CHARACTERS}의 연결을 끊었어요`),
  );
  log("다른 기기 끊기: 요청 하나, 목록에서 빠지고 끊었다는 문장");

  await further.reload();
  await settled(further);
  assert.match(await textOf(further), /이 기기의 연결이 끊겼어요/);
  assert.equal(await further.$("#entries, #companies"), null);
  assert.deepEqual(await namesOfTheButtons(further), ["다시 연결"]);
  await fitsANarrowWindow(further, "ended");
  await pressAndSettle(further, "다시 연결");
  assert.match(await textOf(further), new RegExp(`${ADDRESS}로 코드를 보내요`));
  assert.equal(await further.$("input"), null);
  assert.deepEqual(await serverShownOn(further), [
    fake.settings.name,
    ADDRESS_OF_THE_SERVER,
  ]);
  assert.deepEqual(await namesOfTheButtons(further), [
    "코드 받기",
    "서버 주소 바꾸기",
  ]);
  await fitsANarrowWindow(further, "fixed-address");
  await pressAndSettle(further, "코드 받기");
  assert.deepEqual(await namesOfTheButtons(further), [
    "연결",
    "코드 다시 받기",
  ]);
  log(
    "끊긴 기기: 문장과 다시 연결, 서버와 메일 주소는 글로만 보이고 코드 걸음에 메일 주소 바꾸기 없음",
  );

  await takeTheServerOutOfTheConnection({
    kind: "open",
    keyOfTheFile: vaultOfTheSecond.dek,
    vault: vaultIn(second).id,
    storage: storageOn(further),
  });
  await further.reload();
  await settled(further);
  assert.match(
    await textOf(further),
    /회사 서버 주소를 한 번 다시 넣어 주세요\. 연결과 항목은 그대로 있어요/,
  );
  assert.deepEqual(await namesOfTheButtons(further), ["서버 찾기"]);
  await fitsANarrowWindow(further, "server-of-a-connection");
  await typeInto(further, "#field-server", ADDRESS_OF_THE_SERVER);
  await press(further, "서버 찾기");
  await further.waitForSelector(".server");
  assert.deepEqual(await serverShownOn(further), [
    fake.settings.name,
    ADDRESS_OF_THE_SERVER,
  ]);
  assert.equal(await further.$("input"), null);
  assert.deepEqual(await namesOfTheButtons(further), [
    "이 서버에 연결",
    "서버 주소 바꾸기",
  ]);
  await fitsANarrowWindow(further, "connect-to-this-server");
  await pressAndSettle(further, "이 서버에 연결");
  assert.match(await textOf(further), /이 기기의 연결이 끊겼어요/);
  log(
    "서버가 없는 연결: 문장과 서버 걸음, 서버의 이름과 주소와 이 서버에 연결, 누르면 그 연결의 상태",
  );

  await pressToEndThisDevice(page);
  const endOfThis = await questionOf(page);
  assert.equal(
    endOfThis.text,
    "이 기기의 연결을 끊을까요? 보관한 연결 키가 없어서, 끊으면 이 계정에 다시 연결할 수 없어요",
  );
  await fitsANarrowWindow(page, "question-end-this");
  await press(page, "취소", "dialog");

  await pressToEndThisDevice(page);
  const askedBeforeTheLock = askedBesidesTheEntries();
  await lock(page);
  await until(page, () => document.querySelector(".devices") === null);
  assert.equal((await questionOf(page)).isOpen, false);
  assert.match(await textOf(page), /금고가 잠겨 있어요/);
  assert.equal(await page.$eval("main a", (a) => a.textContent), "금고 설정");
  assert.equal(await page.$("input"), null);
  await page.reload();
  await settled(page);
  assert.equal(askedBesidesTheEntries(), askedBeforeTheLock);
  log(
    "물음이 열린 채 금고가 잠기면 물음이 닫히고 잠긴 문장과 금고 설정 링크, 요청 없음",
  );

  await unlock(options, keyOfTheFirst);
  await until(page, () => document.querySelector(".devices") !== null);
  await settled(page);
  await pressToEndThisDevice(page);
  await press(page, "연결 끊기", "dialog");
  await untilTheHeadingIs(page, "회사 계정에 연결");
  assert.ok(await page.$("#field-server"));
  assert.ok(!(await storagesOf(page)).local.includes("account-connection/"));
  log("이 기기 끊기: 서버 걸음으로 돌아가고 저장소에 연결이 없음");

  assert.deepEqual(stateOfAFile(first.vaultFile), fileAfterTheEntries);
  log(
    "기기를 끊고 잠그는 동안 금고 파일의 내용과 바뀐 시각은 항목을 맞춘 뒤와 같음",
  );

  const third = await deviceOf("d3");
  third.connectTheHost();
  const vaultOfTheThird = await newVaultOf(third);
  const pageOfTheThird = await third.open("options/options.html");
  const { host } = new URL(pageOfTheThird.url());
  const visit = (file: string) =>
    pageOfTheThird.goto(`chrome-extension://${host}/${file}`);
  const pressToEndIn = async (
    company: CompanyOfTheFake,
    device: MemberDevice,
  ) => {
    const id = idOfTheEndIn(company, await device.id());
    await pageOfTheThird.locator(`[id="${id}"]`).click();
    await untilTheQuestionIsOpen(pageOfTheThird);
  };
  await holdAnAuthenticator(pageOfTheThird);
  await unlock(pageOfTheThird, vaultOfTheThird.keyOfTheFile);
  await visit("account/account.html");
  await settled(pageOfTheThird);
  await toTheStepOfTheCode(pageOfTheThird, ADDRESS_WITH_A_PASSKEY);
  fake.next("POST /api/devices", away);
  fake.next("POST /api/devices", away);
  await withTheCode(pageOfTheThird, ADDRESS_WITH_A_PASSKEY);
  await pageOfTheThird.reload();
  await settled(pageOfTheThird);
  assert.match(
    await textOf(pageOfTheThird),
    new RegExp(`${ADDRESS_WITH_A_PASSKEY}로 코드를 보내요`),
  );
  assert.equal(await pageOfTheThird.$("input"), null);
  assert.deepEqual(await serverShownOn(pageOfTheThird), [
    fake.settings.name,
    ADDRESS_OF_THE_SERVER,
  ]);
  await fitsANarrowWindow(pageOfTheThird, "address-of-a-waiting-connection");
  log(
    "서버의 답을 받지 못해 기다리는 연결: 다시 불러온 페이지가 서버와 메일 주소를 글로만 보이고, 좁은 창에서 옆으로 스크롤되지 않음",
  );

  await pressAndSettle(pageOfTheThird, "코드 받기");
  await withTheCode(pageOfTheThird, ADDRESS_WITH_A_PASSKEY);
  await untilTheHeadingIs(pageOfTheThird, "연결 키를 보관해 주세요");
  await visit("options/options.html");
  await untilTheOptionsAre(pageOfTheThird, "unlocked");
  await pageOfTheThird.waitForSelector("#btn-add-passkey", { visible: true });
  await pageOfTheThird.click("#btn-add-passkey");
  await until(
    pageOfTheThird,
    () =>
      document.querySelector("#passkeys-msg")?.textContent ===
      "패스키를 추가했어요",
  );
  for (
    let tries = 0;
    tries < 100 && wrappingsByAPasskey().length === 0;
    tries++
  )
    await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(
    wrappingsByAPasskey().map(({ credential, rpId }) => [credential, rpId]),
    (vaultIn(third).passkeys ?? []).map(({ credential, rpId }) => [
      base64UrlOf(bytesOf(credential)),
      rpId,
    ]),
  );
  assert.equal(wrappingsByAPasskey().length, 1);
  log(
    "연결된 기기의 설정 페이지에서 패스키를 추가하면 그 패스키로 감싼 계정 키가 서버에 하나 놓임",
  );

  await lock(pageOfTheThird);
  await untilTheOptionsAre(pageOfTheThird, "locked");
  await openByTheMasterPassword(pageOfTheThird, "#unlock-pw");
  await untilTheOptionsAre(pageOfTheThird, "unlocked");
  await lock(pageOfTheThird);
  const popupOfTheThird = await third.open("popup/popup.html");
  await popupOfTheThird.waitForSelector("#unlock-password", { visible: true });
  await openByTheMasterPassword(popupOfTheThird, "#unlock-password");
  await popupOfTheThird.waitForSelector("#btn-add", { visible: true });
  await popupOfTheThird.close();
  assert.equal(countOf("POST /api/keys/passkeys"), 1);
  log(
    "팝업과 설정 페이지에서 마스터 비밀번호로 연 금고: 패스키로 감싼 키를 놓는 요청 없음",
  );

  await pageOfTheThird.evaluate(() => chrome.storage.local.clear());
  const emptyVault = await newVaultOf(third);
  await unlock(pageOfTheThird, emptyVault.keyOfTheFile);
  await visit("account/account.html");
  await settled(pageOfTheThird);
  await toTheStepOfTheCode(pageOfTheThird, ADDRESS_WITH_A_PASSKEY);
  await withTheCode(pageOfTheThird, ADDRESS_WITH_A_PASSKEY);
  assert.equal(await headingOf(pageOfTheThird), "연결 키 입력");
  assert.deepEqual(await namesOfTheButtons(pageOfTheThird), [
    "연결",
    "패스키로 연결",
  ]);
  await fitsANarrowWindow(pageOfTheThird, "connection-by-a-passkey");
  await pressAndSettle(pageOfTheThird, "패스키로 연결");
  assert.equal(await headingOf(pageOfTheThird), "연결된 기기");
  assert.equal((await rowsOf(pageOfTheThird)).length, 2);
  log(
    "패스키가 있는 사람의 새 기기: 연결 키 걸음에 패스키로 연결이 함께 있고, 누르면 연결 키 없이 연결됨. 좁은 창에서 옆으로 스크롤되지 않음",
  );

  const company = fake.companies.add(NAME_OF_A_COMPANY_OF_40_CHARACTERS);
  setMember(fake, company, {
    address: ADDRESS_WITH_A_PASSKEY,
    mayManage: true,
  });
  await startAMatchFrom(pageOfTheThird);
  await untilTheCompaniesSay(pageOfTheThird, sentencesOfACompany.shares);
  assert.deepEqual(await signedOnThePage(pageOfTheThird), [
    { address: ADDRESS_WITH_A_PASSKEY, mark: "이 기기", buttons: [] },
    { address: ADDRESS_WITH_A_PASSKEY, mark: "", buttons: ["끊기"] },
  ]);
  assert.deepEqual(
    await pageOfTheThird.$$eval(".company h3", (headings) =>
      headings.map((h3) => h3.textContent),
    ),
    ["회사의 기기"],
  );
  const partOfTheCompany = await partsOfThePage(pageOfTheThird);
  assert.deepEqual(partOfTheCompany, {
    headings: [
      ...headingsOfTheMacs,
      NAME_OF_A_COMPANY_OF_40_CHARACTERS,
      "항목",
    ],
    places: [
      "actions",
      ...headingsOfTheMacs.map(() => "actions"),
      "company",
      "entries",
    ],
    areBelowEachOther: true,
  });
  log(
    "회사를 관리하는 사람의 첫 기기: 단추와 항목 사이에 회사 이름과 문장 하나, 회사의 기기에 이 기기와 그 사람의 다른 기기",
  );

  await (await buttonOf(pageOfTheThird, "연결 키 새로 만들기")).focus();
  const waiting = await deviceThatWaitsIn(company, "a");
  await startAMatchFrom(pageOfTheThird);
  await untilTheCompaniesSay(pageOfTheThird, waiting.address);
  assert.equal(
    await pageOfTheThird.evaluate(() => document.activeElement?.textContent),
    "연결 키 새로 만들기",
  );
  const [row] = await waitingOnThePage(pageOfTheThird);
  assert.deepEqual(row, {
    company: company.name,
    address: waiting.address,
    letters: fingerprintByNode(await waiting.device.withKeys()),
    button: "승인",
    describedBy: `${waiting.address} ${row?.fingerprint}` as const,
    fingerprint: `확인 글자 ${row?.letters}` as const,
  });
  await fitsANarrowWindow(pageOfTheThird, "company-waiting");
  log(
    "기다리는 기기: 맞춘 뒤 새로 고치지 않아도 주소, 확인 글자, 승인이 나오고 포커스는 그대로. 긴 이름과 주소도 좁은 창에서 옆으로 스크롤되지 않음",
  );

  await pageOfTheThird
    .locator(`button[id^="approve-${company.id}"]` as const)
    .click();
  await until(
    pageOfTheThird,
    (said: string) => document.body.innerText.includes(said),
    `${waiting.address}의 기기를 승인했어요`,
  );
  await untilNothingWaits(pageOfTheThird);
  await waiting.device.match();
  assert.equal(await waiting.device.standing(company), "shares");
  log(
    "승인: 승인했다는 문장, 이어진 맞추기 뒤에 줄이 없어지고 그 기기가 회사의 키를 받음",
  );

  await endOfTheOtherOn(pageOfTheThird);
  const askedToEnd = await questionOf(pageOfTheThird);
  const duringTheQuestion = await deviceThatWaitsIn(company, "b");
  await startAMatchFrom(pageOfTheThird);
  await untilTheStateNames(pageOfTheThird, duringTheQuestion.address);
  assert.deepEqual(await questionOf(pageOfTheThird), askedToEnd);
  assert.deepEqual(await waitingOnThePage(pageOfTheThird), []);
  await press(pageOfTheThird, "연결 끊기", "dialog");
  await until(
    pageOfTheThird,
    () => document.querySelectorAll(".devices li").length === 1,
  );
  await untilTheCompaniesSay(pageOfTheThird, duringTheQuestion.address);
  log(
    "물음이 열린 채 맞추기가 끝나면 물음은 그대로이고, 그 안의 연결 끊기가 기기를 끊은 뒤에 기다리는 기기가 나옴",
  );

  await pressAndSettle(pageOfTheThird, "다른 기기 연결하기");
  const oneTimeKeyShown = await textOf(pageOfTheThird);
  const thirdThatWaits = await deviceThatWaitsIn(company, "c");
  await startAMatchFrom(pageOfTheThird);
  await untilTheStateNames(pageOfTheThird, thirdThatWaits.address);
  assert.equal(await textOf(pageOfTheThird), oneTimeKeyShown);
  assert.equal(await pageOfTheThird.$(".company"), null);
  await pressAndSettle(pageOfTheThird, "닫기");
  await untilTheCompaniesSay(pageOfTheThird, thirdThatWaits.address);
  log(
    "일회용 키가 보이는 동안 맞추기가 끝나면 키가 그대로 보이고 회사는 없음. 닫으면 기다리는 기기가 나옴",
  );

  const idOfTheButton =
    `approve-${company.id}-${await duringTheQuestion.device.id()}` as const;
  await pageOfTheThird.focus(`[id="${idOfTheButton}"]`);
  const duringTheFocus = await deviceThatWaitsIn(company, "d");
  await startAMatchFrom(pageOfTheThird);
  await untilTheCompaniesSay(pageOfTheThird, duringTheFocus.address);
  assert.equal(
    await pageOfTheThird.evaluate(() => document.activeElement?.id),
    idOfTheButton,
  );
  log("승인에 포커스가 있는 채 맞추기가 끝나면 그 승인이 포커스를 지킴");

  await visit("options/options.html");
  const askedBeforeTheAddition = fake.asked.length;
  const requestsBeforeTheAddition = requestsOfPages.length;
  await addInThePopupOf(third, "함께 쓰는 항목", company);
  await untilTheTestSees(() => company.entries.size === 1);
  assert.deepEqual(
    fake.asked
      .slice(askedBeforeTheAddition)
      .map(({ path: asked }) => asked)
      .filter((asked) => !pathOfTheBackground.test(asked)),
    [],
  );
  assert.deepEqual(requestsOfPages.slice(requestsBeforeTheAddition), []);
  await waiting.device.match();
  assert.deepEqual(titlesOf(await waiting.device.entries()), [
    "함께 쓰는 항목",
  ]);
  log(
    "계정 페이지를 닫은 채 팝업에서 회사에 항목을 추가: 백그라운드만 항목, 회사, 기기 목록, 쇼핑몰의 단어를 요청하고, 다른 구성원의 기기가 그 항목을 받음",
  );

  await visit("account/account.html");
  await settled(pageOfTheThird);
  await untilTheCompaniesSay(pageOfTheThird, "항목 1개를 함께 쓰고 있어요");
  assert.deepEqual(await signedOnThePage(pageOfTheThird), [
    { address: ADDRESS_WITH_A_PASSKEY, mark: "이 기기", buttons: [] },
    { address: waiting.address, mark: "", buttons: ["끊기"] },
  ]);
  await fitsANarrowWindow(pageOfTheThird, "company-devices");
  log(
    "회사의 기기: 이 기기가 먼저이고 끊기가 없음, 다른 기기에는 끊기. 좁은 창에서 옆으로 스크롤되지 않음",
  );

  await pressToEndIn(company, waiting.device);
  const askedToEndInTheCompany = await questionOf(pageOfTheThird);
  assert.deepEqual(askedToEndInTheCompany, {
    isOpen: true,
    text: questionOfTheEndInACompany(waiting.address),
    further: [],
    buttons: ["끊기", "취소"],
    holdsTheFocus: true,
  });
  await fitsANarrowWindow(pageOfTheThird, "question-end-in-a-company");
  const duringTheQuestionOfTheEnd = await deviceThatWaitsIn(company, "e");
  await startAMatchFrom(pageOfTheThird);
  await untilTheStateNames(pageOfTheThird, duringTheQuestionOfTheEnd.address);
  assert.deepEqual(await questionOf(pageOfTheThird), askedToEndInTheCompany);
  const generationsBefore = company.generations.length;
  await press(pageOfTheThird, "끊기", "dialog");
  await until(
    pageOfTheThird,
    (said: string) => document.body.innerText.includes(said),
    sentenceOfTheEndInACompany(waiting.address),
  );
  await untilTheTestSees(
    () =>
      company.generations.length === generationsBefore + 1 &&
      [...company.entries.values()].every(
        ({ generation }) => plain(generation) === company.generations.length,
      ),
  );
  await untilTheCompaniesSay(pageOfTheThird, duringTheQuestionOfTheEnd.address);
  await untilTheTestSees(
    async () => (await signedOnThePage(pageOfTheThird)).length === 1,
  );
  await waiting.device.match();
  assert.deepEqual(await waiting.device.entries(), []);
  log(
    "끊기: 물음이 열린 채 맞추기가 끝나도 물음은 그대로. 누르면 끊었다는 문장, 새 세대로 다시 쓴 항목, 끊긴 기기의 파일에서 회사 항목이 없어짐",
  );

  const popupOfAMember = await third.open("popup/popup.html");
  await popupOfAMember.waitForSelector(".entry .mark-to-change");
  assert.equal(
    await popupOfAMember.$eval(".entry-marks", (e) => e.textContent),
    `${NAME_OF_A_COMPANY_OF_40_CHARACTERS}비밀번호를 바꿔 주세요` as const,
  );
  await fitsThePopup(popupOfAMember, "list");
  await popupOfAMember.click(".entry-main");
  await popupOfAMember.waitForSelector("#edit-place", { visible: true });
  assert.equal(
    await popupOfAMember.$eval("#edit-place", (e) =>
      e instanceof HTMLSelectElement ? e.value : null,
    ),
    company.id,
  );
  await fitsThePopup(popupOfAMember, "entry");
  await popupOfAMember.select("#edit-place", "");
  await popupOfAMember.click("#btn-save");
  await untilTheTestSees(
    () =>
      [...company.entries.values()].every(({ deleted }) => deleted) &&
      lastingOnTheAccount(ADDRESS_WITH_A_PASSKEY).length === 1,
  );
  await popupOfAMember.waitForSelector(".entry", { visible: true });
  assert.deepEqual(
    await popupOfAMember.$$eval(".entry-marks", (marks) =>
      marks.map((each) => each.textContent),
    ),
    ["비밀번호를 바꿔 주세요"],
  );
  await popupOfAMember.close();
  log(
    "팝업: 회사 항목에 회사 이름과 비밀번호를 바꾸라는 표시. 보관할 곳을 개인으로 바꾸면 회사에서 삭제되고 계정에 놓임. 긴 회사 이름도 옆으로 스크롤되지 않음",
  );

  const { company: led, root } = await companyLedBy(
    "p-of-the-first@company.example",
  );
  setMember(fake, led, { address: ADDRESS_WITH_A_PASSKEY, mayManage: true });
  await startAMatchFrom(pageOfTheThird);
  await untilTheCompaniesSay(pageOfTheThird, sentencesOfACompany.waits);
  await endsTheDevice(root);
  await startAMatchFrom(pageOfTheThird);
  await untilTheCompaniesSay(pageOfTheThird, nobodyApprovesButThisDeviceMay);
  assert.deepEqual(await saidOfTheSignedDevicesIn(pageOfTheThird, led), []);
  await fitsANarrowWindow(pageOfTheThird, "company-approve-here");
  const rootsBefore = countOf(rootsOf(led));
  fake.next(rootsOf(led), answeredAfterActingWith(503));
  await pageOfTheThird
    .locator(`[id="approve-here-${led.id}"]` as const)
    .click();
  await untilTheQuestionIsOpen(pageOfTheThird);
  assert.deepEqual(await questionOf(pageOfTheThird), {
    isOpen: true,
    text: questionOfApprovingOnThisDevice,
    further: [],
    buttons: ["이 기기에서 승인하기", "취소"],
    holdsTheFocus: true,
  });
  await fitsANarrowWindow(pageOfTheThird, "question-approve-here");
  await press(pageOfTheThird, "취소", "dialog");
  await until(
    pageOfTheThird,
    () => document.querySelector("dialog")?.open === false,
  );
  assert.equal(countOf(rootsOf(led)), rootsBefore);
  await pageOfTheThird
    .locator(`[id="approve-here-${led.id}"]` as const)
    .click();
  await untilTheQuestionIsOpen(pageOfTheThird);
  await press(pageOfTheThird, "이 기기에서 승인하기", "dialog");
  await pageOfTheThird.waitForSelector("[role=alert]");
  assert.equal(
    (await alertOf(pageOfTheThird))?.text,
    "지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요",
  );
  await startAMatchFrom(pageOfTheThird);
  await until(
    pageOfTheThird,
    (said: string) => document.body.innerText.includes(said),
    "이제 이 기기에서 승인해요",
  );
  assert.equal(countOf(rootsOf(led)), rootsBefore + 1);
  assert.equal(await alertOf(pageOfTheThird), null);
  assert.equal(
    await pageOfTheThird.evaluate(() => document.activeElement?.id),
    "heading",
  );
  assert.equal(
    await pageOfTheThird.$(`[id="approve-here-${led.id}"]` as const),
    null,
  );
  log(
    "승인하는 기기가 없는 회사: 회사의 기기 제목은 없고, 이 기기에서 승인하기와 물음. 취소는 요청 없음. 답을 받지 못했어도 다음 맞추기 뒤에 이 기기에서 승인한다는 문장",
  );

  const waitsForTheLed = await deviceThatWaitsIn(led, "f");
  await startAMatchFrom(pageOfTheThird);
  await untilTheCompanySays(pageOfTheThird, led, waitsForTheLed.address);
  for (const said of [
    headingOfTheDevicesThatWait,
    compareWithThePageOfTheDevice,
  ])
    assert.deepEqual(
      new Set(await companiesThatSay(pageOfTheThird, said)),
      new Set([company.name, led.name]),
    );
  const addressesThatWaitFor = async ({ name }: CompanyOfTheFake) =>
    (await waitingOnThePage(pageOfTheThird))
      .filter((each) => each.company === name)
      .map((each) => each.address);
  assert.deepEqual(await addressesThatWaitFor(led), [waitsForTheLed.address]);
  assert.deepEqual(
    await addressesThatWaitFor(company),
    [
      duringTheQuestion,
      thirdThatWaits,
      duringTheFocus,
      duringTheQuestionOfTheEnd,
    ].map((each) => each.address),
  );
  log(
    "승인할 수 있는 회사가 둘인 기기: 기다리는 기기의 제목과 문장이 회사마다 있고, 줄은 그 기기가 기다리는 회사에만 있음",
  );

  const { company: turned, root: rootBefore } = await companyLedBy(
    "p-of-the-second@company.example",
    NAME_OF_A_SECOND_COMPANY_OF_40_CHARACTERS,
  );
  setMember(fake, turned, {
    address: ADDRESS_WITH_A_PASSKEY,
    mayManage: false,
  });
  const addressOfTheNext = addressOf60Characters("r");
  setMember(fake, turned, { address: addressOfTheNext, mayManage: true });
  const next = await firstDeviceAt(fake, addressOfTheNext);
  await next.match();
  await startAMatchFrom(pageOfTheThird);
  await untilTheCompaniesSay(pageOfTheThird, sentencesOfACompany.waits);
  await endsTheDevice(rootBefore);
  await next.match();
  await next.pressApproveOnThisDevice(turned);
  const fingerprintOfTheNext = fingerprintByNode(await next.withKeys());
  const asTheServerSaysIt = turned.shown;
  turned.shown = (state) => ({
    ...state,
    devices: state.devices.map((each) => ({ ...each, address: null })),
  });
  for (const member of ["주소를 알 수 없는 멤버", addressOfTheNext]) {
    await startAMatchFrom(pageOfTheThird);
    await untilTheCompanySays(pageOfTheThird, turned, member);
    for (const said of [
      anotherDeviceApprovesNow,
      member,
      fingerprintOfTheNext,
      accept,
    ])
      assert.deepEqual(await companiesThatSay(pageOfTheThird, said), [
        turned.name,
      ]);
    turned.shown = asTheServerSaysIt;
  }
  await fitsANarrowWindow(pageOfTheThird, "company-accept");
  await pageOfTheThird.locator(`[id="accept-${turned.id}"]` as const).click();
  await until(
    pageOfTheThird,
    (said: string) => document.body.innerText.includes(said),
    "새로 승인하는 기기를 받아들였어요",
  );
  await untilTheCompaniesSay(pageOfTheThird, sentencesOfACompany.waits);
  log(
    "승인하는 기기가 바뀐 회사: 그 회사의 제목 아래에만 새 기기의 주소와 확인 글자. 주소를 모르면 주소를 알 수 없는 멤버. 받아들이면 다시 승인을 기다림",
  );

  setMember(fake, turned, { address: ADDRESS_WITH_A_PASSKEY, mayManage: true });
  await next.match();
  await startAMatchFrom(pageOfTheThird);
  await pageOfTheThird.waitForSelector(
    `[id="${idOfTheEndIn(turned, await next.id())}"]`,
  );
  fake.next(`GET /api/companies/${turned.id}`, away);
  await pressToEndIn(turned, next);
  assert.deepEqual((await questionOf(pageOfTheThird)).further, [
    theNeedOfTheCompaniesIsNotKnown,
  ]);
  await fitsANarrowWindow(pageOfTheThird, "question-not-known");
  await press(pageOfTheThird, "취소", "dialog");
  await pressToEndIn(turned, next);
  const deviceOfTheNext = deviceOfAMember(addressOfTheNext);
  assert.deepEqual((await questionOf(pageOfTheThird)).further, [
    noOtherDeviceApproves(turned.name, deviceOfTheNext),
    noOtherDeviceHoldsTheKey(turned.name, deviceOfTheNext),
  ]);
  await fitsANarrowWindow(pageOfTheThird, "question-needed-by-a-company");
  await press(pageOfTheThird, "취소", "dialog");
  assert.equal(
    countOf(`POST /api/companies/${turned.id}/devices/${await next.id()}:end`),
    0,
  );
  log(
    "회사에 꼭 필요한 기기의 끊기: 확인하지 못했다는 문장, 승인과 키가 그 기기뿐이라는 두 문장. 취소는 요청 없음. 좁은 창에서 옆으로 스크롤되지 않음",
  );

  await endsTheDevice(next);
  await startAMatchFrom(pageOfTheThird);
  await untilTheCompanySays(pageOfTheThird, turned, labelOfTheRootToCompare);
  assert.deepEqual(await saidOfTheSignedDevicesIn(pageOfTheThird, turned), [
    labelOfTheRootToCompare,
  ]);
  const { text: partWithoutARow } = await partOfTheCompanyOn(
    pageOfTheThird,
    turned,
  );
  for (const said of [addressOfTheNext, fingerprintOfTheNext])
    assert.ok(partWithoutARow.includes(said));
  log(
    "받아들인 기기가 끊겨 서명된 기기가 없는 회사: 회사의 기기 제목은 없고, 그 기기의 주소와 비교할 확인 글자는 나옴",
  );

  const { company: joined, root: approver } = await companyLedBy(
    "p-of-the-third@company.example",
  );
  setMember(fake, joined, {
    address: ADDRESS_WITH_A_PASSKEY,
    mayManage: false,
  });
  await startAMatchFrom(pageOfTheThird);
  await untilTheCompanySays(pageOfTheThird, joined, sentencesOfACompany.waits);
  await approver.match();
  const { page: pageOfTheApprover, list } = await approver.list();
  const [thirdAsItWaits] = (await approver.part(joined)).waiting;
  assert.ok(thirdAsItWaits);
  await pageOfTheApprover.approve(list, joined.id, thirdAsItWaits.device);
  await approver.match();
  const waitsForAnother = await deviceThatWaitsIn(joined, "g");
  const saidOfADeviceThatWaits = [
    headingOfTheDevicesThatWait,
    compareWithThePageOfTheDevice,
    waitsForAnother.address,
    fingerprintByNode(await waitsForAnother.device.withKeys()),
  ];
  for (const { mayManage, shown, buttons } of [
    { mayManage: false, shown: sentencesOfACompany.shares, buttons: [] },
    {
      mayManage: true,
      shown: headingOfTheDevicesOfACompany,
      buttons: [endInACompany],
    },
  ]) {
    setMember(fake, joined, { address: ADDRESS_WITH_A_PASSKEY, mayManage });
    await startAMatchFrom(pageOfTheThird);
    await untilTheCompanySays(pageOfTheThird, joined, shown);
    const part = await partOfTheCompanyOn(pageOfTheThird, joined);
    assert.deepEqual(
      saidOfADeviceThatWaits.filter((said) => part.text.includes(said)),
      [],
    );
    assert.deepEqual(part.buttons, buttons);
  }
  await approver.match();
  await startAMatchFrom(pageOfTheThird);
  await untilTheCompanySays(pageOfTheThird, joined, waitsForAnother.address);
  log(
    "승인할 수 없는 기기의 페이지: 관리하지 않는 구성원에게도, 아직 승인할 수 없는 관리자에게도 기다리는 기기의 제목, 문장, 줄, 단추가 없고, 승인할 수 있게 되면 나옴",
  );

  await addInThePopupOf(third, "보낸 항목", company);
  await untilTheTestSees(() => lastingIn(company).length === 1);
  await settled(pageOfTheThird);
  leaves(fake, company, ADDRESS_WITH_A_PASSKEY);
  await addInThePopupOf(third, "보내지 않은 항목", company);
  const saidOfTheCompanyLeft = [
    sentenceOfTheRemovedEntries(company.name, countOfEntries.of(1)),
    sentenceOfTheEntriesKeptAsOnesOfThePerson(
      company.name,
      countOfEntries.of(1),
    ),
  ];
  await until(
    pageOfTheThird,
    () => document.querySelectorAll("#left-companies p").length === 2,
  );
  assert.deepEqual(
    await saidOfTheCompaniesLeft(pageOfTheThird),
    saidOfTheCompanyLeft,
  );
  await fitsANarrowWindow(pageOfTheThird, "company-left");
  assert.deepEqual(
    new Set(titlesOf(await entriesOf(third, emptyVault.dek))),
    new Set(["보내지 않은 항목", "함께 쓰는 항목"]),
  );
  await pageOfTheThird.reload();
  await settled(pageOfTheThird);
  assert.deepEqual(await saidOfTheCompaniesLeft(pageOfTheThird), []);
  log(
    "회사에서 빠진 기기: 열린 페이지에 지운 항목과 개인 항목으로 남긴 항목의 문장이 한 번 나오고, 다시 불러오면 없음",
  );

  await addInThePopupOf(third, "혼자 쓰는 회사의 항목", led);
  await untilTheTestSees(() => lastingIn(led).length === 1);
  await pressToEndThisDevice(pageOfTheThird);
  assert.deepEqual((await questionOf(pageOfTheThird)).further, [
    noOtherDeviceApproves(led.name, "이 기기"),
    noOtherDeviceHoldsTheKey(led.name, "이 기기"),
  ]);
  await press(pageOfTheThird, "연결 끊기", "dialog");
  await untilTheHeadingIs(pageOfTheThird, "회사 계정에 연결");
  await until(
    pageOfTheThird,
    () => document.querySelector("#left-companies p") !== null,
  );
  assert.deepEqual(await saidOfTheCompaniesLeft(pageOfTheThird), [
    sentenceOfTheRemovedEntries(led.name, countOfEntries.of(1)),
  ]);
  const entriesAfterTheEnd = await entriesOf(third, emptyVault.dek);
  assert.equal(entriesAfterTheEnd.length, 2);
  assert.ok(entriesAfterTheEnd.every((entry) => !("company" in entry)));
  assert.ok(
    !(await storagesOf(pageOfTheThird)).local.includes("account-connection/"),
  );
  log(
    "회사의 하나뿐인 기기를 스스로 끊기: 두 문장이 있는 물음, 회사 항목이 없는 파일과 연결이 없는 저장소, 서버 걸음과 지웠다는 문장",
  );

  assert.ok(requestsOfPages.some(({ to }) => to === "/api/devices"));
  assert.deepEqual(
    requestsOfPages.filter(({ from }) => from !== "/account/account.html"),
    [{ from: "/options/options.html", to: "/api/keys/passkeys" }],
  );
  assert.deepEqual(
    requestsOfPages.filter(({ to }) => to.startsWith("/api/entries")),
    [],
  );
  assert.ok(countOf("GET /api/entries") > 0);
  log(
    "서버로 간 요청: 계정 페이지가 아닌 페이지에서는 설정 페이지가 패스키를 놓은 하나뿐이고, 항목 요청은 어느 페이지에서도 가지 않음",
  );

  const keeper = await connectedDeviceOf("d4", ADDRESS_THAT_KEEPS_A_PASSKEY);
  const beside = await connectedDeviceOf(
    "d5",
    ADDRESS_THAT_KEEPS_A_PASSKEY,
    keeper.connectionKey,
  );
  const keptForThePerson = await registeredOn(keeper.device, ALICE);
  await untilTheMatchesBring(keeper, beside, countOfEntries.of(1));
  await signsInOn(beside.device, ALICE, keptForThePerson);
  log(
    "한 기기가 보관한 서비스의 패스키: 두 기기를 맞춘 뒤 둘째 기기의 로그인을 서비스가 받음",
  );

  const writingsOfTheKeys = (await entriesOf(keeper.device, keeper.dek))
    .flatMap((entry) => passkeyIn(entry) ?? [])
    .flatMap(({ privateKey }) => writingsOf(privateKey));
  assert.ok(writingsOfTheKeys.length > 0);
  const toldByThePage = await textsKeptIn(keeper.page, "toldOfTheTests");
  assert.ok(toldByThePage.length > 0);
  const readOnThePage = [
    ...toldByThePage,
    await documentOf(keeper.page),
    JSON.stringify(await storagesOf(keeper.page)),
  ].join("\n");
  assert.deepEqual(
    writingsOfTheKeys.filter((written) => readOnThePage.includes(written)),
    [],
  );
  log(
    "계정 페이지가 열린 채 서비스의 패스키를 맞추기: 페이지의 메시지와 문서와 저장소에 비밀 키 없음",
  );

  await beside.page.close();
  await holdInTheFile(beside.device, beside.dek, [
    ...(await entriesOf(beside.device, beside.dek)),
    entryWith(undefined, {
      url: ADDRESS_OF_THE_SERVICE,
      username: CAROL,
      password: PASSWORD_OF_AN_ENTRY,
    }),
  ]);
  const askedBeforeTheUse = fake.asked.length;
  const requestsOfPagesBeforeTheUse = requestsOfPages.length;
  const keptBeforeTheUse = lastingOnTheAccount(
    ADDRESS_THAT_KEEPS_A_PASSKEY,
  ).length;
  const optionsAway = await beside.device.open("options/options.html");
  await untilTheOptionsAre(optionsAway, "unlocked");
  const lockInThePopup = async () => {
    const opened = await beside.device.open("popup/popup.html");
    await opened.waitForSelector("#btn-lock", { visible: true });
    await opened.click("#btn-lock");
    await untilTheOptionsAre(optionsAway, "locked");
    return opened;
  };
  const popupAway = await lockInThePopup();
  await popupAway.waitForSelector("#unlock-password", { visible: true });
  await openByTheMasterPassword(popupAway, "#unlock-password");
  await popupAway.waitForSelector("#btn-add", { visible: true });
  await popupAway.close();
  await addInThePopupOf(beside.device, "페이지를 닫고 더한 항목");
  await fillTheFormOn(beside.device);
  await untilTheTestSees(
    () =>
      lastingOnTheAccount(ADDRESS_THAT_KEEPS_A_PASSKEY).length ===
      keptBeforeTheUse + 2,
  );
  await lockInThePopup();
  assert.deepEqual(requestsOfPages.slice(requestsOfPagesBeforeTheUse), []);
  assert.deepEqual(
    fake.asked
      .slice(askedBeforeTheUse)
      .map(({ path: asked }) => asked)
      .filter((asked) => !pathOfTheBackgroundWithoutACompany.test(asked)),
    [],
  );
  log(
    "회사가 없는 연결된 기기에서 계정 페이지를 닫은 채 마스터 비밀번호로 열고, 항목을 더하고, 양식을 채우고, 잠그기: 백그라운드만 항목, 회사 목록, 쇼핑몰의 단어를 요청함",
  );

  const shared = fake.companies.add("패스키를 함께 쓰는 회사");
  setMember(fake, shared, {
    address: ADDRESS_THAT_KEEPS_A_PASSKEY,
    mayManage: true,
  });
  await startAMatchFrom(keeper.page);
  await untilTheCompanySays(keeper.page, shared, sentencesOfACompany.shares);
  setMember(fake, shared, {
    address: ADDRESS_OF_A_SECOND_MEMBER,
    mayManage: false,
  });
  const member = await connectedDeviceOf("d6", ADDRESS_OF_A_SECOND_MEMBER);
  await startAMatchFrom(member.page);
  await untilTheCompanySays(member.page, shared, sentencesOfACompany.waits);
  await startAMatchFrom(keeper.page);
  await untilTheCompanySays(keeper.page, shared, ADDRESS_OF_A_SECOND_MEMBER);
  await keeper.page
    .locator(`.company li [id^="approve-${shared.id}"]` as const)
    .click();
  await untilNothingWaits(keeper.page);
  await holdInTheFile(keeper.device, keeper.dek, [
    ...(await entriesOf(keeper.device, keeper.dek)),
    entryWith(undefined, {
      url: ADDRESS_OF_THE_SERVICE,
      username: BOB,
      company: shared.id,
    }),
  ]);
  const keptForTheCompany = await registeredOn(keeper.device, BOB);
  await untilTheMatchesBring(keeper, member, countOfEntries.of(1));
  await signsInOn(member.device, BOB, keptForTheCompany);

  leaves(fake, shared, ADDRESS_OF_A_SECOND_MEMBER);
  await untilTheMatchesBring(keeper, member, countOfEntries.of(0));
  const afterTheRemoval = await visitOn(member.device);
  await (await afterTheRemoval.get()).goesToTheBrowser();
  await afterTheRemoval.page.close();
  log(
    "회사 항목에 보관한 서비스의 패스키: 다른 구성원의 기기에서 로그인되고, 회사 항목이 지워진 뒤에는 브라우저가 답함",
  );

  const deviceOfTwoAccounts = await approvesForTheFurtherAccount();

  if (process.platform === "darwin") {
    const mac = await connectsTheCommandsOfAMac();
    await connectsTheCommandsOfTheFurtherAccount(mac, deviceOfTwoAccounts);
  }

  assert.deepEqual(pageErrors, []);
  console.log(`\n통과: 걸음 ${step}개`);
} finally {
  for (const browser of browsers) await browser.close();
  httpServer.close();
  service.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}

function thisDeviceIn(rows: Row[]) {
  const row = rows.find((each) => each.isThisDevice);
  assert.ok(row);
  return row;
}

async function endOfTheOtherOn(page: Page) {
  const button = (await page.$$(".devices li button"))[1];
  assert.ok(button);
  await button.click();
  await untilTheQuestionIsOpen(page);
}
