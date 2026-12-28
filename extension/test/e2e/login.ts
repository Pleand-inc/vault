import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { connectTheCommands } from "chrome-vault/src/account-words";
import { z } from "chrome-vault/src/schemas";
import {
  noLoginCame,
  nothingToFill,
  textOfAWait,
} from "chrome-vault/src/words-of-an-asking";
import { DeviceThatApproves } from "chrome-vault/test/device-that-approves";
import {
  ChangingBrowser,
  shows,
  sleep,
  waitUntil,
} from "chrome-vault/test/e2e/changing-browser";
import { MacWithCommands } from "chrome-vault/test/e2e/mac-with-commands";
import {
  boxOf,
  iconsOf,
  pressInTheBox,
  pressTheIcon,
  untilTheBoxIsGone,
  untilTheBoxSays,
  untilTheIconSays,
} from "chrome-vault/test/e2e/parts-in-a-page";
import { SiteWithALogin } from "chrome-vault/test/e2e/site-with-a-login";
import type { ApprovalOfTheFake } from "chrome-vault/test/fake-approvals";
import { loginOf } from "chrome-vault/test/logins-of-a-device";
import { assertNoneIsIn } from "chrome-vault/test/texts-in-clear";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";
import type { Milliseconds } from "code-checks/values/time";
import type { Page } from "puppeteer-core";

const folderOfTheScreens = process.env.SHOTS_DIR;
const waitsLongerThanTheScriptMayRun = process.argv.includes("--long-wait");
const oneSecond = 1000;
const timeOfAWait = milliseconds.of(
  (waitsLongerThanTheScriptMayRun ? 9 * 60 : 45) * oneSecond,
);
const timeOfAReason = plain(timeOfAWait) + 120 * oneSecond;
const longestTimeOfAWithdrawal = 5 * oneSecond;
const mostTabs = 8;
const titleThatAsks = "vault: 눌러서 다른 기기의 계정으로 채우기";
const titleThatOpens = "vault: 눌러서 잠금 해제";
const titleThatFills = "vault: 눌러서 채우기";
const theApprovalWaits = textOfAWait["login-waits-for-an-approval"];
const theTurnWaits = textOfAWait["login-waits-for-its-turn"];
const theApprovalIsRefused = "승인이 거절됐어요";
const theServerIsAway =
  "승인을 청할 서버에 연결하지 못했어요. 금고를 잠금 해제해 채워 주세요";
const theScreenIsLocked =
  "이 Mac의 화면이 잠겨 있어 다른 기기에 승인을 청하지 못했어요. 화면 잠금을 풀고 다시 눌러 주세요";
const theConnectionEnded =
  "이 Mac의 명령 연결이 끊겼어요. 다시 연결하려면 확장의 회사 계정 페이지를 열어 주세요";
const given = { username: "main of D2", password: "password of 본점" };
const own = { username: "own of M", password: "password of M" };

interface LoginToGive {
  username: string | null;
  password: string;
}

const chromium = new ChangingBrowser();
const homeOfTheMac = fs.mkdtempSync("/tmp/vault-");
const mac = new MacWithCommands(chromium.folder, homeOfTheMac);
const shop = new SiteWithALogin();
const mail = new SiteWithALogin();

let step = 0;
const log = (told: string) => {
  step += 1;
  console.log(`  ${String(step).padStart(2)}. ${told}`);
};

const asked = () => chromium.server.fakeOfNow().asked;

const requestsOf = (method: string) =>
  asked().filter(
    (each) =>
      each.method === method && /^\/api\/approvals(?:\/|$)/u.test(each.path),
  ).length;

async function keepTheScreen(page: Page, name: string) {
  if (folderOfTheScreens)
    await page.screenshot({
      path: path.join(folderOfTheScreens, `login-${name}.png`),
    });
}

const valuesIn = (page: Page) =>
  page.$$eval("input", (fields) => fields.map(({ value }) => value));

const untilTheFormHolds = (page: Page, ...values: string[]) =>
  waitUntil(
    "the form is filled",
    async () => (await valuesIn(page)).join("\n") === values.join("\n"),
  );

const focusedIn = (page: Page) =>
  page.evaluate(() => {
    const focused = document.activeElement;
    return focused?.id || focused?.localName;
  });

const changesOfTheStylesIn = (page: Page) =>
  page.evaluate(async (time) => {
    let changes = 0;
    const observer = new MutationObserver((records) => {
      changes += records.length;
    });
    observer.observe(document.documentElement, {
      subtree: true,
      attributeFilter: ["style"],
    });
    await new Promise((resolve) => {
      setTimeout(resolve, time);
    });
    observer.disconnect();
    return changes;
  }, oneSecond);

const popupIsOpen = () =>
  chromium.browser
    .targets()
    .some((target) => target.url() === chromium.address("popup/popup.html"));

async function closeThePopup() {
  await waitUntil("the popup is open", popupIsOpen);
  const popup = await chromium.browser.waitForTarget(
    (target) => target.url() === chromium.address("popup/popup.html"),
  );
  await (await popup.asPage()).close();
  await waitUntil("the popup is closed", () => !popupIsOpen());
}

async function vaultIsOpen() {
  const script = await chromium.script();
  return script.evaluate(
    async () => "dek" in (await chrome.storage.session.get("dek")),
  );
}

async function lockTheVault() {
  const script = await chromium.script();
  await script.evaluate(() => chrome.storage.session.remove("dek"));
  await waitUntil("the vault is locked", async () => !(await vaultIsOpen()));
}

function processesOfTheAsking() {
  const all = mac.processes();
  const hosts = all.filter(({ words }) =>
    words[0]?.startsWith("chrome-extension://"),
  );
  const partsOfAHost = all.filter(({ parent }) =>
    hosts.some((host) => host.id === parent),
  );
  return { hosts, partsOfAHost };
}

const isStillThere = (id: string) =>
  mac.processes().some((process) => process.id === id);

async function timesUntilTheProcessesEnd(ends: () => Promise<unknown>) {
  const before = processesOfTheAsking();
  const [host] = before.hosts;
  const part = before.partsOfAHost.find(
    ({ words }) => words.join(" ") === "part login ask",
  );
  assert.ok(host && part, JSON.stringify(before));
  const start = Date.now();
  await ends();
  await waitUntil("the host ended", () => !isStillThere(host.id));
  const timeOfTheHost = Date.now() - start;
  await waitUntil("the part that asks ended", () => !isStillThere(part.id));
  return `호스트 ${timeOfTheHost} ms, 로그인을 묻는 vault ${Date.now() - start} ms` as const;
}

async function connectsTheCommands() {
  const before = await chromium.pageAt(`${shop.origin}/login`);
  await untilTheIconSays(before, titleThatOpens);
  await before.close();
  await chromium.unlockWithoutAPage();
  const account = await chromium.pageAt(
    chromium.address("account/account.html"),
  );
  await shows(
    account,
    (text: string) =>
      [...document.querySelectorAll("button")].some(
        (button) => button.textContent === text,
      ),
    connectTheCommands,
  );
  for (const button of await account.$$("button"))
    if (
      (await button.evaluate((each) => each.textContent)) === connectTheCommands
    )
      await button.click();
  await waitUntil(
    "the commands are connected",
    () => typeof mac.heldDevice() === "string",
  );
  await account.close();
  await lockTheVault();
  log(
    "명령을 연결하기 전의 아이콘은 잠금 해제를 말하고, 계정 페이지에서 이 Mac 의 명령을 연결함",
  );
}

async function openedLogin(at = "/login") {
  const page = await chromium.pageAt(`${shop.origin}${at}` as const);
  await page.bringToFront();
  await untilTheIconSays(page, titleThatAsks);
  return page;
}

class Asked {
  private readonly device: DeviceThatApproves;

  constructor(device: DeviceThatApproves) {
    this.device = device;
  }

  async approvalAfter(press: () => Promise<unknown>) {
    const before = this.device.approvals.length;
    await press();
    await waitUntil(
      "an approval waits",
      () =>
        this.device.approvals.length === before + 1 &&
        this.device.waiting() !== undefined,
    );
    const approval = this.device.waiting();
    assert.ok(approval);
    return approval;
  }

  async pageThatWaits(at?: string) {
    const page = await openedLogin(at);
    const approval = await this.approvalAfter(() => pressTheIcon(page));
    await untilTheBoxSays(page, theApprovalWaits);
    return { page, approval };
  }

  gives(approval: ApprovalOfTheFake, login: LoginToGive = given) {
    return this.device.answers(approval, {
      login: { url: `${shop.origin}/admin` as const, ...login },
    });
  }

  async questionOf(approval: ApprovalOfTheFake) {
    return this.device.questionOf(approval);
  }

  refuses(approval: ApprovalOfTheFake) {
    this.device.refuses(approval);
  }

  endsTheMacOf(approval: ApprovalOfTheFake) {
    this.device.endsTheMacOf(approval);
  }
}

async function isWithdrawnAfter(
  approval: ApprovalOfTheFake,
  ends: () => Promise<unknown>,
) {
  const start = Date.now();
  await ends();
  await waitUntil(
    "the approval is withdrawn",
    () => approval.state === "ended",
  );
  const time = Date.now() - start;
  assert.ok(time < longestTimeOfAWithdrawal, `${time} ms`);
  return time;
}

async function textsInTheMemoryOfTheScript() {
  const script = await chromium.script();
  const chunks = new Array<string>();
  const keep = ({ chunk }: { chunk: string }) => void chunks.push(chunk);
  script.client.on("HeapProfiler.addHeapSnapshotChunk", keep);
  await script.client.send("HeapProfiler.collectGarbage");
  await script.client.send("HeapProfiler.takeHeapSnapshot", {});
  script.client.off("HeapProfiler.addHeapSnapshotChunk", keep);
  return z
    .object({ strings: z.array(z.string()) })
    .parse(JSON.parse(chunks.join("")))
    .strings.join("\n");
}

async function textsOfTheStorages() {
  const script = await chromium.script();
  return script.evaluate(async () =>
    JSON.stringify([
      await chrome.storage.local.get(null),
      await chrome.storage.session.get(null),
    ]),
  );
}

async function asksNothingAfterAPressOfAScript() {
  const page = await openedLogin();
  await page.evaluate(() => {
    for (const icon of document.querySelectorAll<HTMLElement>(
      "vault-inline-icon",
    ))
      icon.click();
  });
  await sleep(milliseconds.of(oneSecond));
  assert.equal(await boxOf(page), null);
  assert.deepEqual(processesOfTheAsking(), { hosts: [], partsOfAHost: [] });
  await page.close();
  log("페이지의 스크립트가 누른 아이콘은 아무것도 묻지 않음");
}

async function fillsAfterAnApproval(device: Asked) {
  const { page, approval } = await device.pageThatWaits("/login?next=/orders");
  const question = await device.questionOf(approval);
  assert.ok(question !== null && question.kind === "login");
  assert.equal(question.page, shop.origin);
  assert.equal(await changesOfTheStylesIn(page), 0);
  await keepTheScreen(page, "waits");
  const start = Date.now();
  await device.gives(approval);
  await untilTheFormHolds(page, given.username, given.password);
  const timeOfTheFill = Date.now() - start;
  await untilTheBoxIsGone(page);
  await keepTheScreen(page, "filled");
  assert.equal(await vaultIsOpen(), false);
  const memory = await textsInTheMemoryOfTheScript();
  assert.ok(memory.includes(theApprovalWaits));
  assertNoneIsIn(
    [
      await textsOfTheStorages(),
      memory,
      mac.textOfItsFiles(),
      ...chromium.linesOfTheConsole,
    ].join("\n"),
    Object.values(given),
  );
  log(
    `승인 뒤 ${timeOfTheFill} ms 만에 두 입력란이 차고 금고는 잠긴 채. 계정은 확장의 저장소, 백그라운드의 메모리와 콘솔, Mac 의 파일에 없음`,
  );
  const second = await openedLogin();
  await pressTheIcon(second);
  await untilTheFormHolds(second, given.username, given.password);
  assert.equal(requestsOf("POST"), 1);
  assert.deepEqual(
    mac
      .linesOfTheRecord()
      .map(({ act, page: origin, by }) => [act, origin, by]),
    [
      ["login", shop.origin, "device"],
      ["login", shop.origin, "held"],
    ],
  );
  log(
    "같은 출처의 다음 누름은 승인 없이 채우고, 기록에는 승인받은 것과 들고 있던 것이 한 줄씩 있음",
  );
  await second.close();
  await page.close();
  mac.closesItsKeys();
}

async function leavesTheNameThatWasTyped(device: Asked) {
  const { page, approval } = await device.pageThatWaits();
  await page.type("#user", "typed");
  await device.gives(approval, { ...given, username: null });
  await untilTheFormHolds(page, "typed", given.password);
  await page.close();
  mac.closesItsKeys();
  log("아이디가 없는 계정은 비밀번호만 채우고, 적혀 있던 아이디는 그대로 둠");
}

async function goesOnOverThePagesOfItsOrigin(device: Asked) {
  const before = requestsOf("POST");
  const { page, approval } = await device.pageThatWaits("/name");
  await page.reload();
  await untilTheBoxSays(page, theApprovalWaits);
  await page.goto(`${shop.origin}/member/login`);
  await untilTheBoxSays(page, theApprovalWaits);
  await page.goBack();
  await untilTheBoxSays(page, theApprovalWaits);
  const shownFromTheCache = await page.evaluate(() =>
    Number(Reflect.get(globalThis, "shownFromTheCache")),
  );
  await device.gives(approval);
  await untilTheFormHolds(page, given.username);
  await Promise.all([page.waitForNavigation(), page.click("#next")]);
  await pressTheIcon(page);
  await untilTheFormHolds(page, given.password);
  assert.equal(requestsOf("POST"), before + 1);
  await page.close();
  mac.closesItsKeys();
  log(
    `다시 읽은 페이지, 다른 로그인 화면, 뒤로 간 페이지(캐시에서 ${shownFromTheCache}번)에 상자가 이어지고, 두 페이지로 나뉜 로그인이 승인 한 번으로 채워짐`,
  );
}

async function isWithdrawnInItsTabAlone(device: Asked) {
  const first = await device.pageThatWaits();
  await pressTheIcon(first.page);
  await sleep(milliseconds.of(oneSecond));
  await untilTheBoxSays(first.page, theApprovalWaits);
  const { hosts, partsOfAHost } = processesOfTheAsking();
  assert.deepEqual([hosts.length, partsOfAHost.length], [1, 1]);
  const second = await openedLogin("/member/login");
  await pressTheIcon(second);
  await untilTheBoxSays(second, theTurnWaits);
  await keepTheScreen(second, "its-turn");
  const next = await device.approvalAfter(() =>
    isWithdrawnAfter(first.approval, async () => {
      await pressInTheBox(first.page, "취소");
      await untilTheBoxIsGone(first.page);
    }),
  );
  assert.deepEqual(await valuesIn(first.page), ["", ""]);
  await untilTheBoxSays(second, theApprovalWaits);
  const times = await timesUntilTheProcessesEnd(() =>
    pressInTheBox(second, "취소"),
  );
  assert.equal(next.state, "ended");
  await first.page.close();
  await second.close();
  log(
    `두 탭이 저마다 묻고 둘째는 차례를 기다림. 첫 탭의 취소 뒤 둘째가 승인을 청함. 포트가 끊긴 뒤 ${times} 만에 끝남`,
  );
}

async function endsWithItsPage(device: Asked) {
  const told = new Array<string>();
  const waysToLeave = {
    "탭 닫기": (page: Page) => page.close(),
    "다른 출처": (page: Page) => page.goto(`${mail.origin}/login`),
    "chrome://settings": (page: Page) => page.goto("chrome://settings"),
    "로그인 화면이 없는 페이지": (page: Page) =>
      page.goto(`${shop.origin}/orders`),
  };
  for (const [name, leave] of Object.entries(waysToLeave)) {
    const { page, approval } = await device.pageThatWaits();
    const time = await isWithdrawnAfter(approval, () => leave(page));
    told.push(`${name} ${time} ms`);
    if (page.isClosed()) continue;
    if (page.url().startsWith("http")) assert.equal(await boxOf(page), null);
    await page.close();
  }
  log(`떠나기 시작한 뒤 승인이 끝나기까지: ${told.join(", ")}`);
}

async function showsNoBoxOfAnAskingThatEnded(device: Asked) {
  const times = new Array<unknown>();
  for (const endsBefore of [false, true]) {
    const { page, approval } = await device.pageThatWaits();
    if (endsBefore) {
      device.refuses(approval);
      await untilTheBoxSays(page, theApprovalIsRefused);
    }
    await page.goto(`${mail.origin}/orders`);
    await page.goBack();
    await untilTheIconSays(page, titleThatAsks);
    await sleep(milliseconds.of(oneSecond));
    assert.equal(await boxOf(page), null);
    assert.equal(approval.state, endsBefore ? "refused" : "ended");
    times.push(
      await page.evaluate(() =>
        Number(Reflect.get(globalThis, "shownFromTheCache")),
      ),
    );
    await page.close();
  }
  assert.deepEqual(times, [1, 1]);
  log("떠났다가 뒤로 가 캐시에서 그대로 보인 페이지에는 상자가 없음");
}

async function goToTheIconByTab(page: Page) {
  await page.focus("#user");
  for (let presses = 0; presses < mostTabs; presses += 1) {
    await page.keyboard.press("Tab");
    if ((await focusedIn(page)) === "vault-inline-icon") return;
  }
  throw new Error("the Tab key does not reach the icon");
}

async function worksWithTheKeyboard(device: Asked) {
  const page = await openedLogin();
  await goToTheIconByTab(page);
  const first = await device.approvalAfter(() => page.keyboard.press("Space"));
  await untilTheBoxSays(page, theApprovalWaits);
  const waits = await boxOf(page);
  assert.equal(waits?.role, "status");
  assert.equal(waits.button, "취소");
  assert.equal(waits.hasTheFocus, true);
  await isWithdrawnAfter(first, () => page.keyboard.press("Enter"));
  await untilTheBoxIsGone(page);
  assert.equal(await focusedIn(page), "password");

  await goToTheIconByTab(page);
  const second = await device.approvalAfter(() => page.keyboard.press("Space"));
  await untilTheBoxSays(page, theApprovalWaits);
  device.refuses(second);
  await untilTheBoxSays(page, theApprovalIsRefused);
  const refused = await boxOf(page);
  assert.equal(refused?.button, "닫기");
  assert.equal(refused.hasTheFocus, true);
  await keepTheScreen(page, "refused");
  await page.keyboard.press("Enter");
  await untilTheBoxIsGone(page);
  assert.equal(await focusedIn(page), "password");

  await page.focus("#user");
  await device.approvalAfter(() => pressTheIcon(page));
  await untilTheBoxSays(page, theApprovalWaits);
  assert.equal(await focusedIn(page), "user");
  await page.close();
  log(
    "키보드: 포커스가 취소로 가고, 거절 뒤 닫기에 남고, 상자가 없어지면 입력란으로 돌아옴. 마우스의 누름은 포커스를 옮기지 않음",
  );
}

const partsOf = (color: string) =>
  (color.match(/[\d.]+/gu) ?? []).slice(0, 3).map(Number);

function luminanceOf(color: string) {
  const [red = 0, green = 0, blue = 0] = partsOf(color).map((part) => {
    const share = part / 255;
    return share <= 0.040_45 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastOf(...colors: [string, string]) {
  const [dark = 0, light = 0] = colors
    .map(luminanceOf)
    .toSorted((one, other) => one - other);
  return (light + 0.05) / (dark + 0.05);
}

async function fitsANarrowPage(device: Asked) {
  const { page } = await device.pageThatWaits();
  await page.setViewport({ width: 320, height: 480 });
  await sleep(milliseconds.of(300));
  const box = await boxOf(page);
  assert.ok(box);
  const right = plain(box.box.x) + plain(box.box.width);
  assert.ok(plain(box.box.x) >= 0 && right <= 320, `${right}`);
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  const height = plain(box.place.height);
  assert.ok(height >= 24);
  const contrasts = [box.colors.text, box.colors.button].map((color) =>
    contrastOf(color, box.colors.box),
  );
  assert.ok(contrasts.every((contrast) => contrast >= 4.5));
  await keepTheScreen(page, "at-320");
  await page.close();
  log(
    `폭 320 에서 상자의 오른쪽 끝 ${Math.round(right)}, 버튼 높이 ${height}, 대비 ${contrasts.map((contrast) => contrast.toFixed(1)).join("와 ")}`,
  );
}

async function saysThatThereIsNothingToFill(device: Asked) {
  const { page, approval } = await device.pageThatWaits();
  const takeTheFormAway = (isAway: boolean) =>
    page.$eval(
      "form",
      (form, hides) => {
        form.style.display = hides ? "none" : "grid";
      },
      isAway,
    );
  await takeTheFormAway(true);
  await device.gives(approval);
  await untilTheBoxSays(page, nothingToFill);
  await keepTheScreen(page, "nothing-to-fill");
  await takeTheFormAway(false);
  const before = requestsOf("POST");
  await pressTheIcon(page);
  await untilTheFormHolds(page, given.username, given.password);
  assert.equal(requestsOf("POST"), before);
  await page.close();
  mac.closesItsKeys();
  log(
    "승인 뒤에 폼이 없으면 상자가 그렇다고 하고, 폼이 돌아온 뒤의 누름은 새 승인 없이 채움",
  );
}

async function saysWhyItEnded(device: Asked) {
  const page = await openedLogin();
  mac.locksItsScreen();
  await pressTheIcon(page);
  await untilTheBoxSays(page, theScreenIsLocked);
  mac.unlocksItsScreen();
  await device.approvalAfter(() => pressTheIcon(page));
  await untilTheBoxSays(page, theApprovalWaits);
  const [host] = processesOfTheAsking().hosts;
  assert.ok(host);
  process.kill(Number(host.id), "SIGKILL");
  await untilTheBoxSays(page, noLoginCame);
  assert.equal(popupIsOpen(), false);
  const before = requestsOf("POST");
  await pressInTheBox(page, "닫기");
  await untilTheBoxIsGone(page);
  await sleep(milliseconds.of(oneSecond));
  assert.deepEqual(processesOfTheAsking().hosts, []);
  assert.equal(requestsOf("POST"), before);
  chromium.server.isAway = true;
  await pressTheIcon(page);
  await untilTheBoxSays(page, theServerIsAway);
  await closeThePopup();
  chromium.server.isAway = false;
  await page.close();
  log(
    "잠긴 화면, 신호로 끝난 호스트, 닿지 않는 서버: 상자가 저마다의 이유를 말하고 서버에 닿지 않을 때만 팝업이 열림",
  );
}

async function endsWhenTheVaultOpens(device: Asked) {
  const { page, approval } = await device.pageThatWaits();
  await isWithdrawnAfter(approval, () => chromium.unlock("about:blank"));
  await untilTheBoxIsGone(page);
  await page.bringToFront();
  await untilTheIconSays(page, titleThatFills);
  const before = requestsOf("POST");
  await pressTheIcon(page);
  await untilTheFormHolds(page, own.username, own.password);
  assert.equal(requestsOf("POST"), before);
  await page.close();
  await lockTheVault();
  log(
    "금고를 열면 물음이 끝나고 상자가 없어지며, 아이콘은 이 금고의 계정으로 채움",
  );
}

async function runningScript() {
  const session = await chromium.browser.target().createCDPSession();
  const { targetInfos } = await session.send("Target.getTargets");
  await session.detach();
  return targetInfos.find(
    ({ type, url }) =>
      type === "service_worker" &&
      url === chromium.address("src/background.js"),
  );
}

async function secondsUntilTheScriptStops(limit: Milliseconds) {
  const start = Date.now();
  while (Date.now() - start < plain(limit)) {
    if ((await runningScript()) === undefined)
      return `${Math.ceil((Date.now() - start) / oneSecond)}초` as const;
    await sleep(milliseconds.of(250));
  }
  return undefined;
}

async function keepsTheScriptAwakeWhileItWaits(device: Asked) {
  await chromium.end();
  await chromium.startWithoutADebuggerOnTheScript();
  const unread = await device.pageThatWaits("/member/login");
  device.refuses(unread.approval);
  await untilTheBoxSays(unread.page, theApprovalIsRefused);
  const refused = Date.now();
  const restOfTheReason = () =>
    milliseconds.of(Math.max(0, refused + timeOfAReason - Date.now()));
  const withoutAnAsking = await secondsUntilTheScriptStops(
    milliseconds.of(90 * oneSecond),
  );
  assert.ok(withoutAnAsking, "the script does not stop without an asking");
  const { page, approval } = await device.pageThatWaits();
  const start = Date.now();
  const first = await runningScript();
  assert.equal(first?.attached, false);
  while (Date.now() - start < plain(timeOfAWait)) {
    const now = await runningScript();
    assert.equal(now?.targetId, first.targetId, `${Date.now() - start} ms`);
    await sleep(milliseconds.of(oneSecond));
  }
  const waited = Math.round((Date.now() - start) / oneSecond);
  assert.equal((await boxOf(page))?.text, theApprovalWaits);
  await device.gives(approval);
  await untilTheFormHolds(page, given.username, given.password);
  await page.close();
  mac.closesItsKeys();
  const afterTheAsking = await secondsUntilTheScriptStops(restOfTheReason());
  log(
    `디버거 없이 물음이 없는 백그라운드는 ${withoutAnAsking} 만에 멈추고, 물음이 ${waited}초를 기다리는 동안은 이어져 승인이 폼을 채움. 물음이 끝난 뒤 멈추기까지: ${afterTheAsking ?? "지켜보는 동안 멈추지 않음"}`,
  );
  await sleep(restOfTheReason());
  const box = await boxOf(unread.page);
  assert.equal(box?.text, theApprovalIsRefused);
  assert.equal(box.button, "닫기");
  const shown = Math.round((Date.now() - refused) / oneSecond);
  await unread.page.goto(`${shop.origin}/login`);
  await untilTheIconSays(unread.page, titleThatAsks);
  await sleep(milliseconds.of(oneSecond));
  assert.equal(await boxOf(unread.page), null);
  await unread.page.close();
  log(
    `아무도 누르지 않은 상자는 ${shown}초 뒤에도 끝난 이유를 보이고, 같은 출처의 다음 로그인 화면에는 상자가 없음`,
  );
}

async function endsWithTheConnection(device: Asked) {
  const { page, approval } = await device.pageThatWaits();
  device.endsTheMacOf(approval);
  await untilTheBoxSays(page, theConnectionEnded);
  assert.equal(popupIsOpen(), false);
  await page.reload();
  await untilTheIconSays(page, titleThatOpens);
  await pressTheIcon(page);
  await waitUntil("the popup is open", popupIsOpen);
  await page.close();
  log(
    "Mac 의 연결을 끊으면 상자가 그렇다고 하고, 다시 읽은 페이지의 아이콘은 잠금 해제로 돌아감",
  );
}

chromium.prepare();
mac.build();
mac.answersTheBrowserOf(chromium.folderOfTheHosts);
try {
  await shop.listen();
  await mail.listen();
  await chromium.hold([loginOf("M 의 본점", `${shop.origin}/admin`, own)]);
  await chromium.start();
  await chromium.connect();
  await chromium.listenToTheConsole();
  chromium.server.isAway = false;
  await connectsTheCommands();
  const device = new Asked(
    new DeviceThatApproves(await chromium.server.accountOfTheDevice()),
  );
  await asksNothingAfterAPressOfAScript();
  await fillsAfterAnApproval(device);
  await leavesTheNameThatWasTyped(device);
  await goesOnOverThePagesOfItsOrigin(device);
  await isWithdrawnInItsTabAlone(device);
  await endsWithItsPage(device);
  await showsNoBoxOfAnAskingThatEnded(device);
  await worksWithTheKeyboard(device);
  await fitsANarrowPage(device);
  await saysThatThereIsNothingToFill(device);
  await saysWhyItEnded(device);
  await endsWhenTheVaultOpens(device);
  await keepsTheScriptAwakeWhileItWaits(device);
  await endsWithTheConnection(device);
  assert.deepEqual(
    chromium.errors.filter((error) => !error.startsWith("chrome://settings")),
    [],
  );
  console.log(`\n통과: ${step}개 단계`);
} catch (error) {
  console.error({
    asked: asked()
      .slice(-20)
      .map(({ method, path: at }) => [method, at]),
    errors: chromium.errors,
    console: chromium.linesOfTheConsole,
    icons: await Promise.all(
      (await chromium.browser.pages()).map(async (page) => [
        page.url(),
        await iconsOf(page).catch(() => []),
        await boxOf(page).catch(() => null),
      ]),
    ),
  });
  throw error;
} finally {
  await chromium.end();
  mac.remove();
  await chromium.remove();
  shop.close();
  mail.close();
}
