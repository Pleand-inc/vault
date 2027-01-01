import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import type { ShareState } from "chrome-vault/src/share-agent";
import {
  createVault,
  readEntries,
  unlockWithPassword,
  validateVault,
} from "chrome-vault/src/vault";
import type { Entry, Vault } from "chrome-vault/src/vault";
import { passkeyOf } from "chrome-vault/test/asks-of-a-service";
import {
  folderOfTheBuild,
  serverOfABuild,
} from "chrome-vault/test/copied-extension";
import { comeToAndPress } from "chrome-vault/test/e2e/changing-browser";
import { giveTheHostsAHome } from "chrome-vault/test/e2e/home-of-a-host";
import {
  buildTheProgramIn,
  programIn,
} from "chrome-vault/test/e2e/program-of-the-vault";
import { writingsOf } from "chrome-vault/test/service-of-the-tests";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";
import type { Milliseconds } from "code-checks/values/time";
import puppeteer, { TargetType } from "puppeteer-core";
import type { Browser, Page, Target } from "puppeteer-core";

const PW_A = "sender master pw 1";
const PW_B = "receiver master pw 2";
const at = "2026-10-26T00:00:00.000Z";
const passkey = await passkeyOf();
const mailEntry = {
  passkey,
  id: "e-mail",
  title: "회사 메일",
  url: "https://mail.example.com",
  username: "alice@example.com",
  password: "Sh@red!pw#2026",
  notes: "",
  createdAt: at,
  updatedAt: at,
} satisfies Entry;
const ENTRIES = [
  mailEntry,
  {
    id: "e-wiki",
    title: "사내 위키",
    url: "https://wiki.example.com",
    username: "alice",
    password: "W1ki!pw#77",
    notes: "메모",
    createdAt: at,
    updatedAt: at,
  },
  {
    id: "e-git",
    title: "깃 서버",
    url: "https://git.example.com",
    username: "alice",
    password: "G1t!pw#99",
    notes: "",
    createdAt: at,
    updatedAt: at,
  },
] satisfies Entry[];
const ofACompany = {
  company: "00000000-0000-4000-8000-0000000000a1",
  passwordToChangeSince: at,
  passkeyToChangeSince: at,
} satisfies Partial<Entry>;
const HELD_BY_THE_RECEIVER = [
  { ...mailEntry, ...ofACompany, id: "e-held", title: "받기 전부터 있던 항목" },
  { ...mailEntry, id: "e-moved", title: "옮겨 가는 항목", movedTo: "e-held" },
] satisfies Entry[];
const SECRETS = [
  ...ENTRIES.map((e) => e.password),
  ...writingsOf(passkey.privateKey),
];

const inCodeUnitOrder = (a = "", b = "") => {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
};

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const root = path.join(os.homedir(), ".cache/puppeteer/chrome");
  const builds = fs.existsSync(root)
    ? fs.readdirSync(root).toSorted(inCodeUnitOrder).toReversed()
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
const sleep = (length: Milliseconds) =>
  new Promise<void>((r) => setTimeout(r, plain(length)));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vault-share-"));
const VAULT_BIN = programIn(tmp);
buildTheProgramIn(tmp);
const EXT_DIR = folderOfTheBuild(serverOfABuild);

type PageCondition = (...texts: string[]) => unknown;
const polling = 100;
const until = (page: Page, condition: PageCondition, ...texts: string[]) =>
  page.waitForFunction(condition, { polling, timeout: 20_000 }, ...texts);
const untilInDefaultTimeout = (
  page: Page,
  condition: PageCondition,
  ...texts: string[]
) => page.waitForFunction(condition, { polling }, ...texts);
const pressesTheFoundDevice = async (page: Page, name: string) => {
  await until(
    page,
    (deviceName: string) =>
      [...document.querySelectorAll("#pair-peers button")].some((button) =>
        button.textContent.includes(deviceName),
      ),
    name,
  );
  await page.evaluate((deviceName: string) => {
    [...document.querySelectorAll<HTMLElement>("#pair-peers button")]
      .find((button) => button.textContent.includes(deviceName))
      ?.click();
  }, name);
};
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
const noPlaintext = (text: string | null, ...secrets: string[]) => {
  assert.ok(text !== null, "내용이 없다");
  for (const s of secrets) assert.ok(!text.includes(s), `평문 "${s}"`);
};
const text = (page: Page, selector: string) =>
  page.$eval(selector, (e) => e.textContent ?? "");
const visible = (page: Page, selector: string) =>
  untilInDefaultTimeout(
    page,
    (s: string) => {
      const el = document.querySelector<HTMLElement>(s);
      return el !== null && !el.hidden && el.offsetParent !== null;
    },
    selector,
  );
const textIncludes = (page: Page, selector: string, needle: string) =>
  untilInDefaultTimeout(
    page,
    (s: string, n: string) =>
      (document.querySelector(s)?.textContent ?? "").includes(n),
    selector,
    needle,
  );
const toastIncludes = (page: Page, needle: string) =>
  until(
    page,
    (n: string) =>
      (document.querySelector(".toast.show")?.textContent ?? "").includes(n),
    needle,
  );

const recordTheMessages = () => {
  const { runtime } = globalThis.chrome ?? {};
  if (!runtime?.sendMessage) return;
  const told = new Array<string>();
  const send = runtime.sendMessage.bind(runtime);
  Object.assign(globalThis, { toldOfTheTests: told });
  Object.assign(runtime, {
    sendMessage: (message: unknown) =>
      send(message).then((answer: unknown) => {
        told.push(JSON.stringify([message, answer]));
        return answer;
      }),
  });
};
const messagesOf = (page: Page) =>
  page.evaluate(() =>
    JSON.stringify(Reflect.get(globalThis, "toldOfTheTests")),
  );

const isBackgroundWorker = (target: Target) =>
  target.type() === TargetType.SERVICE_WORKER &&
  target.url().endsWith("/src/background.js");
const fireTheAlarmOfListeningNow = () =>
  chrome.alarms.create("share-listen", { when: Date.now() + 100 });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
const isNullOrRecord = (value: unknown) => value === null || isRecord(value);
const isShareState = (value: unknown): value is ShareState =>
  isRecord(value) &&
  typeof value.listening === "boolean" &&
  typeof value.name === "string" &&
  (value.id === null || typeof value.id === "string") &&
  Array.isArray(value.addrs) &&
  typeof value.error === "string" &&
  isNullOrRecord(value.pairing) &&
  isNullOrRecord(value.outbound);

class ChromeOfOnePerson {
  readonly name: string;
  readonly dir: string;
  readonly vaultFile: string;
  readonly environmentWithItsVaultFile: NodeJS.ProcessEnv;
  browser!: Browser;
  extId!: string;

  constructor(name: string) {
    this.name = name;
    this.dir = path.join(tmp, name);
    this.vaultFile = path.join(this.dir, "vault.json");
    this.environmentWithItsVaultFile = {
      ...process.env,
      VAULT_FILE: this.vaultFile,
    };
    fs.mkdirSync(path.join(this.dir, "profile"), { recursive: true });
  }

  writeVault(vault: Vault) {
    fs.writeFileSync(this.vaultFile, JSON.stringify(vault, null, 2) + "\n");
  }

  async launch() {
    const hosts = path.join(this.dir, "profile", "NativeMessagingHosts");
    execFileSync(VAULT_BIN, ["chrome", "connect", "--dir", hosts], {
      cwd: this.dir,
      env: this.environmentWithItsVaultFile,
    });
    giveTheHostsAHome(hosts, VAULT_BIN, path.join(this.dir, "home"));
    this.browser = await puppeteer.launch({
      executablePath: findChrome(),
      headless: !process.env.HEADFUL,
      pipe: true,
      userDataDir: path.join(this.dir, "profile"),
      enableExtensions: [EXT_DIR],
      args: ["--no-first-run", "--no-default-browser-check"],
      env: this.environmentWithItsVaultFile,
    });
    const sw = await this.browser.waitForTarget(isBackgroundWorker);
    this.extId = new URL(sw.url()).host;
  }

  async page(p: string) {
    const page = watch(await this.browser.newPage());
    await page.evaluateOnNewDocument(recordTheMessages);
    await page.goto(`chrome-extension://${this.extId}/${p}`);
    return page;
  }

  async unlock(page: Page, password: string) {
    await until(
      page,
      () =>
        document.querySelector<HTMLElement>("#status")?.dataset.state ===
        "locked",
    );
    await page.type("#unlock-pw", password);
    await page.click("#btn-unlock");
    await until(
      page,
      () =>
        document.querySelector<HTMLElement>("#status")?.dataset.state ===
        "unlocked",
    );
  }

  async sw() {
    const target = await this.browser.waitForTarget(isBackgroundWorker);
    const worker = await target.worker();
    assert.ok(worker, "서비스 워커에 붙지 못했다");
    return worker;
  }

  async shareState() {
    const state = await (
      await this.sw()
    ).evaluate(async () => (await chrome.storage.session.get("share")).share);
    assert.ok(
      isShareState(state),
      `공유 상태의 형식이 다르다: ${JSON.stringify(state)}`,
    );
    return state;
  }

  async badge() {
    return (await this.sw()).evaluate(() => chrome.action.getBadgeText({}));
  }

  async entries(password: string) {
    const vault = validateVault(
      JSON.parse(fs.readFileSync(this.vaultFile, "utf8")),
    );
    return readEntries(vault, await unlockWithPassword(vault, password));
  }

  async receivedEntries(password: string) {
    return (await this.entries(password)).filter(
      ({ receivedFrom }) => receivedFrom !== undefined,
    );
  }
}

const sender = new ChromeOfOnePerson("sender");
const receiver = new ChromeOfOnePerson("receiver");
sender.writeVault(
  (
    await createVault(
      PW_A,
      ENTRIES.map((each) =>
        each === mailEntry ? { ...each, ...ofACompany } : each,
      ),
    )
  ).vault,
);
receiver.writeVault((await createVault(PW_B, HELD_BY_THE_RECEIVER)).vault);

try {
  await Promise.all([sender.launch(), receiver.launch()]);
  log(
    `Chrome 두 개 (${(await sender.browser.version()).split("/")[1]}), 금고 파일과 호스트 등록이 각각`,
  );

  const recv = await receiver.page("options/options.html#devices");
  await receiver.unlock(recv, PW_B);
  await textIncludes(recv, "#devices-status", "받는 중");
  await recv.type("#device-name", "받는-PC");
  await recv.click("#btn-device-name");
  await textIncludes(recv, "#devices-status", '"받는-PC"');
  const bState = await receiver.shareState();
  assert.equal(bState.listening, true);
  assert.match(bState.id ?? "", /^[0-9a-f]{20}$/);
  log(
    'B: 잠금을 풀자 서비스 워커가 받기 시작 (호스트 포트 열림, 신원 지문 생성) → 이름을 "받는-PC" 로',
  );

  const send = await sender.page("options/options.html#devices");
  await sender.unlock(send, PW_A);
  await send.type("#device-name", "보내는-PC");
  await send.click("#btn-device-name");
  await sleep(milliseconds.of(500));
  const aState = await sender.shareState();
  log(
    `A: 잠금 해제 (받기 ${aState.listening ? "중" : `못 함 — 같은 기기에서 B 가 발견 포트를 쓰는 중: ${aState.error.slice(0, 40)}…`})`,
  );

  await recv.click("#btn-pairing-start");
  await textIncludes(recv, "#pairing-status", "기다리는 중");
  await send.click("#btn-pair-open");
  await send.click("#btn-pair-discover");
  await until(
    send,
    () => document.querySelectorAll("#pair-peers button").length > 0,
  );
  const peers = await send.$$eval("#pair-peers button", (bs) =>
    bs.map((b) => b.textContent ?? ""),
  );
  assert.ok(
    peers.some((p) => p.includes("받는-PC")),
    `발견된 기기 ${JSON.stringify(peers)} 에 "받는-PC" 가 없다`,
  );
  assert.ok(
    !peers.some((p) => p.includes("보내는-PC")),
    "자기 자신은 목록에 없다",
  );
  log(`A: "연결 요청 보내기" → 주변 기기 찾기 → "${peers.join('", "')}"`);

  await pressesTheFoundDevice(send, "받는-PC");
  await visible(send, "#form-pair-code");
  await visible(recv, "#pairing-code");
  const code = await text(recv, "#pairing-code");
  assert.match(code, /^\d{3} \d{3}$/);
  assert.ok(
    (await text(recv, "#pairing-status")).includes("보내는-PC"),
    "B 화면에 요청한 기기 이름",
  );
  log(
    `연결 → 핸드셰이크 → 신원 인사 → B 화면에 코드 ${code.replace(/\d/g, "•")}, A 는 코드 입력 칸`,
  );

  const wrong = String(
    (Number(code.replace(" ", "")) + 1) % 1_000_000,
  ).padStart(6, "0");
  await send.type("#pair-code", wrong);
  await send.click("#btn-pair-code");
  await textIncludes(send, "#pair-status", "코드가 달라서");
  await textIncludes(recv, "#pairing-status", "기다리는 중");
  assert.deepEqual(
    await send.$$eval("#devices-list .device", (ds) => ds.length),
    0,
  );
  log(
    "틀린 코드 → A 는 연결하지 않고 끊음, B 는 다시 요청 대기, 양쪽 기기 목록 비어 있음",
  );

  await send.click("#btn-pair-discover");
  await pressesTheFoundDevice(send, "받는-PC");
  await visible(recv, "#pairing-code");
  const code2 = (await text(recv, "#pairing-code")).replace(" ", "");
  assert.notEqual(code2, code.replace(" ", ""), "세션마다 코드가 달라야 한다");
  await visible(send, "#form-pair-code");
  await send.type("#pair-code", code2);
  await send.click("#btn-pair-code");
  await textIncludes(send, "#pair-status", "허용하기를 기다리는 중");
  await visible(recv, "#pairing-request");
  assert.equal(await text(recv, "#pairing-peer"), "보내는-PC");
  await recv.click("#btn-pairing-allow");
  await textIncludes(send, "#pair-status", "기기와 연결했어요");
  await until(
    send,
    () => document.querySelectorAll("#devices-list .device").length === 1,
  );
  await until(
    recv,
    () => document.querySelectorAll("#devices-list .device").length === 1,
  );
  assert.ok((await text(send, "#devices-list")).includes("받는-PC"));
  assert.ok((await text(recv, "#devices-list")).includes("보내는-PC"));
  assert.equal(
    (await receiver.shareState()).pairing,
    null,
    "B 의 요청 받기는 끝났다",
  );
  log(
    '맞는 코드 → B 에 "보내는-PC 허용?" → 허용 → 양쪽 기기 목록에 서로 등록 (코드 확인은 이것으로 끝)',
  );

  const popup = await sender.page("popup/popup.html");
  await popup.waitForSelector("#screen-list:not([hidden]) .entry");
  await popup.click('.entry[data-id="e-mail"] .entry-main');
  await visible(popup, "#screen-edit");
  await comeToAndPress(popup, "#btn-share");
  await visible(popup, "#share-panel");
  const devices = await popup.$$eval(
    "#share-panel-devices [data-device]",
    (bs) => bs.map((b) => b.textContent),
  );
  assert.deepEqual(devices, ["받는-PC"]);
  await popup.click("#share-panel-devices [data-device]");
  await toastIncludes(popup, "받는-PC에 1개를 보냈어요");
  assert.deepEqual(
    (await receiver.entries(PW_B)).slice(0, HELD_BY_THE_RECEIVER.length),
    HELD_BY_THE_RECEIVER,
  );
  const got1 = await receiver.receivedEntries(PW_B);
  assert.equal(got1.length, 1);
  const [e1] = got1;
  assert.ok(e1);
  assert.deepEqual(
    {
      title: e1.title,
      url: e1.url,
      username: e1.username,
      password: e1.password,
      notes: e1.notes,
      passkey: e1.passkey,
      from: e1.receivedFrom,
    },
    {
      title: mailEntry.title,
      url: mailEntry.url,
      username: mailEntry.username,
      password: mailEntry.password,
      notes: "",
      passkey,
      from: "보내는-PC",
    },
  );
  assert.deepEqual(
    Object.keys(ofACompany).filter((field) => field in e1),
    [],
  );
  assert.notEqual(e1.id, "e-mail", "받는 쪽은 id 를 새로 매긴다");
  assert.equal(await receiver.badge(), "1", "B 의 툴바 아이콘에 받은 개수");
  noPlaintext(
    fs.readFileSync(receiver.vaultFile, "utf8"),
    ...SECRETS,
    "alice@example.com",
    "회사 메일",
  );
  noPlaintext(await recv.evaluate(() => document.body.innerHTML), ...SECRETS);
  noPlaintext(await popup.evaluate(() => document.body.innerHTML), ...SECRETS);
  for (const page of [popup, send, recv]) {
    const messages = await messagesOf(page);
    assert.ok(messages.includes("share-"), "공유의 메시지가 적혔다");
    noPlaintext(messages, ...SECRETS);
  }
  log(
    'A 팝업: 회사의 항목 → 다른 기기로 보내기 → "받는-PC" 클릭 → B 가 아무것도 누르지 않아도 금고에 회사 없이 저장 (받은 기기 표시, 아이콘 숫자 1), B 에 있던 항목의 회사와 표시는 그대로',
  );

  await popup.click("#btn-cancel");
  await popup.click("#btn-select");
  await popup.click('.entry[data-id="e-wiki"] .pick');
  await popup.click('.entry[data-id="e-git"] .pick');
  assert.equal(await text(popup, "#send-count"), "2개 선택 →");
  await popup.click("#send-devices [data-device]");
  await toastIncludes(popup, "받는-PC에 2개를 보냈어요");
  const got3 = await receiver.receivedEntries(PW_B);
  assert.deepEqual(got3.map((e) => e.title).toSorted(inCodeUnitOrder), [
    "깃 서버",
    "사내 위키",
    "회사 메일",
  ]);
  assert.equal(await receiver.badge(), "3");
  assert.equal(
    (await sender.entries(PW_A)).length,
    3,
    "보내는 쪽 금고는 그대로",
  );
  log(
    'A 팝업: "보내기" → 2개 선택 → "받는-PC" → 한 연결로 2개 전송, B 가 받은 항목 3개, 아이콘 숫자 3',
  );

  const recvPopup = await receiver.page("popup/popup.html");
  await recvPopup.waitForSelector("#screen-list:not([hidden]) .entry");
  await until(
    recvPopup,
    () => document.querySelectorAll(".entry .tag").length === 3,
  );
  assert.equal(await text(recvPopup, ".entry .tag"), "← 보내는-PC");
  for (let i = 0; i < 20 && (await receiver.badge()) !== ""; i++)
    await sleep(milliseconds.of(100));
  assert.equal(await receiver.badge(), "");
  await recvPopup.close();
  log(
    'B 팝업: 받은 항목마다 "← 보내는-PC" 표시, 팝업을 열면 아이콘 숫자가 지워짐',
  );

  const alarm = await (
    await receiver.sw()
  ).evaluate(() => chrome.alarms.get("share-listen"));
  assert.equal(
    alarm?.periodInMinutes,
    1,
    "받기를 되살리는 1분 주기 알람이 걸려 있다",
  );
  const hostPid = Number(
    execFileSync("lsof", ["-nP", "-iUDP:47133", "-t"], { encoding: "utf8" })
      .trim()
      .split("\n")[0],
  );
  assert.ok(hostPid > 0, "발견 포트를 잡은 B 의 호스트 프로세스");
  process.kill(hostPid);
  for (let i = 0; i < 50 && (await receiver.shareState()).listening; i++)
    await sleep(milliseconds.of(100));
  assert.equal(
    (await receiver.shareState()).listening,
    false,
    "호스트가 죽으면 받기 상태가 꺼진다",
  );
  await (await receiver.sw()).evaluate(fireTheAlarmOfListeningNow);
  for (let i = 0; i < 100 && !(await receiver.shareState()).listening; i++)
    await sleep(milliseconds.of(100));
  assert.equal(
    (await receiver.shareState()).listening,
    true,
    "알람이 울리면 받기를 되살린다",
  );
  await popup.click('.entry[data-id="e-mail"] .entry-main');
  await comeToAndPress(popup, "#btn-share");
  await popup.click("#share-panel-devices [data-device]");
  await toastIncludes(popup, "받는-PC에 1개를 보냈어요");
  assert.equal((await receiver.receivedEntries(PW_B)).length, 4);
  log(
    "B 의 받기용 호스트 프로세스를 죽이면 받기 꺼짐 → 1분 주기 알람(테스트는 바로 울림)이 되살림 → A 가 또 보낼 수 있음",
  );

  const openThePanelIfClosedAndSend = async () => {
    if (
      await popup.$eval(
        "#share-panel",
        (e) => e instanceof HTMLElement && e.hidden,
      )
    )
      await comeToAndPress(popup, "#btn-share");
    await visible(popup, "#share-panel-devices [data-device]");
    await popup.click("#share-panel-devices [data-device]");
  };

  await (
    await receiver.sw()
  ).evaluate(() => chrome.storage.session.remove("dek"));
  for (let i = 0; i < 50 && (await receiver.shareState()).listening; i++)
    await sleep(milliseconds.of(100));
  assert.equal((await receiver.shareState()).listening, false);
  await openThePanelIfClosedAndSend();
  await toastIncludes(popup, "찾을 수 없어요");
  assert.equal((await receiver.receivedEntries(PW_B)).length, 4);
  log(
    'B 가 잠기면 받기를 멈춤 → A 의 보내기는 "찾을 수 없어요" (상대 Chrome·금고 안내)',
  );

  await recv.bringToFront();
  await receiver.unlock(recv, PW_B);
  await textIncludes(recv, "#devices-status", "받는 중");
  await recv.click("#devices-list .device .btn-danger");
  await recv.click("#devices-list .device .btn-danger");
  await until(
    recv,
    () => document.querySelectorAll("#devices-list .device").length === 0,
  );
  await popup.bringToFront();
  await openThePanelIfClosedAndSend();
  await toastIncludes(popup, "연결되어 있지 않아요");
  assert.equal((await receiver.receivedEntries(PW_B)).length, 4);
  log(
    'B 가 기기 목록에서 A 를 지우면 → A 의 보내기는 신원 인사 단계에서 거절 ("연결되어 있지 않아요"), 금고 변화 없음',
  );

  await send.bringToFront();
  await send.click("#btn-pair-discover");
  await pressesTheFoundDevice(send, "받는-PC");
  await textIncludes(send, "#pair-status", "연결 요청을 받고 있지 않아요");
  log(
    'B 가 "연결 요청 받기" 를 누르지 않은 상태에서는 A 의 연결 요청이 거절됨 (안내 문구)',
  );

  assert.deepEqual(pageErrors, [], `페이지 오류:\n${pageErrors.join("\n")}`);
  log("두 Chrome 의 팝업·설정 페이지에 콘솔 오류 없음");

  console.log(`\n통과: ${step}개 단계`);
} finally {
  await Promise.allSettled([
    sender.browser?.close(),
    receiver.browser?.close(),
  ]);
  if (!process.env.KEEP_TMP) fs.rmSync(tmp, { recursive: true, force: true });
}
