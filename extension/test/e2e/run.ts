import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { nameOfTheAgreementsOf } from "chrome-vault/src/store";
import {
  readEntries as entriesIn,
  unlockWithPassword,
  validateVault,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import {
  folderOfTheBuild,
  serverOfABuild,
} from "chrome-vault/test/copied-extension";
import { cliTerminalOf } from "chrome-vault/test/e2e/cli-terminal";
import { giveTheHostsAHome } from "chrome-vault/test/e2e/home-of-a-host";
import {
  buildTheProgramIn,
  programIn,
} from "chrome-vault/test/e2e/program-of-the-vault";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";
import type { Milliseconds } from "code-checks/values/time";
import puppeteer, { TargetType } from "puppeteer-core";
import type { EvaluateFunc, Page } from "puppeteer-core";

const EXT_SRC = path.resolve(fileURLToPath(import.meta.url), "../../..");
const SHOTS = process.env.SHOTS_DIR;
const PW_LEGACY = "legacy browser vault";
const PW1 = "first master pw 1";
const PW2 = "second master pw 2";
const PW3 = "third master pw 3";
const CLI_CRED = { username: "alice@example.com", password: "S3cret!pw#42" };
const EXT_CRED = { username: "bob@example.com", password: "Ext!pw#77" };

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

const LOGIN_HTML = `<!doctype html><meta charset="utf-8"><title>Login</title>
<form><input name="user" type="email" autocomplete="username"><input name="pw" type="password"></form>
<script>window.inputEvents=[];for(const i of document.querySelectorAll('input'))i.addEventListener('input',()=>inputEvents.push(i.name));</script>`;

let step = 0;
const log = (msg: string) =>
  console.log(`  ${String(++step).padStart(2)}. ${msg}`);
const sleep = (length: Milliseconds) =>
  new Promise<void>((r) => setTimeout(r, plain(length)));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vault-e2e-"));
const VAULT_BIN = programIn(tmp);
const VAULT_FILE = path.join(tmp, "data", "vault.json");
const PROFILE = path.join(tmp, "profile");
const HOST_DIR = path.join(PROFILE, "NativeMessagingHosts");
const DOWNLOADS = path.join(tmp, "downloads");
const ENV = { ...process.env, VAULT_FILE };

buildTheProgramIn(tmp);
const BUILT_EXT_DIR = folderOfTheBuild(serverOfABuild);

const openCliTerminal = cliTerminalOf(VAULT_BIN, ENV);

async function unlockCli(masterPassword: string, ...args: string[]) {
  const terminal = openCliTerminal(...args);
  await terminal.expect("마스터 비밀번호: ");
  terminal.type(masterPassword);
  return terminal;
}

async function cliList(masterPassword: string) {
  const t = await unlockCli(masterPassword, "login", "list");
  await t.expect("개");
  assert.equal(await t.exit(), 0);
  return t.screen;
}

async function addThroughCli(
  t: ReturnType<typeof openCliTerminal>,
  cred: typeof CLI_CRED,
) {
  await t.expect("이메일: ");
  t.type(cred.username);
  await t.expect("\n비밀번호: ");
  t.type(cred.password);
  await t.expect("비밀번호 확인: ");
  t.type(cred.password);
  await t.expect("저장했습니다");
  assert.equal(await t.exit(), 0);
}

const SPLIT_LOGIN_ID_HTML = `<!doctype html><meta charset="utf-8"><title>로그인</title><div style="padding:40px"><h1>로그인</h1>
<input type="email" id="identifierId" name="identifier" autocomplete="username webauthn" style="width:320px;height:40px"></div>`;
const SPLIT_LOGIN_PASSWORD_HTML = `<!doctype html><meta charset="utf-8"><title>본인 인증</title><div style="padding:40px"><h1>help help</h1>
<div id="account">alice@example.com</div>
<input type="password" name="Passwd" autocomplete="current-password" style="width:320px;height:40px"></div>`;
const PAGES = new Map([
  ["/id", SPLIT_LOGIN_ID_HTML],
  ["/pw", SPLIT_LOGIN_PASSWORD_HTML],
]);

function portOf(address: ReturnType<http.Server["address"]>) {
  if (typeof address === "object" && address !== null) return address.port;
  throw new Error(`서버 주소에 포트가 없다: ${address}`);
}

const server = http
  .createServer((req, res) =>
    res
      .writeHead(200, { "content-type": "text/html; charset=utf-8" })
      .end(
        PAGES.get(new URL(req.url ?? "/", "http://x").pathname) ?? LOGIN_HTML,
      ),
  )
  .listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const PORT = portOf(server.address());
const SITE = `http://localhost:${PORT}` as const;

const browser = await puppeteer.launch({
  executablePath: findChrome(),
  headless: !process.env.HEADFUL,
  pipe: true,
  userDataDir: PROFILE,
  enableExtensions: [BUILT_EXT_DIR],
  args: ["--no-first-run", "--no-default-browser-check"],
  env: ENV,
});

const until = <Params extends unknown[]>(
  page: Page,
  fn: EvaluateFunc<Params>,
  ...args: Params
) => page.waitForFunction(fn, { polling: 100 }, ...args);

const pageErrors = new Array<string>();
const watch = (page: Page) => {
  page.on("pageerror", (e: unknown) =>
    pageErrors.push(
      `${page.url()}: ${e instanceof Error ? e.message : String(e)}`,
    ),
  );
  page.on(
    "console",
    (m) =>
      m.type() === "error" && pageErrors.push(`${page.url()}: ${m.text()}`),
  );
  return page;
};

const readFile = () =>
  fs.existsSync(VAULT_FILE) ? fs.readFileSync(VAULT_FILE, "utf8") : null;
const noPlaintext = (text: string | null, ...secrets: string[]) => {
  assert.ok(text !== null, "내용이 없다");
  for (const s of secrets) assert.ok(!text.includes(s), `평문 "${s}"`);
};

const candidatesOf = (status: unknown) =>
  typeof status === "object" && status !== null && "candidates" in status
    ? status.candidates
    : undefined;
const okOf = (result: unknown) =>
  typeof result === "object" && result !== null && "ok" in result
    ? result.ok
    : undefined;
const modeOf = (pickerOptions: unknown) =>
  typeof pickerOptions === "object" &&
  pickerOptions !== null &&
  "mode" in pickerOptions
    ? pickerOptions.mode
    : undefined;

const visibleScreen = (popup: Page) =>
  popup.evaluate(
    () =>
      [...document.querySelectorAll<HTMLElement>(".screen")].find(
        (s) => !s.hidden,
      )?.id,
  );

async function unlockPopup(popup: Page, password: string) {
  await popup.$eval("#unlock-password", (e) => {
    if (e instanceof HTMLInputElement) e.value = "";
  });
  await popup.type("#unlock-password", password);
  await popup.click("#btn-unlock");
}

const clickHost = async (page: Page, selector: string) => {
  const host = await page.waitForSelector(selector);
  const box = await host?.boundingBox();
  assert.ok(box);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
};
const passwordValue = (page: Page) =>
  page.$eval("input[type=password]", (e) => e.value);

try {
  const swTarget = await browser.waitForTarget(
    (t) =>
      t.type() === TargetType.SERVICE_WORKER &&
      t.url().endsWith("/src/background.js"),
  );
  const EXT_ID = new URL(swTarget.url()).host;
  const extension = (await browser.extensions()).get(EXT_ID);
  assert.ok(extension);
  const sw = await swTarget.worker();
  assert.ok(sw);
  const extUrl = (p: string) => `chrome-extension://${EXT_ID}/${p}` as const;
  const sessionHasKey = () =>
    sw.evaluate(async () =>
      Boolean((await chrome.storage.session.get("dek")).dek),
    );
  console.log(
    `확장 로드됨: ${EXT_ID}  (Chrome ${(await browser.version()).split("/")[1]})`,
  );

  const cdp = await browser.target().createCDPSession();
  await cdp.send("Browser.setDownloadBehavior", {
    behavior: "allow",
    downloadPath: DOWNLOADS,
  });

  const pressToolbarIcon = async (tab: Page) => {
    await tab.bringToFront();
    const popupUrl = extUrl("popup/popup.html");
    const [target] = await Promise.all([
      browser.waitForTarget((t) => t.url() === popupUrl, { timeout: 5000 }),
      tab.triggerExtensionAction(extension),
    ]);
    const popup = watch(await target.asPage());
    await until(popup, () =>
      [...document.querySelectorAll<HTMLElement>(".screen")].some(
        (s) => !s.hidden,
      ),
    );
    return popup;
  };
  const statusIs = (page: Page, state: string) =>
    until(
      page,
      (s: string) =>
        document.querySelector<HTMLElement>("#status")?.dataset.state === s,
      state,
    );

  async function reopenOptions(page: Page, hash = "") {
    await page.goto("about:blank");
    await page.goto(extUrl(`options/options.html${hash}`));
  }

  const site = watch(await browser.newPage());
  await site.goto(`${SITE}/login`);
  let popup = await pressToolbarIcon(site);
  assert.equal(await visibleScreen(popup), "screen-connect");
  log('호스트가 설치되지 않았으면 팝업은 "vault chrome connect" 안내 화면');

  const connectOut = execFileSync(
    VAULT_BIN,
    ["chrome", "connect", "--dir", HOST_DIR],
    { cwd: tmp, env: ENV, encoding: "utf8" },
  );
  assert.match(connectOut, /Chrome 확장과 연결했습니다/);
  giveTheHostsAHome(HOST_DIR, VAULT_BIN, path.join(tmp, "home"));
  await popup.click("#btn-reconnect");
  await until(
    popup,
    () => !document.querySelector<HTMLElement>("#screen-empty")?.hidden,
  );
  await popup.close();
  log('vault chrome connect 후 "다시 확인" → 금고 파일 없음 화면');

  const options = watch(await browser.newPage());
  await options.setViewport({ width: 900, height: 1000 });
  await reopenOptions(options);
  await options.evaluate(async (pw: string) => {
    const vaultPath = "/src/vault.js";
    function assertVaultModule(
      loaded: unknown,
    ): asserts loaded is typeof import("chrome-vault/src/vault") {
      if (
        typeof loaded !== "object" ||
        loaded === null ||
        !("createVault" in loaded) ||
        typeof loaded.createVault !== "function"
      )
        throw new TypeError(`${vaultPath} 에 createVault 가 없다`);
    }
    const { createVault } = await import(vaultPath).then((loaded: unknown) => {
      assertVaultModule(loaded);
      return loaded;
    });
    const { vault } = await createVault(pw, [
      {
        id: "legacy-1",
        title: "legacy-entry",
        url: "",
        username: "old@example.com",
        password: "old",
        notes: "",
      },
    ]);
    await chrome.storage.local.set({ vault });
  }, PW_LEGACY);
  await options.reload();
  await options.waitForSelector(
    "#card-legacy:not([hidden]) #btn-legacy-move:not([hidden])",
  );
  await options.click("#btn-legacy-move");
  await statusIs(options, "locked");
  assert.ok(readFile(), "금고 파일이 생겼다");
  assert.equal(
    await sw.evaluate(
      async () => (await chrome.storage.local.get("vault")).vault,
    ),
    undefined,
  );
  assert.match(await cliList(PW_LEGACY), /legacy-entry/);
  log(
    "브라우저 안의 예전 금고 → 금고 파일로 옮김, CLI 가 같은 비밀번호로 열어 항목 확인",
  );
  fs.rmSync(VAULT_FILE);

  await reopenOptions(options, "#setup");
  await statusIs(options, "none");
  await options.type("#setup-pw", PW1);
  await options.type("#setup-pw2", PW1);
  await options.click("#btn-setup");
  await options.waitForSelector("#card-pending:not([hidden])");
  const recoveryKey =
    (await options.$eval("#pending-key", (e) => e.textContent)) ?? "";
  assert.equal(readFile(), null, "복구 키 확인 전에는 파일을 쓰지 않는다");

  const fakeFolder = await options.evaluateHandle(() => {
    const files = new Map<string, string>();
    const pickerOptions = new Array<unknown>();
    const handle = (name: string) => ({
      name,
      async createWritable() {
        let buffer = "";
        return {
          async write(t: string) {
            buffer += t;
          },
          async close() {
            files.set(name, buffer);
          },
        };
      },
      async getFile() {
        return {
          async text() {
            return files.get(name);
          },
        };
      },
    });
    Object.assign(window, {
      showDirectoryPicker: async (requested: unknown) => {
        pickerOptions.push(requested);
        return {
          name: "picked-folder",
          async getFileHandle(name: string, opts: { create?: boolean } = {}) {
            if (!files.has(name) && !opts.create)
              throw new DOMException("없음", "NotFoundError");
            if (!files.has(name)) files.set(name, "");
            return handle(name);
          },
        };
      },
    });
    return { files, pickerOptions };
  });
  await options.click("#btn-pending-download");
  await until(options, () =>
    document.querySelector("#pending-msg")?.textContent?.includes("저장했어요"),
  );
  const saved = await fakeFolder.evaluate((folder) => ({
    files: Object.fromEntries(folder.files),
    picker: folder.pickerOptions.at(-1),
  }));
  const keyFileName = Object.keys(saved.files).find((n) =>
    /^vault-recovery-key-.*\.txt$/.test(n),
  );
  assert.ok(
    keyFileName && saved.files[keyFileName]?.includes(recoveryKey),
    "복구 키 파일",
  );
  assert.equal(
    saved.files["README.md"],
    fs.readFileSync(path.join(EXT_SRC, "src", "recovery-readme.md"), "utf8"),
  );
  assert.equal(modeOf(saved.picker), "readwrite");
  log(
    "복구 키: 폴더를 골라 저장하면 키 파일과 AI 접근 금지 안내문(README.md)이 함께 쓰임",
  );
  if (SHOTS)
    await options.screenshot({
      path: path.join(SHOTS, "options-recovery-key.png"),
    });
  await options.click("#pending-ack");
  await options.click("#btn-pending-confirm");
  await statusIs(options, "unlocked");
  assert.equal(fs.statSync(VAULT_FILE).mode & 0o777, 0o600);
  assert.match(
    (await options.$eval("#location", (e) => e.textContent)) ?? "",
    new RegExp(VAULT_FILE.replaceAll("/", "\\/")),
  );
  log("설정 페이지에서 금고 생성 → 호스트가 파일(0600)로 저장, 파일 위치 표시");

  await until(
    options,
    () =>
      (document.querySelector("#app-update-summary")?.textContent ?? "") !== "",
  );
  const appUpdate =
    (await options.$eval("#app-update-summary", (e) => e.textContent)) ?? "";
  assert.match(appUpdate, /공개키가 없습니다|개발 빌드/);
  assert.equal(
    await options.$eval(
      "#btn-app-update-apply",
      (e) => e instanceof HTMLElement && e.hidden,
    ),
    true,
  );
  log(
    `앱 업데이트 카드: 설정 → 서비스 워커 → 호스트 update-status 왕복 ("${appUpdate.slice(0, 24)}…"), 설치 버튼 없음`,
  );

  await addThroughCli(
    await unlockCli(PW1, "login", "add", "cli-entry", "--url", SITE),
    CLI_CRED,
  );
  popup = await pressToolbarIcon(site);
  await popup.waitForSelector("#screen-list:not([hidden]) .entry.match");
  assert.match(
    (await popup.$eval(".entry.match .entry-title", (e) => e.textContent)) ??
      "",
    /cli-entry/,
  );
  if (SHOTS)
    await popup.screenshot({ path: path.join(SHOTS, "popup-list.png") });
  const closed = new Promise((r) => popup.once("close", r));
  await popup.click('.entry.match [data-action="fill"]');
  await closed;
  const filled = await site.evaluate(() => ({
    user: document.querySelector<HTMLInputElement>("[name=user]")?.value,
    pw: document.querySelector<HTMLInputElement>("[name=pw]")?.value,
    events: "inputEvents" in window ? window.inputEvents : undefined,
  }));
  assert.deepEqual(filled, {
    user: CLI_CRED.username,
    pw: CLI_CRED.password,
    events: ["user", "pw"],
  });
  log(
    'CLI 에서 넣은 항목이 팝업 "이 사이트"에 뜨고, 채우기로 로그인 폼에 입력됨',
  );

  popup = await pressToolbarIcon(site);
  await popup.click("#btn-add");
  await popup.$eval("#edit-name", (e) => {
    if (e instanceof HTMLInputElement) e.value = "";
  });
  await popup.type("#edit-name", "ext-entry");
  await popup.type("#edit-username", EXT_CRED.username);
  await popup.type("#edit-password", EXT_CRED.password);
  await popup.click("#btn-save");
  await until(
    popup,
    () => document.querySelectorAll(".entry.match").length === 2,
  );
  const bodyHtml = () => popup.evaluate(() => document.body.innerHTML);
  const savedText = () =>
    popup.$eval("#edit-saved-password", (e) => e.textContent);
  const firstEntryByName = ".entry.match .entry-main";
  await popup.click(firstEntryByName);
  await until(
    popup,
    () => document.querySelector<HTMLElement>("#screen-edit")?.hidden === false,
  );
  assert.equal(
    await popup.$eval("#edit-password", (e) =>
      e instanceof HTMLInputElement ? e.value : undefined,
    ),
    "",
  );
  assert.equal(await popup.$("#btn-generate"), null);
  assert.equal(await popup.$('button[title="비밀번호 복사"]'), null);
  noPlaintext(await bodyHtml(), CLI_CRED.password, EXT_CRED.password);
  await popup.click("#btn-reveal");
  assert.equal(await savedText(), CLI_CRED.password);
  const selectedTextOfEditForm = await popup.evaluate(() => {
    const selection = getSelection();
    const form = document.querySelector("#form-edit");
    if (selection === null || form === null) return "";
    const range = document.createRange();
    range.selectNodeContents(form);
    selection.removeAllRanges();
    selection.addRange(range);
    const text = selection.toString();
    selection.removeAllRanges();
    return text;
  });
  assert.match(selectedTextOfEditForm, /저장된 비밀번호/);
  noPlaintext(selectedTextOfEditForm, CLI_CRED.password);
  await popup.click("#btn-reveal");
  noPlaintext(await bodyHtml(), CLI_CRED.password);
  await popup.click("#btn-reveal");
  assert.equal(await savedText(), CLI_CRED.password);
  await popup.click("#btn-save");
  await until(
    popup,
    () => document.querySelector<HTMLElement>("#screen-list")?.hidden === false,
  );
  noPlaintext(await bodyHtml(), CLI_CRED.password, EXT_CRED.password);
  await popup.click("#btn-add");
  assert.equal(
    await popup.$eval(
      "#edit-saved",
      (e) => e instanceof HTMLElement && e.hidden,
    ),
    true,
  );
  await popup.click("#btn-cancel");
  await popup.close();
  const listed = await cliList(PW1);
  assert.match(listed, /cli-entry/);
  assert.match(listed, /ext-entry/);
  noPlaintext(
    listed,
    CLI_CRED.username,
    CLI_CRED.password,
    EXT_CRED.username,
    EXT_CRED.password,
  );
  noPlaintext(
    readFile(),
    "cli-entry",
    "ext-entry",
    CLI_CRED.password,
    EXT_CRED.password,
    CLI_CRED.username,
  );
  log(
    "편집 화면에서 보기를 누른 뒤 숨기기 전까지만 비밀번호가 DOM 에 있고 선택되지 않음, 팝업에서 저장한 항목을 CLI list 가 보여줌 (이메일·비밀번호는 출력 안 함), 파일에 평문 없음",
  );

  const withoutKeys = readFile();
  assert.ok(withoutKeys);
  const vaultOfTheFile = validateVault(JSON.parse(withoutKeys));
  const dekOfTheFile = await unlockWithPassword(vaultOfTheFile, PW1);
  const keyWithNeither = {
    id: "key-with-neither",
    title: "records",
    url: "https://records.example.com/",
    password: "K3y!of#records",
    kind: "key",
    scheme: "bearer",
  } satisfies Entry;
  const askedKey = {
    ...keyWithNeither,
    id: "asked-key",
    environment: "production",
    level: "asked",
  } satisfies Entry;
  const withKeys = await writeEntries(vaultOfTheFile, dekOfTheFile, [
    ...(await entriesIn(vaultOfTheFile, dekOfTheFile)),
    keyWithNeither,
    askedKey,
  ]);
  fs.writeFileSync(VAULT_FILE, JSON.stringify(withKeys));
  popup = await pressToolbarIcon(site);
  const controlsOfTheEditScreenOf = async ({ id }: Entry) => {
    await popup.waitForSelector("#screen-list:not([hidden])");
    await popup.click(`.entry[data-id="${id}"] .entry-main`);
    await popup.waitForSelector("#screen-edit:not([hidden])");
    const controls = await popup.$$eval(
      "#screen-edit :is(input, select, textarea, button)",
      (parts) =>
        parts
          .filter((part) => part.checkVisibility())
          .map((part) => ({
            id: part.id,
            text: part.textContent ?? "",
            value: "value" in part ? part.value : "",
          })),
    );
    await popup.click("#btn-cancel");
    return controls;
  };
  const controlsOfTheAskedKey = await controlsOfTheEditScreenOf(askedKey);
  const valuesOfTheAskedKey = controlsOfTheAskedKey.map(({ value }) => value);
  assert.ok(valuesOfTheAskedKey.includes("records"));
  assert.ok(!valuesOfTheAskedKey.includes(askedKey.environment));
  assert.ok(!valuesOfTheAskedKey.includes(askedKey.level));
  const withoutTheirValues = (controls: typeof controlsOfTheAskedKey) =>
    controls.map(({ id, text }) => ({ id, text }));
  assert.deepEqual(
    withoutTheirValues(controlsOfTheAskedKey),
    withoutTheirValues(await controlsOfTheEditScreenOf(keyWithNeither)),
  );
  await popup.close();
  fs.writeFileSync(VAULT_FILE, withoutKeys);
  log(
    "환경과 등급이 있는 키와 없는 키의 편집 화면: 보이는 칸과 버튼이 서로 같고, 어느 칸의 값도 그 환경이나 등급이 아님",
  );

  const loginOfACompany = {
    id: "login-of-a-company",
    title: "함께 쓰는 로그인",
    url: SITE,
    username: CLI_CRED.username,
    password: "C0mpany!pw",
    company: randomUUID(),
  } satisfies Entry;
  const { company: _, ...loginOfThePerson } = loginOfACompany;
  const movedLogin = {
    ...loginOfThePerson,
    id: "moved-login",
    password: "M0ved!pw",
  } satisfies Entry;
  for (const { entries, marks, password } of [
    {
      entries: [loginOfACompany],
      marks: ["알 수 없는 회사"],
      password: loginOfACompany.password,
    },
    {
      entries: [{ ...loginOfACompany, movedTo: movedLogin.id }, movedLogin],
      marks: [],
      password: movedLogin.password,
    },
  ]) {
    fs.writeFileSync(
      VAULT_FILE,
      JSON.stringify(await writeEntries(vaultOfTheFile, dekOfTheFile, entries)),
    );
    await site.reload();
    popup = await pressToolbarIcon(site);
    await popup.waitForSelector("#screen-list:not([hidden]) .entry.match");
    assert.equal((await popup.$$(".entry")).length, 1);
    assert.deepEqual(
      await popup.$$eval(".entry-marks", (shown) =>
        shown.map((each) => each.textContent),
      ),
      marks,
    );
    const closedAfterTheFill = new Promise((r) => popup.once("close", r));
    await popup.click('.entry.match [data-action="fill"]');
    await closedAfterTheFill;
    assert.equal(await passwordValue(site), password);
    const pageWithAnIcon = watch(await browser.newPage());
    await pageWithAnIcon.goto(`${SITE}/pw`);
    await clickHost(pageWithAnIcon, "vault-inline-icon");
    await until(
      pageWithAnIcon,
      (v: string) =>
        document.querySelector<HTMLInputElement>("input[type=password]")
          ?.value === v,
      password,
    );
    await pageWithAnIcon.close();
  }
  fs.writeFileSync(VAULT_FILE, withoutKeys);
  await site.reload();
  log(
    "회사의 로그인과 개인으로 옮겨 간 로그인: 팝업에 한 번씩 나오고, 팝업의 채우기와 입력창 아이콘이 그 비밀번호를 채움",
  );

  const pwPage = watch(await browser.newPage());
  await pwPage.goto(`${SITE}/pw`);
  await pwPage.waitForSelector("vault-inline-icon");
  assert.equal(
    await pwPage.$eval("vault-inline-icon", (e) => e.shadowRoot),
    null,
    "아이콘 내부는 페이지에서 안 보인다 (closed)",
  );
  if (SHOTS)
    await pwPage.screenshot({
      path: path.join(SHOTS, "inline-password.png"),
      clip: { x: 0, y: 0, width: 480, height: 200 },
    });
  await clickHost(pwPage, "vault-inline-icon");
  await until(
    pwPage,
    (v: string) =>
      document.querySelector<HTMLInputElement>("input[type=password]")
        ?.value === v,
    CLI_CRED.password,
  );
  log(
    "Google 식 비밀번호 화면: 후보 2개 중 화면에 보이는 이메일(alice)의 항목을 골라 아이콘 한 번에 채움",
  );

  const idPage = watch(await browser.newPage());
  await idPage.goto(`${SITE}/id`);
  await clickHost(idPage, "vault-inline-icon");
  await idPage.waitForSelector("vault-inline-menu");
  if (SHOTS)
    await idPage.screenshot({
      path: path.join(SHOTS, "inline-menu.png"),
      clip: { x: 0, y: 0, width: 480, height: 280 },
    });
  await idPage.keyboard.press("ArrowDown");
  await idPage.keyboard.press("Enter");
  await until(
    idPage,
    (v: string) =>
      document.querySelector<HTMLInputElement>("#identifierId")?.value === v,
    EXT_CRED.username,
  );
  assert.equal(
    await idPage.$("vault-inline-menu"),
    null,
    "고르면 목록이 닫힌다",
  );
  log("아이디 화면: 누구인지 모르면 후보 목록 → 키보드로 골라 아이디만 채움");

  await clickHost(idPage, "vault-inline-icon");
  await idPage.waitForSelector("vault-inline-menu");
  await idPage.keyboard.press("ArrowUp");
  await idPage.keyboard.press("Enter");
  await until(
    idPage,
    (v: string) =>
      document.querySelector<HTMLInputElement>("#identifierId")?.value === v,
    CLI_CRED.username,
  );
  await idPage.close();
  log(
    "채워진 상태에서 아이콘을 다시 누르면 후보 목록 → 위 화살표와 Enter 로 다른 계정(cli-entry)으로 교체",
  );

  await pwPage.bringToFront();
  await pwPage.$eval("input[type=password]", (e) => (e.value = ""));
  await pwPage.evaluate(() => (document.documentElement.style.opacity = "0.3"));
  await clickHost(pwPage, "vault-inline-icon");
  await sleep(milliseconds.of(800));
  assert.equal(
    await passwordValue(pwPage),
    "",
    "흐리게 만든 아이콘을 누르게 해도 채우지 않는다",
  );
  await pwPage.evaluate(() => (document.documentElement.style.opacity = ""));
  log(
    "클릭재킹 방어: 페이지가 아이콘을 흐리게(불투명도 0.3) 만든 상태의 클릭은 무시",
  );

  const cliEntryId = await options.evaluate(async () => {
    const storePath = "/src/store.js";
    const vaultPath = "/src/vault.js";
    function assertStoreModule(
      loaded: unknown,
    ): asserts loaded is typeof import("chrome-vault/src/store") {
      if (
        typeof loaded !== "object" ||
        loaded === null ||
        !("loadVault" in loaded) ||
        typeof loaded.loadVault !== "function" ||
        !("getSessionDek" in loaded) ||
        typeof loaded.getSessionDek !== "function"
      )
        throw new TypeError(`${storePath} 에 loadVault, getSessionDek 가 없다`);
    }
    function assertVaultModule(
      loaded: unknown,
    ): asserts loaded is typeof import("chrome-vault/src/vault") {
      if (
        typeof loaded !== "object" ||
        loaded === null ||
        !("readEntries" in loaded) ||
        typeof loaded.readEntries !== "function"
      )
        throw new TypeError(`${vaultPath} 에 readEntries 가 없다`);
    }
    const { loadVault, getSessionDek } = await import(storePath).then(
      (loaded: unknown) => {
        assertStoreModule(loaded);
        return loaded;
      },
    );
    const { readEntries } = await import(vaultPath).then((loaded: unknown) => {
      assertVaultModule(loaded);
      return loaded;
    });
    const vault = await loadVault();
    const dek = await getSessionDek();
    if (vault === null || dek === null) return undefined;
    return (await readEntries(vault, dek)).find((e) => e.title === "cli-entry")
      ?.id;
  });
  assert.ok(cliEntryId);
  const foreign = watch(await browser.newPage());
  await foreign.goto(`http://127.0.0.1:${PORT}/pw`);
  await sleep(milliseconds.of(1000));
  assert.equal(
    await foreign.$("vault-inline-icon"),
    null,
    "맞는 항목이 없는 사이트에는 아이콘이 없다",
  );
  const realm = foreign.extensionRealms()[0];
  assert.ok(realm, "콘텐츠 스크립트 영역");
  const forged = await realm.evaluate(
    async (id: string) => ({
      status: await chrome.runtime.sendMessage<VaultInlineMessage, unknown>({
        type: "inline-status",
      }),
      fill: await chrome.runtime.sendMessage<VaultInlineMessage, unknown>({
        type: "inline-fill",
        entryId: id,
      }),
    }),
    cliEntryId,
  );
  assert.deepEqual(candidatesOf(forged.status), []);
  assert.equal(okOf(forged.fill), false);
  assert.equal(
    await passwordValue(foreign),
    "",
    "다른 사이트에 항목 ID 를 직접 대도 채우지 않는다",
  );
  await foreign.close();
  log(
    "다른 사이트: 아이콘 없음, 항목 ID 를 직접 대서 요청해도 서비스 워커가 거부 (호출 주소로 판단)",
  );

  const otherSite = watch(await browser.newPage());
  await otherSite.goto(`http://127.0.0.1:${PORT}/login`);
  popup = await pressToolbarIcon(otherSite);
  await popup.waitForSelector(".entry");
  assert.equal(await popup.$('[data-action="fill"]'), null);
  await popup.close();
  await otherSite.close();
  log("주소가 다른 사이트(127.0.0.1)에서는 채우기 버튼 없음");

  popup = await pressToolbarIcon(site);
  await popup.click("#btn-lock");
  await popup.waitForSelector("#screen-locked:not([hidden])");
  assert.equal(await sessionHasKey(), false);
  await unlockPopup(popup, "wrong password!!");
  await until(popup, () =>
    document.querySelector("#unlock-msg")?.textContent?.includes("맞지 않아요"),
  );
  await unlockPopup(popup, PW1);
  await popup.waitForSelector("#screen-list:not([hidden]) .entry.match");
  await popup.close();
  log("잠그면 세션 키 삭제, 틀린 비밀번호 거부, 맞는 비밀번호로 해제");

  await sw.evaluate(() => chrome.storage.session.remove("dek"));
  await pwPage.bringToFront();
  await pwPage.reload();
  await pwPage.$eval("input[type=password]", (e) => (e.value = ""));
  const popupUrl = extUrl("popup/popup.html");
  const [lockedPopupTarget] = await Promise.all([
    browser.waitForTarget((t) => t.url() === popupUrl, { timeout: 5000 }),
    clickHost(pwPage, "vault-inline-icon"),
  ]);
  const lockedPopup = watch(await lockedPopupTarget.asPage());
  await lockedPopup.waitForSelector("#screen-locked:not([hidden])");
  const theLockedPopupCloses = new Promise((resolve) => {
    lockedPopup.once("close", resolve);
  });
  await unlockPopup(lockedPopup, PW1);
  await theLockedPopupCloses;
  await until(
    pwPage,
    (v: string) =>
      document.querySelector<HTMLInputElement>("input[type=password]")
        ?.value === v,
    CLI_CRED.password,
  );
  await pwPage.close();
  log("잠겨 있을 때 아이콘 → 툴바 팝업이 열려 잠금 해제 → 팝업이 닫히고 채움");

  await sw.evaluate(() =>
    chrome.alarms.create("auto-lock", { when: Date.now() + 200 }),
  );
  await statusIs(options, "locked");
  assert.equal(await sessionHasKey(), false);
  log("auto-lock 알람이 울리면 서비스 워커가 잠금");

  {
    const t = await unlockCli(PW1, "master", "change");
    await t.expect("새 마스터 비밀번호: ");
    t.type(PW2);
    await t.expect("새 마스터 비밀번호 확인: ");
    t.type(PW2);
    await t.expect("바꿨습니다");
    assert.equal(await t.exit(), 0);
  }
  popup = await pressToolbarIcon(site);
  await unlockPopup(popup, PW1);
  await until(popup, () =>
    document.querySelector("#unlock-msg")?.textContent?.includes("맞지 않아요"),
  );
  await unlockPopup(popup, PW2);
  await until(
    popup,
    () => document.querySelectorAll(".entry.match").length === 2,
  );
  await popup.close();
  log(
    "vault master change 후 팝업: 옛 비밀번호 거부, 새 비밀번호로 해제되고 항목 그대로",
  );

  await options.bringToFront();
  await sw.evaluate(() => chrome.storage.session.remove("dek"));
  await reopenOptions(options, "#recover");
  await options.waitForSelector("#card-recover:not([hidden])");
  await options.type(
    "#recover-key",
    recoveryKey.toLowerCase().replaceAll("-", " "),
  );
  await options.type("#recover-pw", PW3);
  await options.type("#recover-pw2", PW3);
  await options.click("#btn-recover");
  await options.waitForSelector("#card-pending:not([hidden])");
  await options.click("#pending-ack");
  await options.click("#btn-pending-confirm");
  await statusIs(options, "unlocked");
  assert.match(await cliList(PW3), /ext-entry/);
  log("설정 페이지에서 복구 키로 재설정 → CLI 가 새 비밀번호로 열림");

  await options.click("#btn-export");
  let backupPath: string | undefined;
  for (let i = 0; i < 50 && !backupPath; i++) {
    await sleep(milliseconds.of(100));
    const name = fs.existsSync(DOWNLOADS)
      ? fs
          .readdirSync(DOWNLOADS)
          .find((f) => /^chrome-vault-backup-.*\.json$/.test(f))
      : undefined;
    if (name) backupPath = path.join(DOWNLOADS, name);
  }
  assert.ok(backupPath, "백업 파일이 내려받아지지 않음");
  noPlaintext(
    fs.readFileSync(backupPath, "utf8"),
    CLI_CRED.password,
    EXT_CRED.password,
    "cli-entry",
  );

  await addThroughCli(
    await unlockCli(
      PW3,
      "login",
      "add",
      "after-backup",
      "--url",
      "example.com",
    ),
    { username: "x@example.com", password: "later!pw" },
  );
  assert.match(await cliList(PW3), /after-backup/);

  const agreementsOfTheBackup = nameOfTheAgreementsOf(
    validateVault(JSON.parse(fs.readFileSync(backupPath, "utf8"))).id,
  );
  const agreementsOfAnotherVault = nameOfTheAgreementsOf("another-vault");
  await options.evaluate(
    (names: string[]) =>
      chrome.storage.local.set(
        Object.fromEntries(names.map((name) => [name, { box: {} }])),
      ),
    [agreementsOfTheBackup, agreementsOfAnotherVault],
  );
  await options.reload();
  const restoreFile = await options.$("input#restore-file");
  assert.ok(restoreFile);
  await restoreFile.uploadFile(backupPath);
  await until(options, () =>
    document.querySelector("#restore-meta")?.textContent?.includes("백업 시점"),
  );
  await options.type("#restore-secret", PW3);
  await options.click("#btn-restore");
  await until(options, () =>
    document.querySelector("#restore-msg")?.textContent?.includes("확인란"),
  );
  await options.click("#restore-overwrite");
  await options.click("#btn-restore");
  await statusIs(options, "locked");
  const afterRestore = await cliList(PW3);
  assert.doesNotMatch(afterRestore, /after-backup/);
  assert.match(afterRestore, /ext-entry/);
  assert.deepEqual(
    await options.evaluate(
      async (names: string[]) =>
        Object.keys(await chrome.storage.local.get(names)),
      [agreementsOfTheBackup, agreementsOfAnotherVault],
    ),
    [agreementsOfAnotherVault],
  );
  log(
    "백업 내려받기 → CLI 로 항목 추가 → 확인란 체크 후 백업 복원 → 파일이 백업 시점으로 돌아가고, 그 금고의 합의만 지워짐",
  );

  if (SHOTS) {
    await reopenOptions(options);
    await options.screenshot({
      path: path.join(SHOTS, "options-locked.png"),
      fullPage: true,
    });
  }

  assert.deepEqual(pageErrors, [], `페이지 오류:\n${pageErrors.join("\n")}`);
  log("팝업·설정 페이지 콘솔 오류 없음");
  console.log(`\n통과: ${step}개 단계`);
} finally {
  await browser.close();
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
