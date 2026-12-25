import assert from "node:assert/strict";
import path from "node:path";

import type { Entry } from "chrome-vault/src/vault";
import { askingMacOf, keyAsked } from "chrome-vault/test/asking-mac";
import {
  ChangingBrowser,
  pixelsOfAPage,
  shows,
  sleep,
  waitUntil,
} from "chrome-vault/test/e2e/changing-browser";
import type { ApprovalOfTheFake } from "chrome-vault/test/fake-approvals";
import { answerWithoutALogin } from "chrome-vault/test/fixtures-of-a-login";
import {
  absent,
  loginOf,
  loginsOfTheVault,
  mail,
  ofTheMail,
  ofTheShop,
  ofTheWork,
  shop,
} from "chrome-vault/test/logins-of-a-device";
import { keyOf, keysOfTheVault } from "chrome-vault/test/popup-of-a-device";
import { isWrittenIn } from "chrome-vault/test/texts-in-clear";
import { milliseconds } from "code-checks/values/time";
import type { Page } from "puppeteer-core";

const folderOfTheScreens = process.env.SHOTS_DIR;
const lineOfTheApprovals = "GET /api/approvals";
const lockAlarm = "auto-lock";
const oneSecond = 1000;
const nameOfTheMac = "작업실 맥";
const theRequestIsOver = "이미 끝난 요청이에요";
const pathOfTheApprovals = /^\/api\/(?:approvals|asking-devices)(?:\/|$)/u;

const store = keyOf("store", "value of store", {
  scheme: "sigv4",
  username: "AKIDEXAMPLE",
});
const login = {
  id: "00000000-0000-4000-8000-00000000000a",
  title: "메일",
  url: "https://mail.example.com",
  username: "alice@example.com",
  password: "S3cret!pw",
  notes: "",
} satisfies Entry;
const loginsWithLongNames = ["one", "two"].map((name) =>
  loginOf(`${"긴 이름의 계정 ".repeat(6)}${name}`, "https://long.example", {
    username: `${"a-long-user-name".repeat(5)}@${name}.example` as const,
  }),
);
const mostTabs = 8;
const heightOfARow = 24;

const chromium = new ChangingBrowser();
const requestsOfThePopup = new Array<string>();

let step = 0;
const log = (told: string) => {
  step += 1;
  console.log(`  ${String(step).padStart(2)}. ${told}`);
};

const asked = () => chromium.server.fakeOfNow().asked;

const countOf = (method: string, at: RegExp) =>
  asked().filter((each) => each.method === method && at.test(each.path)).length;

const answersSent = () => countOf("PUT", /^\/api\/approvals\//u);

const requestsForTheApprovals = () =>
  asked().filter(
    ({ method, path: at }) => `${method} ${at}` === lineOfTheApprovals,
  ).length;

async function textOfTheIcon() {
  const script = await chromium.script();
  return script.evaluate(() => chrome.action.getBadgeText({}));
}

const untilTheIconSays = (text: string) =>
  waitUntil(
    `the icon says "${text}"`,
    async () => (await textOfTheIcon()) === text,
    40 * oneSecond,
  );

async function timeOfTheLock() {
  const script = await chromium.script();
  return script.evaluate(
    async (name: string) =>
      (await chrome.alarms.get(name))?.scheduledTime ?? null,
    lockAlarm,
  );
}

async function isOpen() {
  const script = await chromium.script();
  return script.evaluate(
    async () => "dek" in (await chrome.storage.session.get("dek")),
  );
}

const untilTheVaultIsLocked = () =>
  waitUntil(
    "the vault is locked",
    async () => !(await isOpen()),
    70 * oneSecond,
  );

async function lockAfterAMinute() {
  const script = await chromium.script();
  await script.evaluate(() =>
    chrome.storage.local.set({ settings: { autoLockMinutes: 1 } }),
  );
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

async function openedPopup(tab: Page) {
  const popup = await chromium.popupOver(tab);
  popup.on("request", (request) => requestsOfThePopup.push(request.url()));
  await popup.waitForSelector("#screen-list:not([hidden])");
  return popup;
}

const cardThatSays = (approval: ApprovalOfTheFake) =>
  `.approval[aria-labelledby="approval-${approval.id}"]` as const;

const untilTheCardIsThere = (popup: Page, approval: ApprovalOfTheFake) =>
  shows(
    popup,
    (at: string) => document.querySelector(at) !== null,
    cardThatSays(approval),
  );

const untilTheCardSays = (
  popup: Page,
  approval: ApprovalOfTheFake,
  sentence: string,
) =>
  shows(
    popup,
    (at: string, text: string) =>
      document.querySelector(`${at} .msg`)?.textContent === text,
    cardThatSays(approval),
    sentence,
  );

const buttonsOf = (popup: Page, approval: ApprovalOfTheFake) =>
  popup.$$eval(`${cardThatSays(approval)} button`, (buttons) =>
    buttons
      .filter((button) => button.checkVisibility())
      .map((button) => button.textContent ?? ""),
  );

async function centerOfTheButton(
  popup: Page,
  approval: ApprovalOfTheFake,
  text: string,
) {
  for (const button of await popup.$$(`${cardThatSays(approval)} button`))
    if ((await button.evaluate((each) => each.textContent)) === text) {
      const box = await button.boundingBox();
      if (box)
        return { x: box.x + box.width / 2, y: box.y + box.height / 2, button };
    }
  throw new Error(`the card has no ${text}`);
}

async function press(popup: Page, approval: ApprovalOfTheFake, text: string) {
  const { button } = await centerOfTheButton(popup, approval, text);
  await waitUntil(`${text} takes a press`, () =>
    button.evaluate((each) => each.getAttribute("aria-disabled") === "false"),
  );
  await button.click();
}

const focused = (popup: Page) =>
  popup.evaluate(() => document.activeElement?.id ?? "");

async function keepTheScreen(popup: Page, name: string) {
  if (folderOfTheScreens)
    await popup.screenshot({
      path: path.join(folderOfTheScreens, `approvals-${name}.png`),
    });
}

async function asksEveryHalfMinuteAndShowsTheNumber(
  asks: () => ApprovalOfTheFake,
) {
  const before = requestsForTheApprovals();
  const start = Date.now();
  const timesOfTheRequests = [start];
  await chromium.unlockWithoutAPage();
  const askedAt = start + 40 * oneSecond;
  let approval: ApprovalOfTheFake | undefined;
  let shownAt: Date | undefined;
  while (Date.now() < start + 135 * oneSecond) {
    while (requestsForTheApprovals() - before >= timesOfTheRequests.length)
      timesOfTheRequests.push(Date.now());
    if (approval === undefined && Date.now() > askedAt) {
      assert.equal(await textOfTheIcon(), "");
      approval = asks();
    }
    if (approval && shownAt === undefined && (await textOfTheIcon()) === "1")
      shownAt = new Date();
    await sleep(milliseconds.of(100));
  }
  assert.ok(approval);
  assert.ok(shownAt);
  const icon = shownAt.getTime() - askedAt;
  assert.ok(icon < 35 * oneSecond, `${icon} ms`);
  const [first, ...further] = timesOfTheRequests
    .slice(1)
    .map((time, at) => time - (timesOfTheRequests[at] ?? 0));
  const told = [first, ...further].join(", ");
  assert.ok(first !== undefined && first < 5 * oneSecond, told);
  assert.equal(further.length, 4, told);
  assert.ok(
    further.every(
      (between) => between >= 25 * oneSecond && between <= 35 * oneSecond,
    ),
    told,
  );
  log(
    `잠금을 풀면 한 번, 그 뒤 135초 동안 네 번 물음(사이의 ms: ${told}). 아이콘은 ${icon} ms 만에 1 을 보임`,
  );
  return approval;
}

async function answersNothingAtTheOpening(
  tab: Page,
  approval: ApprovalOfTheFake,
) {
  const popup = await openedPopup(tab);
  await popup.keyboard.press("Enter");
  await untilTheCardIsThere(popup, approval);
  await popup.keyboard.press("Enter");
  assert.equal(await focused(popup), "search");
  await sleep(milliseconds.of(1500));
  await popup.keyboard.press("Enter");
  await sleep(milliseconds.of(500));
  assert.equal(answersSent(), 0);
  assert.deepEqual(await buttonsOf(popup, approval), [
    "승인",
    "거절",
    "명령 연결 끊기",
  ]);
  await keepTheScreen(popup, "one");
  log(
    "팝업을 열자마자, 카드가 뜬 뒤, 버튼이 눌리는 뒤에 Enter: 답이 가지 않음",
  );
  return popup;
}

async function keepsTheFocusOfTheField(
  popup: Page,
  shown: ApprovalOfTheFake,
  asks: { given: () => ApprovalOfTheFake; missing: () => ApprovalOfTheFake },
) {
  shown.state = "refused";
  await untilTheCardSays(popup, shown, theRequestIsOver);
  await popup.type("#search", "f");
  const given = asks.given();
  await untilTheCardIsThere(popup, given);
  await popup.keyboard.type("i");
  await popup.keyboard.press("Enter");
  const missing = asks.missing();
  await untilTheCardIsThere(popup, missing);
  await popup.keyboard.type("r");
  await popup.keyboard.press("Enter");
  assert.deepEqual(await buttonsOf(popup, missing), [
    "이유 보내기",
    "거절",
    "명령 연결 끊기",
  ]);
  await keepTheScreen(popup, "three");
  given.state = "refused";
  await untilTheCardSays(popup, given, theRequestIsOver);
  await popup.keyboard.type("st");
  await popup.keyboard.press("Enter");
  assert.equal(await focused(popup), "search");
  assert.equal(
    await popup.$eval("#search", (field) =>
      field instanceof HTMLInputElement ? field.value : "",
    ),
    "first",
  );
  await sleep(milliseconds.of(500));
  assert.equal(answersSent(), 0);
  missing.state = "refused";
  await popup.close();
  log(
    "검색 중에 카드 둘이 나타나고 하나가 끝나도 입력란이 포커스를 지키고, Enter 가 답하지 않음",
  );
}

async function takesNoPressWhereAnEntryStood(
  tab: Page,
  asks: () => ApprovalOfTheFake,
) {
  const popup = await openedPopup(tab);
  const before = await popup.$$eval(".entry", (entries) =>
    entries.map((entry) => {
      const { left, right, top, bottom } = entry.getBoundingClientRect();
      return { left, right, top, bottom };
    }),
  );
  await popup.evaluate(() => {
    const place = document.querySelector("#approvals");
    if (place === null) throw new Error("no place for the cards");
    new MutationObserver(() => {
      document.body.dataset.appearedAt ??= String(performance.now());
    }).observe(place, { childList: true });
    document.addEventListener(
      "pointerdown",
      () => {
        document.body.dataset.pressedAt ??= String(performance.now());
      },
      true,
    );
  });
  const approval = asks();
  await untilTheCardIsThere(popup, approval);
  const { x, y } = await centerOfTheButton(popup, approval, "승인");
  await popup.mouse.click(x, y);
  const timeOfThePress = await popup.$eval(
    "body",
    ({ dataset }) => Number(dataset.pressedAt) - Number(dataset.appearedAt),
  );
  assert.ok(timeOfThePress < oneSecond, `${timeOfThePress} ms`);
  assert.ok(
    before.some(
      ({ left, right, top, bottom }) =>
        x > left && x < right && y > top && y < bottom,
    ),
    "no entry stood there",
  );
  await sleep(milliseconds.of(2000));
  assert.equal(answersSent(), 0);
  await popup.mouse.click(x, y);
  await untilTheCardSays(popup, approval, "승인했어요");
  assert.equal(answersSent(), 1);
  await keepTheScreen(popup, "approved");
  log(
    `항목이 있던 자리에 나타난 승인: ${Math.round(timeOfThePress)} ms 뒤의 누름은 보내지 않고, 2초 뒤의 누름은 승인함`,
  );
  return { popup, approval };
}

async function sendsFromTheBackgroundAlone(
  tab: Page,
  asks: { ended: () => ApprovalOfTheFake },
) {
  const popup = await openedPopup(tab);
  const ended = asks.ended();
  await untilTheCardIsThere(popup, ended);
  await press(popup, ended, "명령 연결 끊기");
  await shows(popup, () => document.querySelector("dialog")?.open === true);
  await keepTheScreen(popup, "question");
  for (const button of await popup.$$("dialog button"))
    if ((await button.evaluate((each) => each.textContent)) === "연결 끊기")
      await button.click();
  await untilTheCardSays(
    popup,
    ended,
    `${nameOfTheMac}의 명령 연결을 끊었어요`,
  );
  assert.deepEqual(await buttonsOf(popup, ended), []);
  assert.equal(countOf("POST", /^\/api\/asking-devices\/[^/]+\/end$/u), 1);
  assert.equal(countOf("PUT", pathOfTheApprovals), 1);
  assert.deepEqual(
    requestsOfThePopup.filter((address) => address.startsWith("http")),
    [],
  );
  await popup.close();
  log(
    "카드에서 Mac 의 연결을 끊음. 승인과 끊기의 요청은 모두 백그라운드에서 나가고 팝업은 서버를 부르지 않음",
  );
}

async function showsTheAccessKeyIdOfAKey(tab: Page) {
  const popup = await chromium.editOver(tab, store.id);
  const username = await popup.$eval("#edit-username", (field) =>
    field instanceof HTMLInputElement
      ? { value: field.value, readOnly: field.readOnly }
      : null,
  );
  assert.deepEqual(username, { value: store.username, readOnly: true });
  await popup.close();
  log("서명하는 키의 편집 화면에 access key id 가 보임");
}

const loginsOf = (popup: Page, approval: ApprovalOfTheFake) =>
  popup.$$eval(`${cardThatSays(approval)} .approval-login`, (rows) =>
    rows
      .filter((row) => row.checkVisibility())
      .map((row) => {
        const control = row.querySelector("input");
        return {
          name: row.querySelector("strong")?.textContent ?? "",
          isPicked: control?.checked === true,
          hasTheFocus: control !== null && control === document.activeElement,
          canBePicked: control?.checkVisibility() === true,
        };
      }),
  );

const whatHasTheFocus = (popup: Page) =>
  popup.evaluate(() => {
    const focusedNow = document.activeElement;
    return focusedNow instanceof HTMLInputElement && focusedNow.type === "radio"
      ? "a login"
      : (focusedNow?.textContent ?? "");
  });

async function goByTabTo(popup: Page, place: string) {
  for (let presses = 0; presses < mostTabs; presses += 1) {
    await popup.keyboard.press("Tab");
    if ((await whatHasTheFocus(popup)) === place) return;
  }
  throw new Error(`the Tab key does not reach ${place}`);
}

const untilAPickIsTaken = (popup: Page, approval: ApprovalOfTheFake) =>
  shows(
    popup,
    (at: string) =>
      document.querySelector(`${at} input[aria-disabled="false"]`) !== null,
    cardThatSays(approval),
  );

async function picksALoginWithTheKeyboard(
  tab: Page,
  asks: () => ApprovalOfTheFake,
) {
  const approval = asks();
  const popup = await openedPopup(tab);
  await untilTheCardIsThere(popup, approval);
  await untilAPickIsTaken(popup, approval);
  assert.equal(await focused(popup), "search");
  const listed = await loginsOf(popup, approval);
  assert.deepEqual(listed, [
    {
      name: "메일",
      isPicked: false,
      hasTheFocus: false,
      canBePicked: true,
    },
    {
      name: "업무 메일",
      isPicked: false,
      hasTheFocus: false,
      canBePicked: true,
    },
  ]);
  const titles = await popup.$$eval(".entry-title", (rows) =>
    rows.map((row) => row.textContent),
  );
  assert.ok(titles.indexOf("메일") < titles.indexOf("업무 메일"));
  await keepTheScreen(popup, "two-logins");

  await goByTabTo(popup, "a login");
  assert.equal((await loginsOf(popup, approval))[0]?.hasTheFocus, true);
  await chromium.hold(
    (await chromium.entries()).map((entry) =>
      entry.id === ofTheWork.id ? { ...entry, title: "가 메일" } : entry,
    ),
  );
  chromium.server.isAway = false;
  await waitUntil(
    "the other login stands above",
    async () => (await loginsOf(popup, approval))[0]?.name === "가 메일",
  );
  assert.deepEqual(
    (await loginsOf(popup, approval)).map(({ name, hasTheFocus }) => [
      name,
      hasTheFocus,
    ]),
    [
      ["가 메일", false],
      ["메일", true],
    ],
  );
  await untilAPickIsTaken(popup, approval);
  await popup.keyboard.press("Space");
  assert.deepEqual(
    (await loginsOf(popup, approval)).map(({ isPicked }) => isPicked),
    [false, true],
  );
  await keepTheScreen(popup, "picked");
  await goByTabTo(popup, "승인");
  await popup.keyboard.press("Enter");
  await untilTheCardSays(popup, approval, "승인했어요");
  await popup.close();
  log(
    "로그인 둘의 카드: 열 때 포커스를 가져가지 않고, Tab 으로 간 계정은 다른 계정이 위로 옮겨도 포커스를 지키고, Space 로 고르고 Tab 과 Enter 로 승인함",
  );
  return approval;
}

async function answersWithOneLoginAndWithNone(
  tab: Page,
  asks: { one: () => ApprovalOfTheFake; none: () => ApprovalOfTheFake },
) {
  const one = asks.one();
  const none = asks.none();
  const popup = await openedPopup(tab);
  await untilTheCardIsThere(popup, none);
  assert.deepEqual(await loginsOf(popup, one), [
    {
      name: ofTheShop.title,
      isPicked: false,
      hasTheFocus: false,
      canBePicked: false,
    },
  ]);
  assert.deepEqual(await loginsOf(popup, none), []);
  assert.deepEqual(await buttonsOf(popup, none), [
    "이유 보내기",
    "거절",
    "명령 연결 끊기",
  ]);
  await keepTheScreen(popup, "one-login-and-none");
  await press(popup, one, "승인");
  await untilTheCardSays(popup, one, "승인했어요");
  await press(popup, none, "이유 보내기");
  await untilTheCardSays(popup, none, "이유를 보냈어요");
  await popup.close();
  log(
    "로그인 하나의 카드는 고르지 않고 승인하고, 계정이 없는 사이트의 카드는 이유를 보냄",
  );
  return { one, none };
}

async function fitsNarrowPopups(tab: Page, asks: () => ApprovalOfTheFake) {
  const approval = asks();
  for (const width of [360, 320]) {
    const popup = await chromium.popupInATabBeside(
      tab,
      pixelsOfAPage.of(width),
    );
    await untilTheCardIsThere(popup, approval);
    const measured = await popup.$eval(cardThatSays(approval), (card) => ({
      isWider:
        document.documentElement.scrollWidth >
          document.documentElement.clientWidth ||
        [card, ...card.querySelectorAll("*")].some(
          (part) =>
            part.getBoundingClientRect().right >
            card.getBoundingClientRect().right,
        ),
      heights: [...card.querySelectorAll(".approval-login")].map(
        (row) => row.getBoundingClientRect().height,
      ),
    }));
    await keepTheScreen(popup, `long-names-at-${width}`);
    assert.equal(measured.isWider, false, `${width}`);
    assert.equal(measured.heights.length, 2);
    assert.ok(measured.heights.every((height) => height >= heightOfARow));
    await popup.close();
  }
  approval.state = "refused";
  log("긴 호스트와 긴 아이디의 카드가 360 과 320 에서 옆으로 넘치지 않음");
}

async function locksWhileAnApprovalWaits(
  tab: Page,
  asks: () => ApprovalOfTheFake,
) {
  const answersBefore = answersSent();
  await lockAfterAMinute();
  const popup = await openedPopup(tab);
  await popup.close();
  const approval = asks();
  const planned = await timeOfTheLock();
  const before = requestsForTheApprovals();
  await untilTheIconSays("1");
  assert.equal(await timeOfTheLock(), planned);
  await untilTheVaultIsLocked();
  assert.ok(requestsForTheApprovals() > before);
  await untilTheIconSays("");

  await chromium.unlock("about:blank");
  const stays = await openedPopup(tab);
  await untilTheCardIsThere(stays, approval);
  const plannedWithAPopup = await timeOfTheLock();
  const asksBefore = requestsForTheApprovals();
  await sleep(milliseconds.of(20 * oneSecond));
  assert.ok(requestsForTheApprovals() - asksBefore >= 3);
  assert.equal(await timeOfTheLock(), plannedWithAPopup);
  await untilTheVaultIsLocked();
  await shows(stays, () => document.querySelector(".approval") === null);
  await untilTheIconSays("");
  assert.equal(answersSent(), answersBefore);
  await stays.close();
  log(
    "승인이 기다리는 동안 팝업이 닫혀 있어도 열려 있어도 1분 뒤에 잠기고, 잠긴 뒤에는 아이콘에 수가 없음",
  );
  return approval;
}

async function staysOpenAfterAPress(tab: Page, approval: ApprovalOfTheFake) {
  await chromium.unlock("about:blank");
  const popup = await openedPopup(tab);
  await untilTheCardIsThere(popup, approval);
  await sleep(milliseconds.of(45 * oneSecond));
  await press(popup, approval, "거절");
  const pressedAt = Date.now();
  await untilTheCardSays(popup, approval, "거절했어요");
  while (Date.now() - pressedAt < 48 * oneSecond) {
    assert.equal(await isOpen(), true);
    await sleep(milliseconds.of(oneSecond));
  }
  await untilTheVaultIsLocked();
  assert.ok(Date.now() - pressedAt < 70 * oneSecond);
  assert.equal(approval.state, "refused");
  await popup.close();
  log("마지막 사용 45초 뒤의 거절: 누른 뒤 48초에도 열려 있고, 1분 뒤에 잠김");
}

chromium.prepare();
try {
  await chromium.hold([
    ...keysOfTheVault(),
    store,
    login,
    ...loginsOfTheVault,
    ...loginsWithLongNames,
  ]);
  await chromium.start();
  await chromium.connect();
  chromium.server.isAway = false;
  const account = await chromium.server.accountOfTheDevice();
  const mac = await askingMacOf(account, nameOfTheMac);
  const another = await askingMacOf(account, "집 맥");
  const production = keyAsked("records", "production");
  const tab = await chromium.pageAt("about:blank");

  const waiting = await asksEveryHalfMinuteAndShowsTheNumber(() =>
    mac.asksFor("first", production),
  );
  const popup = await answersNothingAtTheOpening(tab, waiting);
  await keepsTheFocusOfTheField(popup, waiting, {
    given: () => another.asksFor("first"),
    missing: () => mac.asksFor("first", "absent"),
  });
  const approved = await takesNoPressWhereAnEntryStood(tab, () =>
    another.asksFor("first", production),
  );
  assert.deepEqual(
    another
      .keysGivenTo(approved.approval)
      .map(({ name, password }) => [name, password]),
    [
      ["first", "value of first"],
      ["records", "value of records"],
    ],
  );
  await approved.popup.close();
  const storages = await textsOfTheStorages();
  for (const text of [nameOfTheMac, "집 맥", "claude", "value of first"])
    assert.equal(isWrittenIn(storages, text), false, text);
  await sendsFromTheBackgroundAlone(tab, {
    ended: () => mac.asksFor("second"),
  });
  await showsTheAccessKeyIdOfAKey(tab);
  const picked = await picksALoginWithTheKeyboard(tab, () =>
    another.asksForALogin(mail),
  );
  assert.equal(another.loginGivenTo(picked)["password"], ofTheMail.password);
  const { one, none } = await answersWithOneLoginAndWithNone(tab, {
    one: () => another.asksForALogin(shop),
    none: () => another.asksForALogin(absent),
  });
  assert.equal(another.loginGivenTo(one)["password"], ofTheShop.password);
  assert.deepEqual(JSON.parse(another.textGivenTo(none)), answerWithoutALogin);
  await fitsNarrowPopups(tab, () =>
    another.asksForALogin(
      `https://${"a-long-name-of-a-host.".repeat(4)}long.example`,
    ),
  );
  const left = await locksWhileAnApprovalWaits(tab, () =>
    another.asksFor("second"),
  );
  await staysOpenAfterAPress(tab, left);
  assert.deepEqual(chromium.errors, []);
  console.log(`\n통과: ${step}개 단계`);
} catch (error) {
  console.error({
    asked: asked().map(({ method, path: at }) => [method, at]),
    errors: chromium.errors,
  });
  throw error;
} finally {
  await chromium.remove();
}
