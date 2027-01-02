import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

import { base64UrlOf } from "chrome-vault/src/base64url";
import {
  changeTheConnection,
  nameOfTheConnectionOf,
} from "chrome-vault/src/connection";
import type { Connection } from "chrome-vault/src/connection";
import { bytesToB64, randomBytes } from "chrome-vault/src/crypto";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import { serverOfAConnection } from "chrome-vault/src/server-settings";
import type { SettingsOfTheServer } from "chrome-vault/src/server-settings";
import {
  createVault,
  readEntries,
  unlockWithPasskey,
  unlockWithPassword,
  unlockWithRecoveryKey,
  validateVault,
} from "chrome-vault/src/vault";
import type { PasskeySlot, Vault } from "chrome-vault/src/vault";
import {
  CredentialOfTheTests,
  bytesOf,
} from "chrome-vault/test/authenticators";
import { statesOfAConnection } from "chrome-vault/test/connections-of-an-earlier-version";
import { folderOfTheBuild } from "chrome-vault/test/copied-extension";
import type { VariablesOfABuild } from "chrome-vault/test/copied-extension";
import { comeToAndPress } from "chrome-vault/test/e2e/changing-browser";
import { cliTerminalOf } from "chrome-vault/test/e2e/cli-terminal";
import { giveTheHostsAHome } from "chrome-vault/test/e2e/home-of-a-host";
import {
  buildTheProgramIn,
  programIn,
} from "chrome-vault/test/e2e/program-of-the-vault";
import { settingsOfTheTests } from "chrome-vault/test/fake-server";
import { storageArea } from "chrome-vault/test/fakes";
import { keyDerivedByNode } from "chrome-vault/test/passkey-pages";
import { plain } from "code-checks/values/kind";
import { milliseconds, minutes } from "code-checks/values/time";
import type { Milliseconds, Minutes } from "code-checks/values/time";
import puppeteer, { TargetType } from "puppeteer-core";
import type { EvaluateFunc, Page } from "puppeteer-core";

interface SaltsOfTheTests {
  first: string;
  second: string;
}

interface CreationOfThePage {
  rpId: string;
  residentKey: string;
  userVerification: string;
  user: string;
  excluded: string[];
  salts: SaltsOfTheTests;
}

interface AskOfThePage {
  address: string;
  rpId: string;
  userVerification: string;
  allowed: string[];
  salts: Record<string, SaltsOfTheTests>;
}

interface GivenOutput {
  credential: string;
  outputs: string[];
}

interface RecordOfThePage {
  creations: CreationOfThePage[];
  asks: AskOfThePage[];
  given: GivenOutput[];
  messages: string[];
  tabs: string[];
  closes: string[];
  isToHoldTheAnswer: boolean;
  letTheAnswerGo?: () => void;
}

declare global {
  interface Window {
    recordOfThePage: RecordOfThePage;
  }
}

const SHOTS = process.env.SHOTS_DIR;
const PASSWORD = "passkey page pw 1";
const NEXT_PASSWORD = "passkey page pw 2";
const PASSWORD_AFTER_THE_RECOVERY = "passkey page pw 3";
const PASSWORD_OF_AN_ENTRY = "S3cret!pw#42";
const RP_ID = "localhost";
const WIDE = { width: 900, height: 1000 };
const NARROW = { width: 320, height: 800 };
const sleep = (length: Milliseconds) =>
  new Promise((r) => setTimeout(r, plain(length)));
const timeBefore = (length: Minutes) =>
  new Date(Date.now() - plain(length) * 60_000).toISOString();

const added = "패스키를 추가했어요";
const mayBeDeleted =
  "이 기기에 만들어진 패스키는 금고에서 쓰지 않으니, 기기의 비밀번호 목록에서 지워도 돼요";
const stillLocked =
  "패스키를 확인하지 못해서 금고가 잠겨 있어요. 다시 시도해 주세요";
const opensNothing =
  "이 패스키로는 금고를 열 수 없어요. 다른 방법으로 열어 주세요";
const notUsable = "나중에 추가한 패스키와 도메인이 달라서 지금은 쓸 수 없어요";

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

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vault-passkey-e2e-"));
const VAULT_BIN = programIn(tmp);
const VAULT_FILE = path.join(tmp, "data", "vault.json");
const PROFILE = path.join(tmp, "profile");
const EXTENSION = path.join(tmp, "extension");
const DOWNLOADS = path.join(tmp, "downloads");
const ENV = { ...process.env, VAULT_FILE };

const buildTheExtension = (variables: VariablesOfABuild) =>
  fs.cpSync(folderOfTheBuild(variables), EXTENSION, { recursive: true });

const serverOfTheCompany = http.createServer((request, response) => {
  response
    .writeHead(request.url === "/api/settings" ? 200 : 404, {
      "content-type": "application/json",
    })
    .end(JSON.stringify(settingsOfTheCompany));
});
serverOfTheCompany.listen(0, "127.0.0.1");
await once(serverOfTheCompany, "listening");
const placeOfTheServer = serverOfTheCompany.address();
assert.ok(typeof placeOfTheServer === "object" && placeOfTheServer !== null);
const settingsOfTheCompany = {
  ...settingsOfTheTests,
  address: `http://127.0.0.1:${placeOfTheServer.port}` as const,
  passkeyDomain: RP_ID,
} satisfies SettingsOfTheServer;

async function storageWithAConnection(
  passkeyDomain: string,
  state: Connection["state"],
) {
  const kept = storageArea();
  await changeTheConnection(
    { kind: "open", keyOfTheFile: dek, vault: vaultAtFirst.id, storage: kept },
    () => ({
      server: {
        ...serverOfAConnection.parse(settingsOfTheTests),
        passkeyDomain,
      },
      address: "name@company.example",
      keyOfTheAccount: "",
      keyPairs: {
        signature: { publicKey: "", privateKey: "" },
        encryption: { publicKey: "", privateKey: "" },
      },
      gotTheKeyBy: "drawing",
      state,
      keyNotKept: null,
      endedByItsPerson: false,
    }),
  );
  return Object.fromEntries(kept.data);
}

const textOfTheFile = () => fs.readFileSync(VAULT_FILE, "utf8");
const vaultOfTheFile = () => validateVault(JSON.parse(textOfTheFile()));
const slotsOfTheFile = () => vaultOfTheFile().passkeys ?? [];
const fileWithout = (...fields: (keyof Vault)[]) =>
  Object.fromEntries(
    Object.entries(vaultOfTheFile()).filter(
      ([name]) => !fields.some((field) => field === name),
    ),
  );

function writeTheFile(vault: Vault) {
  fs.mkdirSync(path.dirname(VAULT_FILE), { recursive: true, mode: 0o700 });
  fs.writeFileSync(VAULT_FILE, `${JSON.stringify(vault, null, 2)}\n` as const, {
    mode: 0o600,
  });
}

const writeTheSlots = (passkeys: PasskeySlot[]) =>
  writeTheFile({ ...vaultOfTheFile(), passkeys });

const {
  vault: vaultAtFirst,
  dek,
  recoveryKey: keyAtFirst,
} = await createVault(PASSWORD, [
  { id: "at-first", title: "처음 항목", password: PASSWORD_OF_AN_ENTRY },
]);
const titlesOfTheFile = async () =>
  (await readEntries(vaultOfTheFile(), dek)).map(({ title }) => title);

const openCliTerminal = cliTerminalOf(VAULT_BIN, ENV);

async function terminalWithThePassword(password: string, ...args: string[]) {
  const terminal = openCliTerminal(...args);
  await terminal.expect("마스터 비밀번호: ");
  terminal.type(password);
  return terminal;
}

async function listOfTheTerminal(password: string) {
  const terminal = await terminalWithThePassword(password, "login", "list");
  await terminal.expect("개");
  assert.equal(await terminal.exit(), 0);
  return terminal.screen;
}

async function addInTheTerminal(title: string) {
  const terminal = await terminalWithThePassword(
    PASSWORD,
    "login",
    "add",
    title,
  );
  await terminal.expect("이메일: ");
  terminal.type("name@example.com");
  await terminal.expect("\n비밀번호: ");
  terminal.type(PASSWORD_OF_AN_ENTRY);
  await terminal.expect("비밀번호 확인: ");
  terminal.type(PASSWORD_OF_AN_ENTRY);
  await terminal.expect("저장했습니다");
  assert.equal(await terminal.exit(), 0);
}

function recordThePage() {
  if (location.protocol !== "chrome-extension:") return;
  window.recordOfThePage = {
    creations: [],
    asks: [],
    given: [],
    messages: [],
    tabs: [],
    closes: [],
    isToHoldTheAnswer: false,
  };
  const record = window.recordOfThePage;

  const base64 = {
    of(source: BufferSource | undefined) {
      if (source === undefined) return "";
      const bytes = ArrayBuffer.isView(source)
        ? new Uint8Array(source.buffer, source.byteOffset, source.byteLength)
        : new Uint8Array(source);
      return btoa(String.fromCodePoint(...bytes));
    },
  };
  const saltsOf = (values: AuthenticationExtensionsPRFValues | undefined) => ({
    first: base64.of(values?.first),
    second: base64.of(values?.second),
  });
  const identifiersOf = (
    descriptors: PublicKeyCredentialDescriptor[] | undefined,
  ) => (descriptors ?? []).map(({ id }) => base64.of(id));
  const answered = async (credential: Credential | null) => {
    if (credential instanceof PublicKeyCredential) {
      const { first, second } =
        credential.getClientExtensionResults().prf?.results ?? {};
      record.given.push({
        credential: base64.of(credential.rawId),
        outputs: [base64.of(first), base64.of(second)].filter(Boolean),
      });
    }
    if (record.isToHoldTheAnswer)
      await new Promise<void>((resolve) => {
        record.letTheAnswerGo = resolve;
      });
    return credential;
  };

  const { credentials } = navigator;
  const create = credentials.create.bind(credentials);
  const get = credentials.get.bind(credentials);
  Object.assign(credentials, {
    create: async (options: CredentialCreationOptions) => {
      const asked = options.publicKey;
      record.creations.push({
        rpId: asked?.rp.id ?? "",
        residentKey: asked?.authenticatorSelection?.residentKey ?? "",
        userVerification: asked?.authenticatorSelection?.userVerification ?? "",
        user: base64.of(asked?.user.id),
        excluded: identifiersOf(asked?.excludeCredentials),
        salts: saltsOf(asked?.extensions?.prf?.eval),
      });
      return answered(await create(options));
    },
    get: async (options: CredentialRequestOptions) => {
      const asked = options.publicKey;
      record.asks.push({
        address: location.href,
        rpId: asked?.rpId ?? "",
        userVerification: asked?.userVerification ?? "",
        allowed: identifiersOf(asked?.allowCredentials),
        salts: Object.fromEntries(
          Object.entries(asked?.extensions?.prf?.evalByCredential ?? {}).map(
            ([credential, values]) => [credential, saltsOf(values)],
          ),
        ),
      });
      return answered(await get(options));
    },
  });

  const { runtime } = chrome;
  const sendMessage = runtime.sendMessage.bind(runtime);
  const sendNativeMessage = runtime.sendNativeMessage.bind(runtime);
  Object.assign(runtime, {
    sendMessage: (message: unknown) => {
      record.messages.push(JSON.stringify(message));
      return sendMessage<unknown, unknown>(message);
    },
    sendNativeMessage: (host: string, message: object) => {
      record.messages.push(JSON.stringify(message));
      return sendNativeMessage(host, message).then((answer: unknown) => answer);
    },
  });
  Object.assign(chrome.tabs, {
    create: async ({ url }: chrome.tabs.CreateProperties) => {
      record.tabs.push(url ?? "");
    },
  });
  window.close = () => {
    record.closes.push(location.href);
  };
}

const until = <Params extends unknown[]>(
  page: Page,
  fn: EvaluateFunc<Params>,
  ...args: Params
) => page.waitForFunction(fn, { polling: 50 }, ...args);

const untilTheTextIs = (page: Page, selector: string, text: string) =>
  until(
    page,
    (at: string, expected: string) =>
      document.querySelector(at)?.textContent === expected,
    selector,
    text,
  ).catch(async (cause: unknown) => {
    const shown = await page.$eval(selector, (e) => e.textContent);
    throw new Error(`${selector}: "${shown}" ≠ "${text}"`, { cause });
  });

const statusIs = (page: Page, state: string) =>
  until(
    page,
    (expected: string) =>
      document.querySelector<HTMLElement>("#status")?.dataset.state ===
      expected,
    state,
  );

const shows = (page: Page, selector: string) =>
  page.$eval(selector, (e) => e.checkVisibility());

const recordOf = (page: Page) => page.evaluate(() => window.recordOfThePage);

async function type(page: Page, selector: string, typed: string) {
  await page.$eval(selector, (e) => {
    if (e instanceof HTMLInputElement) e.value = "";
  });
  await page.type(selector, typed);
}

const rowsOf = (page: Page) =>
  page.$$eval("#passkeys-list li", (rows) =>
    rows.map((row) => ({
      texts: [...(row.querySelector(".device-main")?.childNodes ?? [])].map(
        (part) => part.textContent ?? "",
      ),
      buttons: [...row.querySelectorAll("button")].map(
        (button) => button.textContent ?? "",
      ),
    })),
  );

type RowOfAPasskey = 1 | 2 | 3;

const buttonOfTheRow = (row: RowOfAPasskey) =>
  `#passkeys-list li:nth-child(${row}) button` as const;

const askedOn = (page: Page) =>
  page.$eval("#question", (dialog) => ({
    isOpen: dialog instanceof HTMLDialogElement && dialog.open,
    text: dialog.querySelector("p")?.textContent,
    buttons: [...dialog.querySelectorAll("button")].map(
      (each) => each.textContent,
    ),
    holdsTheFocus: dialog.contains(document.activeElement),
  }));

const untilTheQuestionIsOpen = (page: Page, isOpen: boolean) =>
  until(
    page,
    (expected: boolean) => document.querySelector("dialog")?.open === expected,
    isOpen,
  );

async function pressAndBeAsked(page: Page, selector: string) {
  await page.bringToFront();
  await page.locator(selector).click();
  await untilTheQuestionIsOpen(page, true);
}

const confirmTheQuestion = (page: Page) => page.click("#question-confirm");

const spoiled = (slot: PasskeySlot) => ({
  ...slot,
  wrapped: {
    ...slot.wrapped,
    ct: bytesToB64(randomBytes(countOfBytes.of(48))),
  },
});

async function initInTheTerminal() {
  const terminal = openCliTerminal("file", "init");
  await terminal.expect("마스터 비밀번호 (10자 이상)");
  terminal.type(PASSWORD);
  await terminal.expect("확인: ");
  terminal.type(PASSWORD);
  await terminal.expect("Enter 를 누르세요.");
  terminal.type("");
  await terminal.expect("복구 키를 저장할 폴더");
  terminal.type("-");
  await terminal.expect("마지막 4글자를 입력하세요: ");
  const [key] = /(?:[0-9A-Z]{4}-){7}[0-9A-Z]{4}/u.exec(terminal.screen) ?? [];
  assert.ok(key, "vault file init 이 복구 키를 보였다");
  terminal.type(key.slice(-4));
  await terminal.expect("금고를 만들었습니다");
  assert.equal(await terminal.exit(), 0);
}

async function fitsANarrowWindow(page: Page, card: string, name: string) {
  await page.setViewport(NARROW);
  const widerThanTheWindow = await page.$$eval(
    `${card}, ${card} *`,
    (parts, width) =>
      parts
        .filter((part) => part.getBoundingClientRect().right > width)
        .map((part) => part.id || part.outerHTML.slice(0, 80)),
    NARROW.width,
  );
  if (SHOTS)
    await page.screenshot({
      path: path.join(SHOTS, `narrow-${name}.png`),
      fullPage: true,
    });
  await page.setViewport(WIDE);
  if (SHOTS)
    await page.screenshot({
      path: path.join(SHOTS, `wide-${name}.png`),
      fullPage: true,
    });
  assert.deepEqual(widerThanTheWindow, [], `${name}: 창보다 넓다`);
}

async function linesOfTheStatusInANarrowWindow(page: Page) {
  await page.setViewport(NARROW);
  const lines = await page.$eval("#status", (status) => {
    const text = document.createRange();
    text.selectNodeContents(status);
    return text.getClientRects().length;
  });
  await page.setViewport(WIDE);
  return lines;
}

async function authenticatorsOn(page: Page) {
  const webAuthn = await page.createCDPSession();
  await webAuthn.send("WebAuthn.enable", { enableUI: false });
  return async ({ hasPrf }: { hasPrf: boolean }) => {
    const { authenticatorId } = await webAuthn.send(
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
          hasPrf,
        },
      },
    );
    return {
      refuseThePerson: () =>
        webAuthn.send("WebAuthn.setUserVerified", {
          authenticatorId,
          isUserVerified: false,
        }),
      held: async () =>
        (await webAuthn.send("WebAuthn.getCredentials", { authenticatorId }))
          .credentials,
      forget: (credentialId: string) =>
        webAuthn.send("WebAuthn.removeCredential", {
          authenticatorId,
          credentialId,
        }),
      remove: () =>
        webAuthn.send("WebAuthn.removeVirtualAuthenticator", {
          authenticatorId,
        }),
    };
  };
}

async function refuseThePersonOn(page: Page) {
  const authenticatorWith = await authenticatorsOn(page);
  await (await authenticatorWith({ hasPrf: true })).refuseThePerson();
}

function connectTheHostIn(profile: string) {
  const hosts = path.join(profile, "NativeMessagingHosts");
  execFileSync(VAULT_BIN, ["chrome", "connect", "--dir", hosts], {
    cwd: tmp,
    env: ENV,
  });
  giveTheHostsAHome(hosts, VAULT_BIN, path.join(tmp, "home"));
}

function extensionThatRecordsFromItsStart() {
  const folder = path.join(tmp, "extension-that-records");
  fs.cpSync(folderOfTheBuild({}), folder, { recursive: true });
  fs.writeFileSync(
    path.join(folder, "options", "recorder.js"),
    `(${recordThePage.toString()})();` as const,
  );
  const page = path.join(folder, "options", "options.html");
  const markup = fs.readFileSync(page, "utf8");
  assert.ok(markup.includes("<head>"));
  fs.writeFileSync(
    page,
    markup.replace("<head>", '<head><script src="recorder.js"></script>'),
  );
  return folder;
}

async function theBrowserRestoresTheTab(pageOfTheOptions: string) {
  const extension = extensionThatRecordsFromItsStart();
  const profile = path.join(tmp, "profile-that-is-restored");
  connectTheHostIn(profile);
  const start = (...more: string[]) =>
    puppeteer.launch({
      executablePath: findChrome(),
      headless: !process.env.HEADFUL,
      pipe: true,
      userDataDir: profile,
      enableExtensions: true,
      args: [
        `--load-extension=${extension}`,
        `--disable-extensions-except=${extension}`,
        "--no-first-run",
        "--no-default-browser-check",
        ...more,
      ],
      env: ENV,
    });

  const browserThatEnds = await start();
  try {
    await browserThatEnds.waitForTarget((t) =>
      t.url().endsWith("/src/background.js"),
    );
    const page = await browserThatEnds.newPage();
    await refuseThePersonOn(page);
    await page.goto(`${pageOfTheOptions}#passkey`);
    await untilTheTextIs(page, "#unlock-msg", stillLocked);
    assert.deepEqual(
      (await recordOf(page)).asks.map(({ address }) => address),
      [pageOfTheOptions],
    );
  } finally {
    await browserThatEnds.close();
  }

  const browserThatRestores = await start("--restore-last-session");
  try {
    const target = await browserThatRestores.waitForTarget((t) =>
      t.url().startsWith(pageOfTheOptions),
    );
    const page = await target.page();
    assert.ok(page);
    await page.bringToFront();
    await page.waitForSelector("#btn-open-passkey:not([hidden])");
    await sleep(milliseconds.of(300));
    assert.equal(page.url(), pageOfTheOptions);
    assert.deepEqual((await recordOf(page)).asks, []);
    await refuseThePersonOn(page);
    await page.locator("#btn-open-passkey").click();
    await untilTheTextIs(page, "#unlock-msg", stillLocked);
    assert.equal((await recordOf(page)).asks.length, 1);
  } finally {
    await browserThatRestores.close();
  }
}

buildTheProgramIn(tmp);
buildTheExtension({});
writeTheFile(vaultAtFirst);

const browser = await puppeteer.launch({
  executablePath: findChrome(),
  headless: !process.env.HEADFUL,
  pipe: true,
  userDataDir: PROFILE,
  enableExtensions: [EXTENSION],
  args: ["--no-first-run", "--no-default-browser-check"],
  env: ENV,
});

const pageErrors = new Array<string>();
const requestsOutside = new Array<string>();
const settingsAsked = `${settingsOfTheCompany.address}/api/settings` as const;
let timesTheServerWasNamed = 0;

try {
  connectTheHostIn(PROFILE);
  const target = await browser.waitForTarget(
    (t) =>
      t.type() === TargetType.SERVICE_WORKER &&
      t.url().endsWith("/src/background.js"),
  );
  const origin = `chrome-extension://${new URL(target.url()).host}` as const;
  const pageOfTheOptions = `${origin}/options/options.html` as const;
  const pageOfTheAccount = `${origin}/account/account.html` as const;
  const downloads = await browser.target().createCDPSession();
  await downloads.send("Browser.setDownloadBehavior", {
    behavior: "allow",
    downloadPath: DOWNLOADS,
  });
  const recordedPage = async () => {
    const page = await browser.newPage();
    page.on("pageerror", (e: unknown) =>
      pageErrors.push(e instanceof Error ? e.message : String(e)),
    );
    page.on(
      "console",
      (m) => m.type() === "error" && pageErrors.push(m.text()),
    );
    page.on("request", (request) => {
      if (/^https?:/u.test(request.url())) requestsOutside.push(request.url());
    });
    await page.evaluateOnNewDocument(recordThePage);
    await page.setViewport(WIDE);
    return page;
  };

  const options = await recordedPage();
  const authenticatorWith = await authenticatorsOn(options);

  const outputs = new Map<string, string[]>();
  const messages = new Array<string>();
  const keepTheRecord = async (page: Page) => {
    const record = await recordOf(page);
    messages.push(...record.messages);
    for (const given of record.given)
      if (given.outputs.length > 0)
        outputs.set(given.credential, given.outputs);
    return record;
  };
  const visitTheOptions = async (state: string, hash = "") => {
    await keepTheRecord(options);
    await options.bringToFront();
    await options.evaluate(
      (address: string) => history.replaceState(null, "", address),
      `${pageOfTheOptions}${hash}`,
    );
    await options.reload();
    await statusIs(options, state);
  };
  await options.goto(pageOfTheOptions);
  const popup = await recordedPage();
  const visitThePopup = async (screen: string) => {
    await popup.bringToFront();
    await popup.goto(`${origin}/popup/popup.html`);
    await popup.waitForSelector(`#screen-${screen}:not([hidden])`);
  };
  const openByTheMasterPassword = async (password = PASSWORD) => {
    await options.bringToFront();
    await type(options, "#unlock-pw", password);
    await options.click("#btn-unlock");
    await statusIs(options, "unlocked");
  };
  const lockOnThePage = async () => {
    await options.bringToFront();
    await options.click("#btn-lock-now");
    await statusIs(options, "locked");
  };
  const pressAdd = async () => {
    await options.bringToFront();
    await options.waitForSelector("#btn-add-passkey", { visible: true });
    await options.click("#btn-add-passkey");
  };
  const fillAnEntry = async (title: string) => {
    await popup.click("#btn-add");
    await popup.type("#edit-name", title);
    await popup.type("#edit-username", "name@example.com");
    await popup.type("#edit-password", PASSWORD_OF_AN_ENTRY);
  };
  const saveTheEntry = async () => {
    await popup.bringToFront();
    await popup.click("#btn-save");
    await popup.waitForSelector("#screen-list:not([hidden])");
  };
  const offersAPasskey = async () => ({
    popup: await shows(popup, "#btn-passkey"),
    page: await shows(options, "#btn-open-passkey"),
  });
  const storages = () =>
    options.evaluate(async () => ({
      local: JSON.stringify(await chrome.storage.local.get(null)),
      sync: JSON.stringify(await chrome.storage.sync.get(null)),
      session: await chrome.storage.session.get(null),
    }));

  const holdAConnection = async (
    passkeyDomain: string,
    state: Connection["state"],
  ) =>
    options.evaluate(
      (items: Record<string, unknown>) => chrome.storage.local.set(items),
      await storageWithAConnection(passkeyDomain, state),
    );

  await visitThePopup("locked");
  await visitTheOptions("locked");
  await options.evaluate(() =>
    chrome.storage.local.set({ settings: { deviceName: "사무실 PC" } }),
  );
  for (const state of [
    statesOfAConnection.connected,
    statesOfAConnection.waits,
  ]) {
    await holdAConnection(RP_ID, state);
    await visitThePopup("locked");
    await visitTheOptions("locked");
    assert.deepEqual(await offersAPasskey(), { popup: false, page: false });
    for (const [page, field] of [
      [popup, "#unlock-password"],
      [options, "#unlock-pw"],
    ] as const) {
      assert.equal(await shows(page, field), true);
      assert.equal(
        await page.$eval("#btn-unlock", (button) =>
          button.checkVisibility() ? button.textContent?.trim() : "",
        ),
        "잠금 해제",
      );
    }
    assert.equal(await shows(options, "#card-passkeys"), false);
  }
  log("패스키가 없는 잠긴 금고: 팝업과 설정 페이지가 마스터 비밀번호만 묻는다");

  await openByTheMasterPassword();
  await visitThePopup("list");
  await fillAnEntry("팝업 항목");
  await saveTheEntry();
  await addInTheTerminal("터미널 항목");
  await visitTheOptions("unlocked");
  await untilTheTextIs(options, "#passkeys-none", "추가한 패스키가 없어요");
  assert.equal(await shows(options, "#btn-add-passkey"), true);
  assert.deepEqual(await rowsOf(options), []);
  assert.deepEqual(vaultOfTheFile().password, vaultAtFirst.password);
  assert.equal("passkeys" in vaultOfTheFile(), false);
  assert.equal((await titlesOfTheFile()).length, 3);
  log(
    "패스키 없이 쓴 금고: 팝업과 vault login add 가 쓴 뒤에도 password 는 그대로이고 passkeys 가 없다",
  );

  const withoutPrf = await authenticatorWith({ hasPrf: false });
  const beforeAnyPasskey = textOfTheFile();
  await pressAdd();
  await untilTheTextIs(
    options,
    "#passkeys-msg",
    `이 기기의 패스키로는 금고를 열 수 없어요\n${mayBeDeleted}`,
  );
  assert.equal((await withoutPrf.held()).length, 1);
  assert.equal(textOfTheFile(), beforeAnyPasskey);
  assert.equal(await shows(options, "#passkeys-msg"), true);
  await withoutPrf.remove();
  log(
    "PRF 가 없는 인증기: 파일은 그대로이고, 만든 패스키를 지워도 된다고 말한다",
  );

  const withoutAVerifiedPerson = await authenticatorWith({ hasPrf: true });
  await withoutAVerifiedPerson.refuseThePerson();
  await pressAdd();
  await untilTheTextIs(
    options,
    "#passkeys-msg",
    "패스키를 확인하지 못했어요. 다시 시도해 주세요",
  );
  assert.equal((await withoutAVerifiedPerson.held()).length, 0);
  assert.equal(textOfTheFile(), beforeAnyPasskey);
  await withoutAVerifiedPerson.remove();
  log("확인되지 않은 사람: 패스키를 만들지도 쓰지도 않는다");

  const authenticator = await authenticatorWith({ hasPrf: true });

  for (const { afterTheLock, state, message } of [
    {
      afterTheLock: openByTheMasterPassword,
      state: "unlocked",
      message: "#passkeys-msg",
    },
    {
      afterTheLock: async () => undefined,
      state: "locked",
      message: "#page-msg",
    },
  ]) {
    await visitTheOptions("unlocked");
    await options.evaluate(() => {
      window.recordOfThePage.isToHoldTheAnswer = true;
    });
    await pressAdd();
    await until(
      options,
      () => window.recordOfThePage.letTheAnswerGo !== undefined,
    );
    await lockOnThePage();
    await afterTheLock();
    await options.evaluate(() => window.recordOfThePage.letTheAnswerGo?.());
    await untilTheTextIs(
      options,
      message,
      `금고가 잠겨서 패스키를 추가하지 않았어요. 금고를 연 뒤에 다시 시도해 주세요\n${mayBeDeleted}`,
    );
    await statusIs(options, state);
    assert.equal(textOfTheFile(), beforeAnyPasskey);
    const [madeForNothing, ...noOther] = await authenticator.held();
    assert.ok(madeForNothing);
    assert.equal(noOther.length, 0);
    await authenticator.forget(madeForNothing.credentialId);
  }
  log(
    "묻는 동안 잠긴 금고: 다시 열었어도 받은 패스키를 쓰지 않고 그 까닭을 말한다",
  );

  await visitTheOptions("locked");
  await openByTheMasterPassword();
  await visitThePopup("list");
  await fillAnEntry("패스키와 함께 쓴 항목");
  const beforeTheFirst = vaultOfTheFile();
  await pressAdd();
  await untilTheTextIs(options, "#passkeys-msg", added);
  const [first, ...noSecondYet] = slotsOfTheFile();
  assert.ok(first);
  assert.equal(noSecondYet.length, 0);
  assert.deepEqual(
    { ...vaultOfTheFile(), passkeys: undefined, updatedAt: "" },
    { ...beforeTheFirst, passkeys: undefined, updatedAt: "" },
  );
  const [heldFirst, ...noOtherHeld] = await authenticator.held();
  assert.equal(noOtherHeld.length, 0);
  assert.deepEqual(
    [
      heldFirst?.credentialId,
      heldFirst?.rpId,
      heldFirst?.isResidentCredential,
      heldFirst?.userName,
    ],
    [first.credential, RP_ID, true, "사무실 PC 금고"],
  );
  assert.equal(first.rpId, RP_ID);
  assert.deepEqual((await rowsOf(options)).length, 1);
  assert.equal(
    await options.evaluate(() => document.activeElement?.id),
    "btn-add-passkey",
  );
  const { creations, asks } = await keepTheRecord(options);
  assert.equal(creations.length, 1);
  assert.deepEqual(creations[0], {
    rpId: RP_ID,
    residentKey: "required",
    userVerification: "required",
    user: heldFirst?.userHandle,
    excluded: [],
    salts: { first: first.salt, second: first.accountSalt },
  });
  assert.equal(bytesOf(creations[0]?.user ?? "").length, 32);
  assert.ok(asks.length <= 1);
  await saveTheEntry();
  assert.ok((await titlesOfTheFile()).includes("패스키와 함께 쓴 항목"));
  assert.deepEqual(slotsOfTheFile(), [first]);
  log(
    `패스키 추가: 슬롯 하나가 생기고, 그 사이 팝업에 열어 둔 양식을 저장해도 남는다 (만든 뒤에 물은 횟수 ${asks.length})`,
  );

  const afterTheFirst = textOfTheFile();
  await pressAdd();
  await untilTheTextIs(
    options,
    "#passkeys-msg",
    "이 기기의 패스키는 이미 추가했어요",
  );
  assert.equal(textOfTheFile(), afterTheFirst);
  assert.deepEqual((await recordOf(options)).creations.at(-1)?.excluded, [
    first.credential,
  ]);
  log(
    "같은 인증기로 다시 추가: 둘째 슬롯을 쓰지 않고, 이미 추가했다고만 말한다",
  );

  writeTheSlots([]);
  await pressAdd();
  await untilTheTextIs(options, "#passkeys-msg", added);
  const [second] = slotsOfTheFile();
  assert.ok(second);
  const heldBoth = await authenticator.held();
  assert.equal(heldBoth.length, 2);
  assert.equal(new Set(heldBoth.map(({ userHandle }) => userHandle)).size, 2);
  assert.equal(
    new Set([first, second].flatMap((s) => [s.salt, s.accountSalt])).size,
    4,
  );
  await keepTheRecord(options);
  log("파일에서 뺀 뒤 다시 추가: 인증기가 사용자 식별자가 다른 둘을 든다");

  const elsewhere = new CredentialOfTheTests();
  const third = {
    ...(await elsewhere.slotIn(vaultAtFirst, dek, "another.example.test")),
    addedAt: timeBefore(minutes.of(29 * 24 * 60 + 1)),
    addedByAnotherVersion: { kept: true },
  };
  const slots = [
    third,
    { ...first, addedAt: timeBefore(minutes.of(28 * 24 * 60 + 1)) },
    { ...second, addedAt: timeBefore(minutes.of(3)) },
  ];
  writeTheSlots(slots);
  await addInTheTerminal("패스키가 있는 파일의 터미널 항목");
  assert.match(await listOfTheTerminal(PASSWORD), /터미널 항목/u);
  assert.deepEqual(slotsOfTheFile(), slots);
  await visitTheOptions("unlocked");
  await until(
    options,
    () => document.querySelectorAll("#passkeys-list li").length === 3,
  );
  assert.deepEqual(await rowsOf(options), [
    { texts: ["29일 전 추가", notUsable], buttons: ["지우기"] },
    { texts: ["28일 전 추가"], buttons: ["지우기"] },
    { texts: ["3분 전 추가"], buttons: ["지우기"] },
  ]);
  assert.deepEqual(
    await options.$eval("#card-passkeys", (card) => [
      card.querySelector("h2")?.innerText,
      card.querySelector("p")?.innerText,
    ]),
    ["패스키", "지문이나 얼굴, 기기 암호로 금고를 열 수 있어요"],
  );
  assert.equal(await shows(options, "#passkeys-none"), false);
  await fitsANarrowWindow(options, "#card-passkeys", "passkeys");
  log(
    "열린 금고의 목록: vault login add 가 쓴 파일의 패스키 셋을 순서대로 보이고, 쓸 수 없는 것을 말한다",
  );

  assert.equal(await shows(options, "#btn-lock-now"), true);
  await fitsANarrowWindow(options, ".page-head", "head");
  assert.equal(await linesOfTheStatusInANarrowWindow(options), 1);
  log(
    "좁은 창의 머리: 열림이 한 줄이고, 그 옆의 이름과 지금 잠그기가 창을 넘지 않는다",
  );

  await lockOnThePage();
  assert.equal(await shows(options, "#card-passkeys"), false);
  writeTheSlots([third]);
  await visitThePopup("locked");
  await visitTheOptions("locked");
  assert.deepEqual(await offersAPasskey(), { popup: true, page: true });
  writeTheSlots(slots);
  log("연결의 도메인과 다른 패스키뿐인 금고: 패스키로 여는 길을 내놓는다");

  await visitThePopup("locked");
  await popup.waitForSelector("#btn-passkey:not([hidden])");
  const [unlockButton, passkeyButton] = await Promise.all(
    ["#btn-unlock", "#btn-passkey"].map(async (selector) =>
      (await popup.$(selector))?.boundingBox(),
    ),
  );
  assert.ok(unlockButton && passkeyButton);
  assert.ok(passkeyButton.y >= unlockButton.y + unlockButton.height);
  await popup.click("#btn-passkey");
  await until(popup, () => window.recordOfThePage.closes.length === 1);
  const recordOfThePopup = await recordOf(popup);
  assert.deepEqual(recordOfThePopup.tabs, [`${pageOfTheOptions}#passkey`]);
  assert.deepEqual(recordOfThePopup.asks, []);
  assert.deepEqual(recordOfThePopup.creations, []);
  await type(popup, "#unlock-password", PASSWORD);
  await popup.click("#btn-unlock");
  await popup.waitForSelector("#screen-list:not([hidden])");
  await popup.click("#btn-lock");
  await popup.waitForSelector("#screen-locked:not([hidden])");
  log(
    "팝업의 패스키로 열기: 설정 페이지를 #passkey 로 열고 닫히며 묻지 않고, 마스터 비밀번호도 그대로 연다",
  );

  await visitTheOptions("locked");
  await options.waitForSelector("#btn-open-passkey:not([hidden])");
  await sleep(milliseconds.of(300));
  assert.deepEqual((await recordOf(options)).asks, []);
  await fitsANarrowWindow(options, "#card-unlock", "locked");
  log(
    "낱말 없이 연 설정 페이지: 패스키로 열기를 보이고, 누르기 전에는 묻지 않는다",
  );

  await authenticator.forget(first.credential);
  const beforeTheOpening = textOfTheFile();
  await visitTheOptions("unlocked", "#passkey");
  await untilTheTextIs(options, "#page-msg", "금고를 열었어요");
  const opening = await keepTheRecord(options);
  assert.equal(opening.asks.length, 1);
  assert.deepEqual(opening.asks[0], {
    address: pageOfTheOptions,
    rpId: RP_ID,
    userVerification: "required",
    allowed: [first.credential, second.credential],
    salts: Object.fromEntries(
      [first, second].map((slot) => [
        base64UrlOf(bytesOf(slot.credential)),
        { first: slot.salt, second: slot.accountSalt },
      ]),
    ),
  });
  assert.deepEqual(
    opening.given.map(({ credential }) => credential),
    [second.credential],
  );
  assert.equal(textOfTheFile(), beforeTheOpening);
  await visitThePopup("list");
  await until(popup, () => document.querySelectorAll(".entry-main").length > 0);
  log(
    "둘째 패스키만 든 인증기: 쓸 수 있는 둘을 저마다의 salt 로 한 번 물어 열고, 파일은 그대로다",
  );

  const outputsOfTheSlots = [first, second].map((slot) => {
    const given = outputs.get(slot.credential);
    assert.ok(given, "브라우저가 준 출력을 적어 두었다");
    return { slot, given: given.map(bytesOf) };
  });
  const secrets = outputsOfTheSlots.flatMap(({ slot, given }) => [
    ...given,
    ...given.flatMap((output) =>
      [slot.salt, slot.accountSalt].map((salt) =>
        keyDerivedByNode(output, bytesOf(salt)),
      ),
    ),
  ]);
  const keyOfTheFile = bytesToB64(dek);
  const whileOpen = await storages();
  await keepTheRecord(popup);
  const kept = [
    ...messages,
    whileOpen.local,
    whileOpen.sync,
    JSON.stringify(whileOpen.session),
    textOfTheFile(),
  ];
  assert.ok(messages.length > 0);
  for (const secret of secrets)
    for (const text of [bytesToB64(secret), base64UrlOf(secret)])
      assert.equal(
        kept.some((each) => each.includes(text)),
        false,
      );
  assert.equal(whileOpen.session.dek, keyOfTheFile);
  assert.equal(
    JSON.stringify([
      whileOpen.local,
      whileOpen.sync,
      { ...whileOpen.session, dek: "" },
    ]).includes(keyOfTheFile),
    false,
  );
  log(
    "패스키가 준 것: 저장소와 파일과 메시지 어디에도 없고, 금고 키는 세션 저장소의 dek 에만 있다",
  );

  await options.evaluate(async () => {
    const alarm = await chrome.alarms.get("auto-lock");
    if (!alarm) throw new Error("자동 잠금 알람이 없다");
    await chrome.alarms.create("auto-lock", { when: Date.now() });
  });
  await statusIs(options, "locked");
  await options.waitForSelector("#btn-open-passkey:not([hidden])");
  await sleep(milliseconds.of(300));
  assert.equal((await recordOf(options)).asks.length, 1);
  assert.equal(JSON.stringify(await storages()).includes(keyOfTheFile), false);
  log(
    "자동 잠금 시각이 지나면 잠기고, 열려 있던 페이지는 다시 묻지 않으며, 금고 키는 어느 저장소에도 없다",
  );

  writeTheSlots([
    first,
    {
      ...second,
      wrapped: {
        ...second.wrapped,
        ct: bytesToB64(randomBytes(countOfBytes.of(48))),
      },
    },
  ]);
  await options.bringToFront();
  await options.click("#btn-open-passkey");
  await untilTheTextIs(options, "#unlock-msg", opensNothing);
  assert.equal(await shows(options, "#btn-open-passkey"), true);
  assert.equal(
    await options.evaluate(() => document.activeElement?.id),
    "btn-open-passkey",
  );
  await statusIs(options, "locked");
  writeTheSlots(slots);
  log("바뀐 슬롯: 금고는 잠긴 채이고 다른 방법으로 열라고 말한다");

  const theSlotsAreKeptBy = async (write: string) => {
    const vault = vaultOfTheFile();
    assert.deepEqual(vault.passkeys, slots, write);
    for (const { slot, given } of outputsOfTheSlots)
      assert.deepEqual(
        await unlockWithPasskey(vault, slot.credential, given[0]),
        dek,
        write,
      );
    assert.deepEqual(await elsewhere.opens(vault), dek, write);
  };
  const confirmTheRecoveryKey = async () => {
    await options.waitForSelector("#card-pending:not([hidden])");
    const key = await options.$eval("#pending-key", (e) => e.textContent ?? "");
    await options.click("#pending-ack");
    await options.click("#btn-pending-confirm");
    await options.waitForSelector("#card-pending", { hidden: true });
    return key;
  };

  await options.click("#btn-open-passkey");
  await statusIs(options, "unlocked");
  await visitThePopup("list");
  await fillAnEntry("지울 항목");
  await saveTheEntry();
  await theSlotsAreKeptBy("항목 저장");
  const titlesBefore = await titlesOfTheFile();
  await popup.click(".entry-main");
  await popup.waitForSelector("#btn-delete:not([hidden])");
  await comeToAndPress(popup, "#btn-delete");
  await popup.click("#btn-delete");
  await popup.waitForSelector("#screen-list:not([hidden])");
  assert.equal((await titlesOfTheFile()).length, titlesBefore.length - 1);
  await theSlotsAreKeptBy("항목 삭제");

  await options.bringToFront();
  await options.click("#btn-export");
  const backupIn = () =>
    fs.existsSync(DOWNLOADS)
      ? fs.readdirSync(DOWNLOADS).find((name) => name.endsWith(".json"))
      : undefined;
  for (let i = 0; i < 50 && !backupIn(); i++) await sleep(milliseconds.of(100));
  const backup = backupIn();
  assert.ok(backup, "백업 파일이 내려받아지지 않음");

  await type(options, "#change-current", PASSWORD);
  await type(options, "#change-pw", NEXT_PASSWORD);
  await type(options, "#change-pw2", NEXT_PASSWORD);
  await options.click("#btn-change");
  await until(options, () =>
    document.querySelector("#change-msg")?.textContent?.includes("변경했어요"),
  );
  await theSlotsAreKeptBy("마스터 비밀번호 변경");

  await type(options, "#rotate-pw", NEXT_PASSWORD);
  await options.click("#btn-rotate");
  const recoveryKey = await confirmTheRecoveryKey();
  await theSlotsAreKeptBy("새 복구 키");

  await lockOnThePage();
  await type(options, "#recover-key", recoveryKey);
  await type(options, "#recover-pw", PASSWORD_AFTER_THE_RECOVERY);
  await type(options, "#recover-pw2", PASSWORD_AFTER_THE_RECOVERY);
  await options.click("#btn-recover");
  await confirmTheRecoveryKey();
  await statusIs(options, "unlocked");
  await theSlotsAreKeptBy("복구 키로 재설정");
  assert.match(
    await listOfTheTerminal(PASSWORD_AFTER_THE_RECOVERY),
    /처음 항목|팝업 항목/u,
  );

  writeTheSlots([first]);
  await visitTheOptions("unlocked");
  const restoreFile = await options.$("input#restore-file");
  assert.ok(restoreFile);
  await restoreFile.uploadFile(path.join(DOWNLOADS, backup));
  await until(options, () =>
    document.querySelector("#restore-meta")?.textContent?.includes("백업 시점"),
  );
  await type(options, "#restore-secret", PASSWORD);
  await options.click("#restore-overwrite");
  await options.click("#btn-restore");
  await until(options, () =>
    document.querySelector("#page-msg")?.textContent?.includes("복원했어요"),
  );
  await statusIs(options, "locked");
  await theSlotsAreKeptBy("백업 복원");
  log(
    "항목 저장과 삭제, 마스터 비밀번호 변경, 새 복구 키, 복구 키로 재설정, 백업 복원 뒤에도 슬롯과 모르는 필드가 그대로이고 저마다 연다",
  );

  buildTheExtension({ VAULT_SERVER_ADDRESS: "https://moved.example.test" });
  await options.evaluate(async () => {
    const items = {
      "server.json": "passkeys.other.example",
      passkeyDomain: "passkeys.other.example",
    };
    const { local, sync, session } = chrome.storage;
    for (const area of [local, sync, session]) await area.set(items);
  });
  await visitTheOptions("locked");
  await options.click("#btn-open-passkey");
  await statusIs(options, "unlocked");
  await untilTheTextIs(options, "#page-msg", "금고를 열었어요");
  assert.deepEqual(
    (await recordOf(options)).asks.map(({ rpId }) => rpId),
    [RP_ID],
  );
  log(
    "다른 서버의 주소가 든 빌드와 다른 도메인이 든 저장소: 슬롯의 RP ID 로 묻고 같은 패스키가 연다",
  );

  await lockOnThePage();
  await authenticator.refuseThePerson();
  await visitTheOptions("locked", "#passkey");
  await untilTheTextIs(options, "#unlock-msg", stillLocked);
  assert.deepEqual(
    (await recordOf(options)).asks.map(({ address }) => address),
    [pageOfTheOptions],
  );
  assert.equal(await shows(options, "#btn-open-passkey"), true);
  await fitsANarrowWindow(options, "#card-unlock", "refused");
  await statusIs(options, "locked");
  await options.reload();
  await options.waitForSelector("#btn-open-passkey:not([hidden])");
  await sleep(milliseconds.of(300));
  assert.deepEqual((await recordOf(options)).asks, []);
  await authenticator.remove();
  log(
    "확인되지 않은 사람이 연 #passkey: 한 번 묻고 잠긴 채 그렇다고 말하며, 다시 불러온 페이지는 누르기 전에 묻지 않는다",
  );

  const anotherDomain = "passkeys.other.example";
  await holdAConnection(anotherDomain, statesOfAConnection.ended);
  const authenticatorOfAnotherDomain = await authenticatorWith({
    hasPrf: true,
  });
  await visitTheOptions("locked");
  await openByTheMasterPassword();
  await pressAdd();
  await untilTheTextIs(options, "#passkeys-msg", added);
  assert.equal(slotsOfTheFile().at(-1)?.rpId, anotherDomain);
  assert.deepEqual(slotsOfTheFile().slice(0, -1), slots);
  assert.deepEqual(
    (await rowsOf(options)).map(({ texts }) => texts.includes(notUsable)),
    [true, true, true, false],
  );
  await lockOnThePage();
  await authenticatorOfAnotherDomain.remove();
  log(
    "다른 도메인의 서버와 끝난 연결: 새 패스키의 RP ID 가 그 서버의 도메인이고, 앞의 것들은 지금 쓸 수 없다고 말한다",
  );

  buildTheExtension({});
  await holdAConnection(RP_ID, statesOfAConnection.waits);
  writeTheFile(vaultAtFirst);
  const steady = await authenticatorWith({ hasPrf: true });
  await visitTheOptions("locked");
  await openByTheMasterPassword();
  assert.equal(await shows(options, "#btn-remove-password"), false);
  await pressAdd();
  await untilTheTextIs(options, "#passkeys-msg", added);
  assert.equal(await shows(options, "#btn-remove-password"), true);
  assert.deepEqual(vaultOfTheFile().password, vaultAtFirst.password);
  const [one] = slotsOfTheFile();
  writeTheSlots([]);
  await pressAdd();
  await untilTheTextIs(options, "#passkeys-msg", added);
  const [other] = slotsOfTheFile();
  assert.ok(one && other);
  const foreign = await new CredentialOfTheTests().slotIn(
    vaultAtFirst,
    dek,
    "another.example.test",
  );

  writeTheSlots([one]);
  await lockOnThePage();
  await options.waitForSelector("#btn-open-passkey:not([hidden])");
  assert.equal(await shows(options, "#btn-remove-password"), false);
  await openByTheMasterPassword();

  const lockInThePopup = async () => {
    await visitThePopup("list");
    await popup.click("#btn-lock");
    await statusIs(options, "locked");
    await options.bringToFront();
  };
  const openByThePasskey = async () => {
    await options.bringToFront();
    await options.locator("#btn-open-passkey").click();
    await statusIs(options, "unlocked");
  };
  const asksOfThePage = async () => (await recordOf(options)).asks;
  const holdTheAnswers = (isToHoldTheAnswer: boolean) =>
    options.evaluate((isHeld: boolean) => {
      window.recordOfThePage.isToHoldTheAnswer = isHeld;
      delete window.recordOfThePage.letTheAnswerGo;
    }, isToHoldTheAnswer);
  const lockWhileTheAnswerIsHeld = async () => {
    await until(
      options,
      () => window.recordOfThePage.letTheAnswerGo !== undefined,
    );
    await lockInThePopup();
    await options.evaluate(() => window.recordOfThePage.letTheAnswerGo?.());
    await sleep(milliseconds.of(300));
    await holdTheAnswers(false);
  };
  const isLockedWithoutAWord = async () => {
    await statusIs(options, "locked");
    assert.equal((await askedOn(options)).isOpen, false);
    assert.equal(
      await options.$eval("#card-unlock h2", (heading) =>
        heading.checkVisibility() ? heading.textContent : "",
      ),
      "잠금 해제",
    );
    assert.equal(await shows(options, "#btn-open-passkey"), true);
    assert.deepEqual(
      await options.$$eval(".msg", (messagesOfThePage) =>
        messagesOfThePage
          .map((each) => each.textContent)
          .filter((text) => text !== ""),
      ),
      [],
    );
  };
  const confirmThePendingKey = async () => {
    await options.click("#pending-ack");
    await options.click("#btn-pending-confirm");
  };
  const keyThatIsShown = async () => {
    await options.waitForSelector("#card-pending:not([hidden])");
    return options.$eval("#pending-key", (e) => e.textContent ?? "");
  };
  const removeQuestion = {
    isOpen: true,
    text: "이 패스키를 지울까요? 지우면 이 패스키로 금고를 열 수 없고, 되돌릴 수 없어요",
    buttons: ["지우기", "취소"],
    holdsTheFocus: true,
  };
  const passwordQuestion = {
    isOpen: true,
    text: "마스터 비밀번호를 없앨까요? 금고는 패스키나 복구 키로만 열리고, 터미널에서는 복구 키를 물어요",
    buttons: ["마스터 비밀번호 없애기", "취소"],
    holdsTheFocus: true,
  };
  writeTheSlots([foreign, one, other]);
  await visitTheOptions("unlocked");
  await options.waitForSelector(buttonOfTheRow(3));
  assert.equal(
    await options.evaluate(() => {
      const [row, button] = ["#passkeys-list", "#btn-remove-password"].map(
        (at) => document.querySelector(at)?.getBoundingClientRect(),
      );
      return row && button && button.top >= row.bottom;
    }),
    true,
  );
  const beforeTheQuestions = textOfTheFile();
  for (const [selector, asked] of [
    [buttonOfTheRow(1), removeQuestion],
    ["#btn-remove-password", passwordQuestion],
  ] as const) {
    for (const answer of ["취소", "Escape"]) {
      await pressAndBeAsked(options, selector);
      assert.deepEqual(await askedOn(options), asked);
      if (answer === "취소") await options.click("#question-cancel");
      else await options.keyboard.press("Escape");
      await untilTheQuestionIsOpen(options, false);
      await until(
        options,
        (at: string) =>
          document.activeElement === document.querySelector(at) &&
          !document.querySelector<HTMLButtonElement>(at)?.disabled,
        selector,
      );
      assert.equal(textOfTheFile(), beforeTheQuestions);
    }
    await pressAndBeAsked(options, selector);
    await fitsANarrowWindow(
      options,
      "#question",
      `question-${selector === "#btn-remove-password" ? "password" : "passkey"}`,
    );
    await options.click("#question-cancel");
  }
  assert.deepEqual(await asksOfThePage(), []);
  log(
    "지우기와 마스터 비밀번호 없애기의 물음: 말과 두 버튼과 포커스가 있고, 취소와 Escape 는 아무것도 바꾸지 않으며 누른 버튼으로 돌아간다",
  );

  for (const selector of [buttonOfTheRow(1), "#btn-remove-password"]) {
    await visitTheOptions("unlocked");
    await options.waitForSelector(buttonOfTheRow(3));
    await pressAndBeAsked(options, selector);
    await lockInThePopup();
    await isLockedWithoutAWord();
    assert.deepEqual(await asksOfThePage(), []);
    assert.equal(textOfTheFile(), beforeTheQuestions);
    await openByTheMasterPassword();
  }
  log(
    "물음이 떠 있는 동안 잠긴 금고: 물음이 닫히고, 파일은 그대로이며, 말없이 잠긴 화면만 보인다",
  );

  await visitTheOptions("unlocked");
  await options.waitForSelector(buttonOfTheRow(3));
  await pressAndBeAsked(options, buttonOfTheRow(2));
  await addInTheTerminal("물음이 떠 있는 동안의 항목");
  const beforeTheRemoval = fileWithout("passkeys", "updatedAt");
  await confirmTheQuestion(options);
  await untilTheTextIs(options, "#passkeys-msg", "패스키를 지웠어요");
  assert.deepEqual(slotsOfTheFile(), [foreign, other]);
  assert.deepEqual(fileWithout("passkeys", "updatedAt"), beforeTheRemoval);
  assert.ok((await titlesOfTheFile()).includes("물음이 떠 있는 동안의 항목"));
  assert.equal((await rowsOf(options)).length, 2);
  assert.equal(
    await options.evaluate(() => document.activeElement?.id),
    "btn-add-passkey",
  );
  log(
    "패스키 지우기: 그 사이 vault login add 가 쓴 항목은 남고 그 슬롯만 빠지며, 목록과 문장이 따라 바뀐다",
  );

  await lockOnThePage();
  await openByThePasskey();
  assert.equal(
    (await recordOf(options)).given.at(-1)?.credential,
    other.credential,
  );
  const passwordStays =
    "패스키를 확인하지 못해서 마스터 비밀번호를 그대로 두었어요";
  writeTheSlots([foreign, spoiled(other)]);
  const withASpoiledSlot = textOfTheFile();
  await pressAndBeAsked(options, "#btn-remove-password");
  await confirmTheQuestion(options);
  await untilTheTextIs(options, "#passkeys-msg", passwordStays);
  assert.equal(textOfTheFile(), withASpoiledSlot);
  assert.equal((await asksOfThePage()).length, 2);
  log(
    "바뀐 슬롯의 패스키: 금고를 연 패스키라도 다시 묻고, 마스터 비밀번호를 그대로 둔다",
  );

  writeTheSlots([foreign, one, other]);
  await visitTheOptions("unlocked");
  await options.waitForSelector("#btn-remove-password:not([hidden])");
  const beforeTheHeldAnswer = textOfTheFile();
  await holdTheAnswers(true);
  await pressAndBeAsked(options, "#btn-remove-password");
  await confirmTheQuestion(options);
  await lockWhileTheAnswerIsHeld();
  await isLockedWithoutAWord();
  assert.equal(textOfTheFile(), beforeTheHeldAnswer);
  log(
    "패스키를 기다리는 동안 잠긴 금고: 받은 패스키로도 쓰지 않고, 말없이 잠긴 화면만 보인다",
  );

  await openByTheMasterPassword();
  const asksBefore = (await asksOfThePage()).length;
  const beforeItWentOut = fileWithout("password", "updatedAt");
  await pressAndBeAsked(options, "#btn-remove-password");
  await confirmTheQuestion(options);
  await untilTheTextIs(
    options,
    "#passkeys-msg",
    "마스터 비밀번호를 없앴어요. 전에 받은 백업 파일은 그때의 마스터 비밀번호로 열려요",
  );
  assert.deepEqual(fileWithout("updatedAt"), beforeItWentOut);
  const askForTheTwo = {
    address: pageOfTheOptions,
    rpId: RP_ID,
    userVerification: "required",
    allowed: [one.credential, other.credential],
    salts: Object.fromEntries(
      [one, other].map((slot) => [
        base64UrlOf(bytesOf(slot.credential)),
        { first: slot.salt, second: slot.accountSalt },
      ]),
    ),
  };
  assert.deepEqual((await asksOfThePage()).slice(asksBefore), [askForTheTwo]);
  assert.equal(await shows(options, "#btn-remove-password"), false);
  assert.equal(await shows(options, "#card-change-pw"), false);
  assert.equal(await shows(options, "#rotate-pw"), false);
  assert.equal(await shows(options, "#btn-rotate"), true);
  assert.deepEqual(
    await options.$$eval(
      'input[autocomplete="current-password"]',
      (fields) => fields.filter((field) => field.checkVisibility()).length,
    ),
    0,
  );
  for (const card of ["passkeys", "recover", "rotate"])
    await fitsANarrowWindow(
      options,
      `#card-${card}`,
      `open-without-a-password-${card}`,
    );
  log(
    "마스터 비밀번호 없애기: 쓸 수 있는 둘을 한 번 묻고, 그 필드만 빠지며, 지금의 마스터 비밀번호를 묻는 칸이 사라진다",
  );

  const recoveryKeyStays = "패스키를 확인하지 못해서 복구 키를 그대로 두었어요";
  writeTheSlots([spoiled(other)]);
  const beforeAnyNewKey = textOfTheFile();
  await options.click("#btn-rotate");
  await untilTheTextIs(options, "#rotate-msg", recoveryKeyStays);
  assert.equal(await shows(options, "#card-pending"), false);
  assert.equal(textOfTheFile(), beforeAnyNewKey);
  writeTheSlots([foreign, one, other]);
  const beforeTheNewKey = textOfTheFile();
  await visitTheOptions("unlocked");
  await holdTheAnswers(true);
  await options.click("#btn-rotate");
  await lockWhileTheAnswerIsHeld();
  await isLockedWithoutAWord();
  assert.equal(await shows(options, "#card-pending"), false);
  assert.equal(textOfTheFile(), beforeTheNewKey);
  log(
    "새 복구 키 발급: 열지 못한 패스키에는 복구 키를 그대로 두고, 기다리는 동안 잠기면 말없이 끝난다",
  );

  await openByThePasskey();
  const asksBeforeTheKey = (await asksOfThePage()).length;
  await options.click("#btn-rotate");
  const drawnKey = await keyThatIsShown();
  assert.deepEqual((await asksOfThePage()).slice(asksBeforeTheKey), [
    askForTheTwo,
  ]);
  await lockInThePopup();
  await confirmThePendingKey();
  await untilTheTextIs(
    options,
    "#pending-msg",
    "금고가 잠겨서 복구 키를 그대로 두었어요. 금고를 연 뒤에 다시 시도해 주세요",
  );
  assert.equal(textOfTheFile(), beforeTheNewKey);
  await options.click("#btn-pending-cancel");
  await openByThePasskey();
  await options.click("#btn-rotate");
  const newKey = await keyThatIsShown();
  assert.notEqual(newKey, drawnKey);
  await confirmThePendingKey();
  await options.waitForSelector("#card-pending", { hidden: true });
  const withANewKey = vaultOfTheFile();
  assert.deepEqual(await unlockWithRecoveryKey(withANewKey, newKey), dek);
  await assert.rejects(unlockWithRecoveryKey(withANewKey, keyAtFirst));
  assert.equal("password" in withANewKey, false);
  assert.deepEqual(withANewKey.passkeys, [foreign, one, other]);
  log(
    "패스키로 받은 새 복구 키: 완료를 눌러야 쓰이고, 잠긴 동안에는 쓰이지 않으며, 옛 복구 키는 더 열지 못한다",
  );

  writeTheSlots([one, other]);
  const otherPage = await recordedPage();
  await otherPage.goto(pageOfTheOptions);
  await otherPage.waitForSelector(buttonOfTheRow(2));
  await visitTheOptions("unlocked");
  await options.waitForSelector(buttonOfTheRow(2));
  await pressAndBeAsked(otherPage, buttonOfTheRow(1));
  await pressAndBeAsked(options, buttonOfTheRow(2));
  await otherPage.bringToFront();
  await confirmTheQuestion(otherPage);
  await untilTheTextIs(otherPage, "#passkeys-msg", "패스키를 지웠어요");
  await options.bringToFront();
  await confirmTheQuestion(options);
  const lastOneStays =
    "마스터 비밀번호가 없어서 이 패스키는 지울 수 없어요. 마스터 비밀번호를 먼저 만들어 주세요";
  await untilTheTextIs(options, "#passkeys-msg", lastOneStays);
  assert.deepEqual(slotsOfTheFile(), [other]);
  await otherPage.close();
  log(
    "두 설정 페이지가 저마다 다른 패스키를 지울 때: 나중에 누른 쪽의 마지막 패스키는 남는다",
  );

  await visitTheOptions("unlocked");
  await options.waitForSelector(buttonOfTheRow(1));
  const beforeTheLastOne = textOfTheFile();
  await options.click(buttonOfTheRow(1));
  await untilTheTextIs(options, "#passkeys-msg", lastOneStays);
  assert.equal((await askedOn(options)).isOpen, false);
  assert.equal(textOfTheFile(), beforeTheLastOne);
  writeTheSlots([foreign, other]);
  await visitTheOptions("unlocked");
  await options.waitForSelector(buttonOfTheRow(2));
  await pressAndBeAsked(options, buttonOfTheRow(1));
  await confirmTheQuestion(options);
  await untilTheTextIs(options, "#passkeys-msg", "패스키를 지웠어요");
  assert.deepEqual(slotsOfTheFile(), [other]);
  log(
    "마스터 비밀번호가 없는 금고: 마지막 패스키는 묻지 않고 남기고, 그 옆의 다른 도메인의 패스키는 지운다",
  );

  await visitThePopup("list");
  await fillAnEntry("비밀번호 없는 금고의 팝업 항목");
  await saveTheEntry();
  assert.equal("password" in vaultOfTheFile(), false);
  const adding = openCliTerminal(
    "login",
    "add",
    "비밀번호 없는 금고의 터미널 항목",
  );
  await adding.expect("복구 키 (입력은 화면에 보이지 않음): ");
  adding.type(newKey);
  await adding.expect("이메일: ");
  adding.type("name@example.com");
  await adding.expect("\n비밀번호: ");
  adding.type(PASSWORD_OF_AN_ENTRY);
  await adding.expect("비밀번호 확인: ");
  adding.type(PASSWORD_OF_AN_ENTRY);
  await adding.expect("저장했습니다");
  assert.equal(await adding.exit(), 0);
  assert.equal("password" in vaultOfTheFile(), false);
  assert.deepEqual(slotsOfTheFile(), [other]);
  await lockInThePopup();
  await openByThePasskey();
  log(
    "팝업과 vault login add 가 쓴 마스터 비밀번호 없는 금고: 여전히 그 필드가 없고 패스키가 연다",
  );

  await lockOnThePage();
  const makeAPassword = "복구 키로 마스터 비밀번호 만들기";
  for (const state of [
    statesOfAConnection.connected,
    statesOfAConnection.waits,
  ]) {
    await holdAConnection(RP_ID, state);
    await visitThePopup("locked");
    await visitTheOptions("locked");
    assert.deepEqual(await offersAPasskey(), { popup: true, page: true });
    for (const [page, parts] of [
      [popup, ["#unlock-password", "#btn-unlock"]],
      [options, ["#unlock-pw", "#btn-unlock"]],
    ] as const)
      for (const part of parts) assert.equal(await shows(page, part), false);
    const [openButton, recoverButton] = await Promise.all(
      ["#btn-passkey", "#btn-recover"].map(async (selector) =>
        (await popup.$(selector))?.boundingBox(),
      ),
    );
    assert.ok(openButton && recoverButton);
    assert.ok(recoverButton.y >= openButton.y + openButton.height);
    await untilTheTextIs(popup, "#btn-recover", makeAPassword);
  }
  await popup.bringToFront();
  assert.equal(
    await popup.evaluate(() => document.activeElement?.id),
    "btn-passkey",
  );
  if (SHOTS)
    await popup.screenshot({
      path: path.join(SHOTS, "popup-without-a-password.png"),
    });
  await popup.click("#btn-recover");
  await until(popup, () => window.recordOfThePage.closes.length === 1);
  assert.deepEqual((await recordOf(popup)).tabs, [
    `${pageOfTheOptions}#recover`,
  ]);
  log(
    "잠긴 마스터 비밀번호 없는 금고: 팝업과 설정 페이지가 마스터 비밀번호를 묻지 않고, 팝업은 복구 키로 만드는 길을 연다",
  );

  const partsOfTheRecovery = () =>
    options.$eval("#card-recover", (card) => ({
      isShown: card.checkVisibility(),
      heading: card.querySelector("h2")?.textContent,
      fields: [...card.querySelectorAll("label span")].map(
        (label) => label.textContent,
      ),
      button: card.querySelector("button")?.textContent,
    }));
  const theRecovery = {
    isShown: true,
    heading: makeAPassword,
    fields: [
      "복구 키",
      "새 마스터 비밀번호 (10자 이상)",
      "새 마스터 비밀번호 확인",
    ],
    button: "마스터 비밀번호 만들기",
  };
  const typeTheRecovery = async (key: string, password: string) => {
    await type(options, "#recover-key", key);
    await type(options, "#recover-pw", password);
    await type(options, "#recover-pw2", password);
    await options.click("#btn-recover");
  };
  await visitTheOptions("locked", "#recover");
  assert.deepEqual(await partsOfTheRecovery(), theRecovery);
  for (const card of ["unlock", "recover"])
    await fitsANarrowWindow(
      options,
      `#card-${card}`,
      `locked-without-a-password-${card}`,
    );
  const withoutAPassword = textOfTheFile();
  writeTheSlots([foreign]);
  await visitThePopup("locked");
  await visitTheOptions("locked");
  assert.deepEqual(await offersAPasskey(), { popup: true, page: true });
  await typeTheRecovery(newKey, NEXT_PASSWORD);
  await keyThatIsShown();
  await confirmThePendingKey();
  await statusIs(options, "unlocked");
  assert.deepEqual(
    await unlockWithPassword(vaultOfTheFile(), NEXT_PASSWORD),
    dek,
  );
  log(
    "다른 도메인의 패스키뿐인 마스터 비밀번호 없는 금고: 패스키로 여는 길을 내놓고, 복구 키로 만든 새 마스터 비밀번호가 연다",
  );

  fs.writeFileSync(VAULT_FILE, withoutAPassword);
  await visitTheOptions("unlocked");
  assert.deepEqual(await partsOfTheRecovery(), theRecovery);
  await typeTheRecovery(keyAtFirst, NEXT_PASSWORD);
  await untilTheTextIs(
    options,
    "#recover-msg",
    "복구 키가 맞지 않아요. 다시 입력해 주세요",
  );
  assert.equal(textOfTheFile(), withoutAPassword);
  await typeTheRecovery(newKey, NEXT_PASSWORD);
  const keyAfterTheRecovery = await keyThatIsShown();
  assert.equal(textOfTheFile(), withoutAPassword);
  await confirmThePendingKey();
  await options.waitForSelector("#card-change-pw:not([hidden])");
  const recovered = vaultOfTheFile();
  assert.deepEqual(await unlockWithPassword(recovered, NEXT_PASSWORD), dek);
  assert.deepEqual(
    await unlockWithRecoveryKey(recovered, keyAfterTheRecovery),
    dek,
  );
  await assert.rejects(unlockWithRecoveryKey(recovered, newKey));
  assert.deepEqual(recovered.passkeys, [other]);
  await lockOnThePage();
  await openByThePasskey();
  log(
    "열린 금고에서 복구 키로 만든 마스터 비밀번호: 틀린 복구 키는 아무것도 바꾸지 않고, 맞는 것은 새 비밀번호와 새 복구 키를 쓰며 패스키는 그대로 연다",
  );

  const backupWithoutAPassword = path.join(tmp, "without-a-password.json");
  fs.writeFileSync(backupWithoutAPassword, withoutAPassword);
  const fileOfTheRestore = await options.$("input#restore-file");
  assert.ok(fileOfTheRestore);
  await fileOfTheRestore.uploadFile(backupWithoutAPassword);
  await options.waitForSelector("#restore-secret-of-recovery:not([hidden])");
  assert.equal(await shows(options, "#restore-secret-of-either"), false);
  await options.click("#restore-overwrite");
  const beforeTheRestore = textOfTheFile();
  await type(options, "#restore-secret", PASSWORD);
  await options.click("#btn-restore");
  await untilTheTextIs(options, "#restore-msg", "이 백업의 복구 키가 아니에요");
  assert.equal(textOfTheFile(), beforeTheRestore);
  await type(options, "#restore-secret", newKey);
  await options.click("#btn-restore");
  await untilTheTextIs(
    options,
    "#page-msg",
    "백업을 복원했어요. 패스키나 복구 키로 금고를 열어 주세요",
  );
  await statusIs(options, "locked");
  assert.deepEqual(
    vaultOfTheFile(),
    validateVault(JSON.parse(withoutAPassword)),
  );
  await openByThePasskey();
  log(
    "마스터 비밀번호 없는 백업: 전의 마스터 비밀번호는 받지 않고 복구 키로 복원하며, 백업의 패스키가 연다",
  );

  await options.evaluate(
    (name: string) => chrome.storage.local.remove(name),
    nameOfTheConnectionOf(vaultAtFirst.id),
  );
  writeTheFile({ ...vaultAtFirst, passkeys: [other] });
  await lockOnThePage();
  await visitThePopup("locked");
  await popup.waitForSelector("#btn-passkey:not([hidden])");
  await popup.click("#btn-passkey");
  await until(popup, () => window.recordOfThePage.closes.length === 1);
  assert.deepEqual((await recordOf(popup)).tabs, [
    `${pageOfTheOptions}#passkey`,
  ]);
  await visitTheOptions("unlocked", "#passkey");
  await options.waitForSelector("#btn-remove-password:not([hidden])");
  assert.equal(await shows(options, "#btn-add-passkey"), false);
  await pressAndBeAsked(options, "#btn-remove-password");
  await confirmTheQuestion(options);
  await options.waitForSelector("#btn-remove-password", { hidden: true });
  assert.equal("password" in vaultOfTheFile(), false);
  await options.click("#btn-rotate");
  await keyThatIsShown();
  assert.deepEqual(
    (await asksOfThePage()).map(({ rpId }) => rpId),
    [other.rpId, other.rpId, other.rpId],
  );
  await options.click("#btn-pending-cancel");
  log(
    "연결이 없는 기기: 슬롯의 RP ID 로 세 번 물어 금고를 열고, 마스터 비밀번호를 없애고, 새 복구 키를 보인다",
  );

  await steady.forget(other.credential);
  writeTheFile({ ...vaultAtFirst, passkeys: [other] });
  await visitTheOptions("unlocked");
  await options.waitForSelector("#btn-remove-password:not([hidden])");
  const beforeALostPasskey = textOfTheFile();
  await pressAndBeAsked(options, "#btn-remove-password");
  await confirmTheQuestion(options);
  await untilTheTextIs(options, "#passkeys-msg", passwordStays);
  assert.equal(textOfTheFile(), beforeALostPasskey);
  await lockOnThePage();
  await openByTheMasterPassword();
  await lockOnThePage();
  await steady.remove();
  log(
    "기기에서 사라진 패스키: 마스터 비밀번호를 그대로 두고, 그 비밀번호가 여전히 연다",
  );

  const isThereAFile = () => fs.existsSync(VAULT_FILE);
  const pressMake = async () => {
    await options.bringToFront();
    await options.click("#btn-make-passkey");
  };
  const addressOfTheLink = async () => {
    const link = await options.waitForSelector("#way-to-the-account a");
    return link?.evaluate((shown) => shown.href);
  };
  const textsOf = (selector: string) =>
    options.$$eval(selector, (parts) =>
      parts
        .filter((part) => part.checkVisibility())
        .map((part) => part.textContent),
    );
  const nameTheServer = async () => {
    const before = requestsOutside.length;
    await options.bringToFront();
    await options.click("#btn-setup-passkey");
    assert.equal(await options.$("#btn-setup-passkey"), null);
    assert.deepEqual(await textsOf("#setup-with-a-passkey p:not(:empty)"), [
      "회사 서버 주소를 먼저 넣어 주세요. 회사 서버가 없으면 위에서 마스터 비밀번호로 금고를 만들어 주세요",
      "회사 금고 사이트의 주소를 넣어 주세요",
    ]);
    await fitsANarrowWindow(options, "#card-setup", "setup-server");
    assert.equal(requestsOutside.length, before);
    await options.type("#field-server", settingsOfTheCompany.address);
    await options.click("#setup-with-a-passkey button[type=submit]");
    await options.waitForSelector("#btn-make-passkey");
    timesTheServerWasNamed += 1;
    assert.deepEqual(await textsOf("#setup-with-a-passkey .server p"), [
      settingsOfTheCompany.name,
      settingsOfTheCompany.address,
    ]);
    assert.deepEqual(await textsOf("#setup-with-a-passkey button"), [
      "패스키 만들기",
      "서버 주소 바꾸기",
    ]);
    assert.deepEqual((await recordOf(options)).creations, []);
    await fitsANarrowWindow(options, "#card-setup", "setup-found");
  };
  fs.rmSync(VAULT_FILE);
  for (const [hasPrf, sentence] of [
    [false, `이 기기의 패스키로는 금고를 열 수 없어요\n${mayBeDeleted}`],
    [true, "패스키를 확인하지 못했어요. 다시 시도해 주세요"],
  ] as const) {
    const failing = await authenticatorWith({ hasPrf });
    if (hasPrf) await failing.refuseThePerson();
    await visitTheOptions("none");
    await nameTheServer();
    await pressMake();
    await untilTheTextIs(options, "#setup-passkey-msg", sentence);
    assert.equal(await shows(options, "#card-pending"), false);
    assert.equal(isThereAFile(), false);
    await failing.remove();
  }
  await visitTheOptions("none");
  assert.equal(
    await options.evaluate(() => {
      const [setup, make] = ["#form-setup", "#btn-setup-passkey"].map((at) =>
        document.querySelector(at)?.getBoundingClientRect(),
      );
      return setup && make && make.top >= setup.bottom;
    }),
    true,
  );
  await fitsANarrowWindow(options, "#card-setup", "setup");
  log(
    "패스키로 금고 만들기: 양식 아래에 있고, 회사 서버를 찾은 뒤에만 패스키를 만들며, 열 수 없는 패스키와 확인되지 않은 사람에게는 추가할 때와 같은 문장을 말하며 파일을 쓰지 않는다",
  );

  const maker = await authenticatorWith({ hasPrf: true });
  await visitTheOptions("none");
  await nameTheServer();
  await pressMake();
  await keyThatIsShown();
  await untilTheTextIs(
    options,
    "#pending-intro",
    "패스키를 쓸 수 없을 때 금고를 여는 유일한 방법이에요. 완료를 눌러야 금고가 만들어져요",
  );
  assert.equal(isThereAFile(), false);
  await options.click("#btn-pending-cancel");
  await untilTheTextIs(
    options,
    "#page-msg",
    `취소했어요. 바뀐 것은 없어요\n${mayBeDeleted}`,
  );
  assert.equal(isThereAFile(), false);
  log("복구 키에서 취소: 파일을 쓰지 않고, 만든 패스키를 지워도 된다고 말한다");

  await pressMake();
  await keyThatIsShown();
  await initInTheTerminal();
  const madeByTheTerminal = textOfTheFile();
  await confirmThePendingKey();
  await untilTheTextIs(
    options,
    "#page-msg",
    `이미 금고가 있어서 새로 만들지 않았어요\n${mayBeDeleted}`,
  );
  await statusIs(options, "locked");
  assert.equal(await shows(options, "#card-pending"), false);
  assert.equal(await shows(options, "#card-unlock"), true);
  assert.equal(textOfTheFile(), madeByTheTerminal);
  assert.equal("dek" in (await storages()).session, false);
  log(
    "그 사이 vault file init 이 만든 금고: 그 파일을 두고 잠긴 화면을 보이며 그렇다고 말한다",
  );

  fs.rmSync(VAULT_FILE);
  await visitTheOptions("none");
  await nameTheServer();
  await pressMake();
  const keyOfTheNewVault = await keyThatIsShown();
  assert.equal(isThereAFile(), false);
  await confirmThePendingKey();
  const sentenceOfAMadeVault =
    "금고를 만들었어요. 금고를 연 채 사이트에 로그인하면 저장할지 물어요. 그 사이트에서 도구 모음의 Chrome Vault 아이콘을 눌러 직접 추가할 수도 있어요";
  await untilTheTextIs(options, "#page-msg", sentenceOfAMadeVault);
  await sleep(milliseconds.of(2000));
  assert.equal(
    await options.$eval("#page-msg", (message) => message.textContent),
    sentenceOfAMadeVault,
  );
  await statusIs(options, "unlocked");
  const madeByAPasskey = vaultOfTheFile();
  assert.equal("password" in madeByAPasskey, false);
  assert.deepEqual(
    madeByAPasskey.passkeys?.map(({ rpId }) => rpId),
    [RP_ID],
  );
  assert.equal(
    await addressOfTheLink(),
    `${pageOfTheAccount}#${settingsOfTheCompany.address}`,
  );
  assert.deepEqual(
    await readEntries(
      madeByAPasskey,
      await unlockWithRecoveryKey(madeByAPasskey, keyOfTheNewVault),
    ),
    [],
  );
  await lockOnThePage();
  await openByThePasskey();
  const listing = openCliTerminal("login", "list");
  await listing.expect("복구 키 (입력은 화면에 보이지 않음): ");
  listing.type(keyOfTheNewVault);
  await listing.expect("저장된 로그인이 없습니다");
  assert.equal(await listing.exit(), 0);
  await visitTheOptions("unlocked");
  assert.equal(await addressOfTheLink(), pageOfTheAccount);
  await maker.remove();
  log(
    "패스키만으로 만든 금고: 완료 뒤에 파일이 생기고, 패스키 하나와 복구 키만 있으며, 둘 다 열고, 회사 계정 링크는 다시 불러오기 전까지 서버 주소를 든다",
  );

  writeTheFile({
    ...vaultAtFirst,
    passkeys: [
      await new CredentialOfTheTests().slotIn(vaultAtFirst, dek, RP_ID),
    ],
  });
  await theBrowserRestoresTheTab(pageOfTheOptions);
  log(
    "#passkey 로 연 뒤 브라우저가 끝났다가 되살린 탭: 주소에 #passkey 가 없고, 누르기 전에는 묻지 않는다",
  );

  assert.deepEqual(
    requestsOutside,
    Array.from({ length: timesTheServerWasNamed }, () => settingsAsked),
    "확장 밖으로 간 요청",
  );

  assert.deepEqual(pageErrors, [], `페이지 오류:\n${pageErrors.join("\n")}`);
  console.log(`\n통과: ${step}개 단계`);
} finally {
  await browser.close();
  serverOfTheCompany.closeAllConnections();
  serverOfTheCompany.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
