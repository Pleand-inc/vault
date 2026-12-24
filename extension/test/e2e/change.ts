import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";

import { actInAPage } from "chrome-vault/src/act-in-a-page";
import type { ActInAPage } from "chrome-vault/src/act-in-a-page";
import {
  failureIn,
  passwordBeingSetIn,
  passwordsStillKeptIn,
} from "chrome-vault/src/fields-of-a-change";
import {
  tab as numberOfATab,
  step as stepOfAChange,
} from "chrome-vault/src/kinds-of-numbers";
import type { Step, Tab } from "chrome-vault/src/kinds-of-numbers";
import type { Entry } from "chrome-vault/src/vault";
import { timeAgo } from "chrome-vault/test/changing-devices";
import type { TimeAgo } from "chrome-vault/test/changing-devices";
import {
  ChangingBrowser,
  longestWaitForAStep,
  pixelsOfAPage,
  shows,
  sleep,
  waitUntil,
} from "chrome-vault/test/e2e/changing-browser";
import {
  ChangingSite,
  changeButton,
  otherHostOfTheTests,
  inAFrame,
  pageThatGoesHome,
  passwordField,
  passwordForm,
  passwordPageThatCutsAtOnce,
  passwordPageThatCutsLater,
  passwordPageThatIsLate,
  passwordPageWhoseEndGoesAway,
  signInForm,
  signInThatOpens,
  siteOfTheTests,
} from "chrome-vault/test/e2e/changing-site";
import { recipeOfTheTestSite } from "chrome-vault/test/recipes-of-the-tests";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";
import type { Page } from "puppeteer-core";

const oneMinute = 60_000;
const oneDay = 24 * 60 * oneMinute;
const folderOfTheScreens = process.env.SHOTS_DIR;
const textOfTheEnd = "비밀번호를 바꿨어요";
const unsure = "new-secret-2";
const idOfX = randomUUID();

const site = new ChangingSite();
const chromium = new ChangingBrowser();

let step = 0;
const log = (told: string) => {
  step += 1;
  console.log(`  ${String(step).padStart(2)}. ${told}`);
};

const ago = (length: TimeAgo) =>
  new Date(Date.now() - plain(length)).toISOString();

const loginOf = (fields: Partial<Entry> = {}) =>
  ({
    id: idOfX,
    title: "시험 사이트",
    url: siteOfTheTests,
    username: "alice@example.com",
    password: "old-secret-1",
    notes: "",
    change: { recipe: "test-site", days: 30 },
    passwordChangedAt: ago(timeAgo.of(31 * oneDay)),
    ...fields,
  }) satisfies Entry;

const beingSetFor = (length: TimeAgo) => ({
  passwordBeingSet: { password: unsure, since: ago(length) },
});

interface RunOfAChange {
  login?: Entry;
  prepare?: () => void;
  during?: () => Promise<unknown>;
}

async function untilTheChangeEnded() {
  await waitUntil(
    "the tab of the change is closed",
    async () => (await chromium.numbersOfTheTabs()).length === 0,
    longestWaitForAStep,
  );
  await sleep(milliseconds.of(300));
}

async function change({ login = loginOf(), prepare, during }: RunOfAChange) {
  site.begin();
  prepare?.();
  await chromium.hold([login]);
  const tabsBefore = await chromium.tabs();
  await chromium.alarm();
  await waitUntil(
    "a tab of a change",
    async () => (await chromium.numbersOfTheTabs()).length === 1,
  );
  await during?.();
  await untilTheChangeEnded();
  assert.deepEqual(await chromium.tabs(), tabsBefore);
  return chromium.login(login.id);
}

async function skipTheStep() {
  await waitUntil("the page of the new password", () =>
    site.hasAsked("GET /password"),
  );
  await chromium.skipTheStepThatWaits();
}

function assertThatNothingWasSent(login: Entry, failedStep: Step) {
  assert.equal(login.password, "old-secret-1");
  assert.equal("passwordBeingSet" in login, false);
  assert.equal(failureIn(login)?.step, failedStep);
  assert.deepEqual(site.newPasswords, []);
  assert.equal(site.hasClicked("change"), false);
}

function assertThatItWasTaken(login: Entry) {
  assert.equal(login.password, site.givenPassword());
  assert.equal(site.newPasswords.length, 1);
  assert.equal("passwordBeingSet" in login, false);
  assert.equal("changeFailure" in login, false);
  assert.deepEqual(
    passwordsStillKeptIn(login, new Date()).map(({ password }) => password),
    ["old-secret-1"],
  );
}

function assertThatItWasCut(login: Entry) {
  assert.equal(login.password, "old-secret-1");
  assert.ok(login.passwordBeingSet);
  assert.equal("changeFailure" in login, false);
}

const answerThePasswordPageWith = (body: string) => () =>
  site.answers.set("GET /password", { body });

async function changesInATabOfItsOwn() {
  const script = await chromium.script();
  assert.equal(
    await script.evaluate(
      async () =>
        (await chrome.alarms.get("change-passwords"))?.periodInMinutes,
    ),
    10,
  );
  const lockAlarm = () =>
    script.evaluate(
      async () => (await chrome.alarms.get("auto-lock"))?.scheduledTime,
    );
  const timeOfTheLock = await lockAlarm();
  assert.ok(timeOfTheLock);
  const person = await chromium.pageAt(`${siteOfTheTests}/elsewhere`);
  await person.evaluate(() => {
    document.body.innerHTML = '<input id="typed">';
  });
  await person.focus("#typed");

  const login = await change({
    during: () => person.keyboard.type("written meanwhile", { delay: 40 }),
  });

  assertThatItWasTaken(login);
  assert.deepEqual(
    await person.evaluate(() => ({
      typed: document.querySelector<HTMLInputElement>("#typed")?.value,
      focus: document.activeElement?.id,
      isShown: document.visibilityState,
    })),
    { typed: "written meanwhile", focus: "typed", isShown: "visible" },
  );
  for (const field of ["user", "password", "new-password", "repeated-password"])
    for (const kind of ["input", "change"])
      assert.ok(
        site.told.some(({ of }) => of === `${kind} ${field}`),
        `${kind} ${field}`,
      );
  assert.equal(await lockAlarm(), timeOfTheLock);
  await person.close();
  log(
    "알람 → 뒤에 열린 탭에서 비밀번호가 바뀌고, 다른 탭에서 쓰던 글과 포커스와 자동 잠금 시각은 그대로",
  );
}

const featuresOfAWindow = "width=300,height=300";

async function openedBy(person: Page, address: string, features = "") {
  const opened = chromium.browser.waitForTarget(
    (target) => target.url() === address,
    { timeout: 5_000 },
  );
  await person.evaluate(
    (at, given) => {
      window.open(at, "", given);
    },
    address,
    features,
  );
  const page = await (await opened).page();
  assert.ok(page);
  return page;
}

async function changeWithAPauseAfterTheSignIn(during: () => Promise<unknown>) {
  const login = await change({
    prepare: () => {
      site.lateAnswers.set("GET /password", sleep(milliseconds.of(8_000)));
    },
    during: async () => {
      await waitUntil("the press of the sign-in", () =>
        site.hasClicked("sign-in"),
      );
      await during();
    },
  });
  assertThatItWasTaken(login);
}

async function leavesATabWhileThePersonIsAtTheSite() {
  const person = await chromium.pageAt(`${siteOfTheTests}/elsewhere`);
  for (const features of ["", featuresOfAWindow])
    await changeWithAPauseAfterTheSignIn(async () => {
      const own = await openedBy(person, `${siteOfTheTests}/own`, features);
      await sleep(milliseconds.of(1_500));
      assert.equal(own.isClosed(), false);
      await own.close();
    });
  await person.close();
  log("사람이 그 사이트를 보는 동안 열린 그 사이트의 탭과 창은 그대로");
}

async function leavesTheTabsThatAreNotOfTheChange() {
  const person = await chromium.pageAt(`${otherHostOfTheTests}/elsewhere`);
  await changeWithAPauseAfterTheSignIn(async () => {
    const ofAnotherSite = await openedBy(person, `${otherHostOfTheTests}/own`);
    await sleep(milliseconds.of(2_000));
    const later = await openedBy(person, `${siteOfTheTests}/own`);
    await sleep(milliseconds.of(1_500));
    assert.equal(ofAnotherSite.isClosed(), false);
    assert.equal(later.isClosed(), false);
    await later.close();
    await ofAnotherSite.close();
  });
  await person.close();
  log("누른 때 열린 다른 사이트의 탭과, 2초 뒤에 열린 그 사이트의 탭은 그대로");
}

async function closesWhatTheTabOpens() {
  const person = await chromium.pageAt(`${otherHostOfTheTests}/elsewhere`);
  for (const [what, body] of Object.entries(signInThatOpens)) {
    const tabsOfThePerson = await chromium.tabs();
    const login = await change({
      prepare: () => {
        site.answers.set("GET /sign-in", { body });
        site.holdBack("GET /home");
      },
      during: async () => {
        await waitUntil(`the press opens ${what}`, () =>
          site.hasAsked("GET /beside"),
        );
        await waitUntil(
          `${what} is closed while the change waits`,
          async () => {
            const ofTheChange = await chromium.numbersOfTheTabs();
            return isDeepStrictEqual(
              (await chromium.tabs()).filter(
                ({ id }) => !ofTheChange.some((tab) => plain(tab) === id),
              ),
              tabsOfThePerson,
            );
          },
        );
        assert.equal((await chromium.numbersOfTheTabs()).length, 1);
        site.letTheAnswersCome();
      },
    });
    assertThatItWasTaken(login);
    assert.equal(
      await person.evaluate(() => document.visibilityState),
      "visible",
      what,
    );
  }
  await person.close();
  log(
    "바꾸는 탭이 연 탭과 창은 다음 걸음이 기다리는 동안 닫히고, 사람의 탭이 다시 앞에 있음",
  );
}

async function waitsForAPageThatIsLate() {
  const throughAnotherHost = await change({
    prepare: () => {
      site.answers.set("POST /sign-in", {
        to: `${otherHostOfTheTests}/way` as const,
      });
      site.answers.set("GET /way", {
        body: pageThatGoesHome,
      });
    },
  });
  assertThatItWasTaken(throughAnotherHost);
  assert.deepEqual(site.valuesAt("127.0.0.1:47318"), []);

  for (const [what, body] of Object.entries(passwordPageThatIsLate)) {
    const login = await change({ prepare: answerThePasswordPageWith(body) });
    assertThatItWasTaken(login);
    assert.ok(site.hasClicked("change"), what);
  }

  const goesAway = await change({
    prepare: answerThePasswordPageWith(
      passwordPageWhoseEndGoesAway(textOfTheEnd),
    ),
    during: async () => {
      await waitUntil("both fields are filled", () =>
        site.told.some(({ of }) => of === "change repeated-password"),
      );
      await sleep(milliseconds.of(2_500));
      assert.deepEqual(site.newPasswords, []);
    },
  });
  assertThatItWasTaken(goesAway);
  log(
    "다른 호스트를 거쳐 오는 로그인, 늦게 오거나 늦게 켜지는 칸과 버튼, 사라지는 완료 문구를 기다림",
  );
}

const actOnAPageThatWasLeft = (page: Page) =>
  page.evaluate(actInAPage, ["localhost:47318"], {
    kind: "fill",
    field: { selector: "#new-password", value: unsure },
    isAPassword: true,
  } satisfies ActInAPage);

async function givesNothingToAPageOfAnotherHost() {
  const redirected = await change({
    prepare: () => {
      site.answers.set("GET /password", {
        to: `${otherHostOfTheTests}/password-there` as const,
      });
      site.answers.set("GET /password-there", { body: passwordForm() });
    },
    during: skipTheStep,
  });
  assertThatNothingWasSent(redirected, stepOfAChange.of(7));
  assert.deepEqual(site.valuesAt("127.0.0.1:47318"), []);

  const file = path.join(chromium.extension, "recipes.json");
  const recipes = fs.readFileSync(file, "utf8");
  fs.writeFileSync(
    file,
    recipes
      .replaceAll("http://localhost:47318", "https://www.example.com")
      .replaceAll("localhost:47318", "www.example.com"),
  );
  const withoutHttps = await change({
    login: loginOf({ url: "https://www.example.com" }),
    prepare: () => site.answers.set("GET /shown", { body: signInForm() }),
    during: async () => {
      const [id] = await chromium.numbersOfTheTabs();
      const script = await chromium.script();
      await sleep(milliseconds.of(500));
      await script.evaluate(
        async (tab: Tab) => {
          await chrome.tabs.update(Number(tab), {
            url: "http://www.example.com/shown",
          });
        },
        id ?? numberOfATab.of(0),
      );
      await waitUntil("the page over http", () => site.hasAsked("GET /shown"));
      await chromium.skipTheStepThatWaits();
    },
  });
  fs.writeFileSync(file, recipes);
  assertThatNothingWasSent(withoutHttps, stepOfAChange.of(2));
  assert.deepEqual(site.valuesAt("www.example.com"), []);

  site.begin();
  site.answers.set("GET /left", { body: passwordForm() });
  const left = await chromium.pageAt(`${otherHostOfTheTests}/left`);
  assert.equal(await actOnAPageThatWasLeft(left), "waits");
  await sleep(milliseconds.of(200));
  assert.deepEqual(site.valuesAt("127.0.0.1:47318"), []);
  await left.close();
  log(
    "다른 호스트의 페이지, https 가 아닌 페이지, 그 사이 떠난 페이지에는 값을 주지 않고 누르지 않음",
  );
}

async function takesTheOneFieldAndTheOneButton() {
  const fields = {
    "two fields": passwordField + passwordField,
    "a hidden field":
      '<input id="new-password" name="new" type="password" hidden>',
    "a disabled field":
      '<input id="new-password" name="new" type="password" disabled>',
    "a field of text": '<input id="new-password" name="new" type="text">',
    "a field in a frame": inAFrame(passwordField),
  };
  for (const [what, field] of Object.entries(fields)) {
    const login = await change({
      prepare: answerThePasswordPageWith(passwordForm({ field })),
      during: skipTheStep,
    });
    assertThatNothingWasSent(login, stepOfAChange.of(8));
    assert.equal(
      site.told.some(
        ({ path: at, value }) => at === "/password" && value !== "",
      ),
      false,
      what,
    );
  }
  log(
    "칸이 둘이거나 숨겨졌거나 꺼졌거나 글 칸이거나 프레임 안이면 새 비밀번호를 넣지 않음",
  );

  const buttons = {
    "two buttons": changeButton + changeButton,
    "a hidden button": '<button id="change" hidden>바꾸기</button>',
    "a button in a frame": inAFrame(changeButton),
  };
  for (const button of Object.values(buttons))
    assertThatNothingWasSent(
      await change({
        prepare: answerThePasswordPageWith(passwordForm({ button })),
        during: skipTheStep,
      }),
      stepOfAChange.of(10),
    );
  log("버튼이 둘이거나 숨겨졌거나 프레임 안이면 누르지 않음");
}

async function sendsNothingThatThePageChanged() {
  const atOnce = await change({
    prepare: answerThePasswordPageWith(passwordPageThatCutsAtOnce),
  });
  assertThatNothingWasSent(atOnce, stepOfAChange.of(8));

  const later = await change({
    prepare: answerThePasswordPageWith(passwordPageThatCutsLater),
  });
  assertThatNothingWasSent(later, stepOfAChange.of(10));
  log("페이지가 새 비밀번호를 자르면 보내지 않음");
}

async function sendsNothingWhereTheEndIsShown() {
  const file = path.join(chromium.extension, "recipes.json");
  const recipes = fs.readFileSync(file, "utf8");
  const atTheStart = passwordForm({
    more: `<p id="changed">${textOfTheEnd}</p>` as const,
  });
  const byTheText = await change({
    prepare: answerThePasswordPageWith(atTheStart),
    during: skipTheStep,
  });
  assertThatNothingWasSent(byTheText, stepOfAChange.of(10));

  const recipe = recipeOfTheTestSite();
  fs.writeFileSync(
    file,
    JSON.stringify({
      "test-site": {
        ...recipe,
        steps: [...recipe.steps.slice(0, -2), ...recipe.steps.slice(-1)],
      },
    }),
  );
  const byTheSelector = await change({
    prepare: answerThePasswordPageWith(
      passwordForm({ more: '<p id="changed">다른 글</p>' }),
    ),
    during: skipTheStep,
  });
  fs.writeFileSync(file, recipes);
  assertThatNothingWasSent(byTheSelector, stepOfAChange.of(10));
  log("완료를 알리는 글이나 자리가 처음부터 있으면 누르지 않음");
}

const waitingAnswer = { body: "<p>잠시 기다려 주세요</p>" };

const untilItWasSent = () =>
  waitUntil("the new password was sent", () => site.newPasswords.length === 1);

async function leavesBothPasswordsWhereItWasCut() {
  const another = await change({
    prepare: () => site.answers.set("POST /password", waitingAnswer),
    during: async () => {
      await untilItWasSent();
      await chromium.skipTheStepThatWaits();
    },
  });
  assertThatItWasCut(another);
  assert.equal(passwordBeingSetIn(another)?.password, site.givenPassword());

  site.begin();
  site.answers.set("POST /password", waitingAnswer);
  await chromium.hold([loginOf()]);
  await chromium.alarm();
  await untilItWasSent();
  const [closedByThePerson] = await chromium.numbersOfTheTabs();
  const script = await chromium.script();
  await script.evaluate(
    (id: Tab) => chrome.tabs.remove(Number(id)),
    closedByThePerson ?? numberOfATab.of(0),
  );
  await untilTheChangeEnded();
  assertThatItWasCut(await chromium.login(idOfX));
  log("완료 문구가 오지 않거나 탭이 닫히면 두 비밀번호가 다 남음");
}

async function endsWithTheLock() {
  site.begin();
  site.lateAnswers.set("GET /password", sleep(milliseconds.of(4_000)));
  await chromium.hold([loginOf()]);
  const person = await chromium.pageAt(`${siteOfTheTests}/elsewhere`);
  await chromium.alarm();
  await waitUntil("the page of the new password", () =>
    site.hasAsked("GET /password"),
  );
  const asked = site.asked.length;
  const popup = await chromium.popupOver(person);
  await popup.locator("#btn-lock").click();
  await untilTheChangeEnded();
  await sleep(milliseconds.of(4_000));
  assert.equal(site.asked.length, asked);
  await popup.close();
  await person.close();
  assertThatItWasCut(await chromium.login(idOfX));
  await chromium.unlock();
  await chromium.alarm();
  await sleep(milliseconds.of(1_000));
  assert.equal(site.asked.length, asked + 1);
  log("바꾸는 중에 잠그면 더 묻지 않고 탭이 닫히며, 다시 열어도 바꾸지 않음");
}

async function closesATabThatWasLeft() {
  const script = await chromium.script();
  await script.evaluate(() => {
    const remove = chrome.tabs.remove.bind(chrome.tabs);
    Object.assign(chrome.tabs, {
      remove: async () => {
        Object.assign(chrome.tabs, { remove });
        throw new Error("Tabs cannot be edited right now");
      },
    });
  });
  site.begin();
  await chromium.hold([loginOf()]);
  const others = (await chromium.tabs()).map(({ id }) => id);
  await chromium.alarm();
  await waitUntil("the change is taken", async () =>
    Boolean((await chromium.login(idOfX)).passwordKept),
  );
  await sleep(milliseconds.of(500));
  assert.equal((await chromium.tabs()).length, others.length + 1);
  await chromium.alarm();
  await untilTheChangeEnded();
  assert.deepEqual(
    (await chromium.tabs()).map(({ id }) => id),
    others,
  );
  log("Chrome 이 닫지 못한 탭은 다음 알람에 닫힘");
}

async function survivesTheEndOfItsScript() {
  const person = await chromium.pageAt(`${siteOfTheTests}/elsewhere`);
  site.begin();
  site.answers.set("POST /password", waitingAnswer);
  await chromium.hold([loginOf()]);
  const others = (await chromium.tabs()).map(({ id }) => id);
  await chromium.alarm();
  await untilItWasSent();
  await (await chromium.script()).close();
  const popup = await chromium.popupOver(person);
  await untilTheChangeEnded();
  await popup.close();
  await chromium.letTheClockBeMoved();
  assert.deepEqual(
    (await chromium.tabs()).map(({ id }) => id),
    others,
  );
  assertThatItWasCut(await chromium.login(idOfX));
  const asked = site.asked.length;
  await chromium.alarm();
  await sleep(milliseconds.of(1_000));
  assert.equal(site.asked.length, asked);
  await person.close();
  log(
    "백그라운드 스크립트가 멈추면 다시 시작할 때 그 탭만 닫히고, 두 비밀번호가 남고, 새 변경은 시작되지 않음",
  );
}

async function marksOf(popup: Page, id: string) {
  await popup.waitForSelector("#screen-list:not([hidden])");
  return popup.$$eval(`.entry[data-id="${id}"] .entry-marks span`, (marks) =>
    marks.map((mark) => mark.textContent),
  );
}

const textsOf = (popup: Page, selector: string) =>
  popup.$$eval(selector, (shown) =>
    shown.map((each) => each.textContent?.trim() ?? ""),
  );

const valueOf = (page: Page, selector: string) =>
  page.$eval(selector, (field) =>
    field instanceof HTMLInputElement ? field.value : null,
  );

async function asksWhichPasswordTheSiteTakes() {
  site.begin();
  const { change: _change, ...unserved } = loginOf({
    id: "unserved",
    url: "http://127.0.0.1:47318",
    ...beingSetFor(timeAgo.of(20 * oneMinute)),
  });
  const signIn = await chromium.pageAt(`${siteOfTheTests}/sign-in`);
  await chromium.hold([
    loginOf({
      ...beingSetFor(timeAgo.of(20 * oneMinute)),
      passwordToChangeSince: ago(timeAgo.of(oneDay)),
      passwordKept: [
        { password: "older-secret-0", until: ago(timeAgo.of(-10 * oneDay)) },
        {
          password: "kept-secret-9",
          until: ago(timeAgo.of(-20 * oneDay)),
        },
        { password: "gone-secret-8", until: ago(timeAgo.of(oneDay)) },
      ],
    }),
    loginOf({
      id: "being",
      username: "bob@example.com",
      ...beingSetFor(timeAgo.of(5 * oneMinute)),
      passwordKept: [
        { password: "gone-secret-8", until: ago(timeAgo.of(oneDay)) },
      ],
    }),
    loginOf({
      id: "marked",
      username: "carol@example.com",
      passwordToChangeSince: ago(timeAgo.of(oneDay)),
    }),
    loginOf({
      id: "ahead",
      username: "dan@example.com",
      ...beingSetFor(timeAgo.of(-14 * oneMinute)),
    }),
    loginOf({
      id: "further-ahead",
      url: "http://127.0.0.1:47318",
      username: "erin@example.com",
      ...beingSetFor(timeAgo.of(-16 * oneMinute)),
    }),
    unserved,
  ]);
  const list = await chromium.popupOver(signIn);
  assert.deepEqual(await marksOf(list, idOfX), ["비밀번호를 확인해 주세요"]);
  assert.deepEqual(await marksOf(list, "being"), []);
  assert.deepEqual(await marksOf(list, "marked"), ["비밀번호를 바꿔 주세요"]);
  await list.close();
  for (const id of ["being", idOfX]) {
    await signIn.reload();
    const opened = await chromium.popupOver(signIn);
    const closes = new Promise((resolve) => {
      opened.once("close", resolve);
    });
    await opened
      .locator(`.entry[data-id="${id}"] [data-action="fill"]`)
      .click();
    await closes;
    assert.equal(await valueOf(signIn, "#password"), "old-secret-1", id);
  }
  log("목록: 확실하지 않은 비밀번호의 표시 하나, 채우기는 저장된 비밀번호");

  const popup = await chromium.editOver(signIn, idOfX);
  assert.deepEqual(await textsOf(popup, "#edit-unsure > p"), [
    "비밀번호를 바꾸다가 멈췄어요. 사이트에 로그인되는 비밀번호를 골라 주세요",
    "둘 다 로그인되지 않으면 사이트에서 비밀번호를 다시 정한 뒤 아래에 입력해 주세요",
  ]);
  assert.deepEqual(await textsOf(popup, "#edit-unsure .field > span"), [
    "저장된 비밀번호",
    "새 비밀번호",
  ]);
  assert.deepEqual(await textsOf(popup, "#edit-unsure button"), [
    "보기",
    "채우기",
    "보기",
    "채우기",
    "저장된 비밀번호 쓰기",
    "새 비밀번호 쓰기",
  ]);
  assert.equal(
    await popup.$eval("#edit-unsure", (part) =>
      Boolean(
        part.compareDocumentPosition(
          document.querySelector("#edit-name") ?? part,
        ) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ),
    true,
  );
  assert.equal(
    await popup.$eval(
      "#edit-saved",
      (row) => row instanceof HTMLElement && row.hidden,
    ),
    true,
  );
  const wholeText = () => popup.$eval("body", (body) => body.innerText);
  const holds = async (...passwords: string[]) => {
    const text = await wholeText();
    return ["old-secret-1", unsure, "older-secret-0", "kept-secret-9"].filter(
      (password) => text.includes(password) !== passwords.includes(password),
    );
  };
  assert.deepEqual(await holds(), []);
  const press = async (part: string, text: string, at = 0) => {
    const buttons = await popup.$$(`${part} button`);
    const named = new Array<(typeof buttons)[number]>();
    for (const each of buttons)
      if ((await each.evaluate((button) => button.textContent)) === text)
        named.push(each);
    const found = named[at];
    assert.ok(found, text);
    await found.click();
  };
  await press("#edit-unsure", "보기", 1);
  assert.deepEqual(await holds(unsure), []);
  await press("#edit-unsure", "숨기기");
  assert.deepEqual(await holds(), []);
  await press("#edit-unsure", "보기", 0);
  assert.deepEqual(await holds("old-secret-1"), []);
  assert.match(
    await popup.$eval("#edit-kept .field", (row) => row.textContent ?? ""),
    /^보관 중인 비밀번호 .*까지/u,
  );
  assert.equal((await popup.$$("#edit-kept .field")).length, 2);
  await press("#edit-kept", "보기", 0);
  assert.deepEqual(await holds("kept-secret-9"), []);
  await popup.close();

  for (const [at, filled] of ["old-secret-1", unsure].entries()) {
    await signIn.reload();
    const opened = await chromium.editOver(signIn, idOfX);
    assert.equal(
      (await opened.$eval("body", (body) => body.innerText)).includes("secret"),
      false,
    );
    const closes = new Promise((resolve) => {
      opened.once("close", resolve);
    });
    const [, first, , second] = await opened.$$("#edit-unsure button");
    await (at === 0 ? first : second)?.click();
    await closes;
    assert.equal(await valueOf(signIn, "#password"), filled);
    assert.ok((await chromium.login(idOfX)).passwordBeingSet);
  }

  for (const [id, isAsked] of [
    ["being", false],
    ["ahead", false],
    ["further-ahead", true],
    ["unserved", true],
  ] as const) {
    const opened = await chromium.editOver(signIn, id);
    assert.equal((await opened.$$("#edit-kept .field")).length, 0, id);
    assert.equal(
      await opened.$eval(
        "#edit-unsure",
        (part) => part instanceof HTMLElement && !part.hidden,
      ),
      isAsked,
      id,
    );
    assert.deepEqual(
      (await textsOf(opened, "#edit-unsure button")).slice(0, 2),
      isAsked ? ["보기", "보기"] : [],
      id,
    );
    assert.equal(
      await opened.$eval(
        "#edit-change-field",
        (part) => part instanceof HTMLElement && part.hidden,
      ),
      isAsked,
      id,
    );
    await opened.close();
  }
  await signIn.close();
  log(
    "편집 화면: 두 비밀번호를 하나씩 보고 채우며, 보관 중인 비밀번호가 나중 것부터 있음",
  );
}

async function settlesWithTheKeyboard() {
  site.begin();
  const signIn = await chromium.pageAt(`${siteOfTheTests}/sign-in`);
  await chromium.hold([loginOf(beingSetFor(timeAgo.of(20 * oneMinute)))]);
  const popup = await chromium.popupOver(signIn);
  await popup.waitForSelector("#screen-list:not([hidden]) .entry-main");
  await popup.focus(".entry-main");
  await popup.keyboard.press("Enter");
  await popup.waitForSelector("#screen-edit:not([hidden])");
  const passed = new Array<string>();
  for (let at = 0; at < 6; at += 1) {
    if (at > 0) await popup.keyboard.press("Tab");
    passed.push(
      await popup.evaluate(() => {
        const focused = document.activeElement;
        if (focused === null) return "";
        const isVisible = getComputedStyle(focused).boxShadow !== "none";
        return `${focused.textContent} ${String(isVisible)}` as const;
      }),
    );
  }
  assert.deepEqual(passed, [
    "보기 true",
    "채우기 true",
    "보기 true",
    "채우기 true",
    "저장된 비밀번호 쓰기 true",
    "새 비밀번호 쓰기 true",
  ]);
  await popup.keyboard.press("Enter");
  await popup.waitForSelector("#screen-list:not([hidden])");
  await shows(popup, () =>
    document.body.innerText.includes("새 비밀번호를 쓰기로 했어요"),
  );
  assert.equal(
    await popup.evaluate(() => document.activeElement?.id),
    "search",
  );
  const settled = await chromium.login(idOfX);
  assert.equal(settled.password, unsure);
  assert.equal("passwordBeingSet" in settled, false);
  await popup.close();

  await chromium.hold([loginOf(beingSetFor(timeAgo.of(20 * oneMinute)))]);
  const other = await chromium.editOver(signIn, idOfX);
  const [, , , , keepsTheSaved] = await other.$$("#edit-unsure button");
  await keepsTheSaved?.click();
  await shows(other, () =>
    document.body.innerText.includes("저장된 비밀번호를 쓰기로 했어요"),
  );
  assert.equal(
    await other.evaluate(() => document.activeElement?.id),
    "search",
  );
  const kept = await chromium.login(idOfX);
  assert.equal(kept.password, "old-secret-1");
  assert.equal(failureIn(kept)?.count, 1);
  await other.close();

  for (const at of [4, 5]) {
    await chromium.hold([loginOf(beingSetFor(timeAgo.of(20 * oneMinute)))]);
    const stale = await chromium.editOver(signIn, idOfX);
    await chromium.hold([loginOf({ password: unsure })]);
    const before = chromium.bytes();
    await (await stale.$$("#edit-unsure button"))[at]?.click();
    await stale.waitForSelector("#screen-list:not([hidden])");
    assert.equal(chromium.bytes(), before);
    assert.doesNotMatch(
      await stale.$eval("body", (body) => body.innerText),
      /쓰기로 했어요/u,
    );
    await stale.close();
  }
  await signIn.close();
  log(
    "키보드만으로 고르고, 목록과 문구와 검색 칸 포커스로 끝나며, 이미 정해진 것은 파일을 건드리지 않음",
  );
}

async function offersTheChoice() {
  site.begin();
  const page = await chromium.pageAt(`${siteOfTheTests}/elsewhere`);
  const { change: _change, ...off } = loginOf({ id: "off" });
  await chromium.hold([
    off,
    loginOf({ username: "bob@example.com" }),
    loginOf({
      id: "longer",
      username: "carol@example.com",
      change: { recipe: "test-site", days: 90 },
    }),
    loginOf({ id: "other", url: "http://localhost:47319" }),
  ]);
  for (const [id, period] of [
    ["off", "off"],
    [idOfX, "30"],
    ["longer", "90"],
    ["other", null],
  ] as const) {
    const popup = await chromium.editOver(page, id);
    const shown = await popup.$eval("#edit-change-field", (field) => {
      const select = field.querySelector("select");
      const above = document.querySelector("#edit-password2");
      return field.getClientRects().length > 0 && select && above
        ? {
            period: select.value,
            offered: [...select.options].map(({ text }) => text),
            isBelow:
              above.getBoundingClientRect().bottom <
              field.getBoundingClientRect().top,
            hint: field.querySelector(".hint")?.textContent?.trim(),
          }
        : null;
    });
    assert.deepEqual(
      shown,
      period && {
        period,
        offered: ["안 함", "30일마다", "90일마다"],
        isBelow: true,
        hint: "금고가 열려 있을 때 사이트에서 새 비밀번호로 바꿔요",
      },
      id,
    );
    await popup.$eval("#edit-url", (field) => {
      if (field instanceof HTMLInputElement) field.value = "";
    });
    await popup.type(
      "#edit-url",
      period === null ? siteOfTheTests : "https://www.example.com",
    );
    assert.equal(
      await popup.$eval(
        "#edit-change-field",
        (field) => field.getClientRects().length > 0,
      ),
      period !== null,
      id,
    );
    await popup.close();
  }
  const added = await chromium.popupOver(page);
  await added.locator("#btn-add").click();
  await added.waitForSelector("#screen-edit:not([hidden])");
  assert.equal(
    await added.$eval(
      "#edit-change-field",
      (field) => field instanceof HTMLElement && field.hidden,
    ),
    true,
  );
  await added.close();

  const popup = await chromium.editOver(page, "off");
  await popup.select("#edit-change", "90");
  await popup.locator("#btn-save").click();
  await popup.waitForSelector("#screen-list:not([hidden])");
  assert.deepEqual((await chromium.login("off")).change, {
    recipe: "test-site",
    days: 90,
  });
  await popup.close();
  await page.close();
  log("비밀번호 자동 변경: 레시피가 있는 로그인에만 있고, 고른 간격이 저장됨");
}

const long = (letter: string) => letter.repeat(64);

async function fitsThePopup() {
  const page = await chromium.pageAt(`${siteOfTheTests}/sign-in`);
  await chromium.hold([
    loginOf({
      password: long("W"),
      passwordBeingSet: {
        password: long("M"),
        since: ago(timeAgo.of(20 * oneMinute)),
      },
      passwordKept: [
        { password: long("Q"), until: ago(timeAgo.of(-10 * oneDay)) },
        { password: long("G"), until: ago(timeAgo.of(-400 * oneDay)) },
      ],
    }),
    loginOf({
      id: "stopped",
      username: "bob@example.com",
      changeFailure: { at: ago(timeAgo.of(oneDay)), count: 3, step: 5 },
    }),
  ]);
  for (const [id, buttons] of [
    [idOfX, 8],
    ["stopped", 0],
  ] as const) {
    for (const width of [360, 320]) {
      const popup =
        width === 360
          ? await chromium.editOver(page, id)
          : await chromium.editInATabBeside(page, id, pixelsOfAPage.of(width));
      const shown = await popup.$$("#edit-unsure button, #edit-kept button");
      assert.equal(shown.length, buttons);
      for (const at of [0, ...shown.keys()]) {
        const button = shown[at];
        await button?.evaluate((each) => {
          if (each instanceof HTMLElement && each.textContent === "보기")
            each.click();
        });
        assert.deepEqual(
          await popup.evaluate(() => {
            const { scrollWidth, clientWidth } = document.documentElement;
            const isOutside = [
              ...document.querySelectorAll(
                "#edit-unsure *, #edit-kept *, #edit-change-field *",
              ),
            ]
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
          }),
          { width, isScrolled: false, isOutside: [] },
          `${id} at ${width}`,
        );
      }
      if (folderOfTheScreens !== undefined) {
        await popup.$eval(
          id === idOfX ? "#edit-unsure" : "#edit-change-state",
          (part) => part.scrollIntoView({ block: "center" }),
        );
        await popup.screenshot({
          path: path.join(
            folderOfTheScreens,
            `change-${id === idOfX ? "unsure" : id}-${width}.png`,
          ),
        });
      }
      await popup.close();
    }
  }
  await page.close();
  log("360px 와 320px 에서 가로로 넘치지 않고 문장과 버튼이 다 보임");
}

async function pressTheIcon(page: Page) {
  const icon = await page.waitForSelector("vault-inline-icon");
  const box = await icon?.boundingBox();
  assert.ok(box);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function rowsOfTheIcon(page: Page) {
  await page.waitForSelector("vault-inline-menu");
  const tree = await page.accessibility.snapshot({ interestingOnly: true });
  const rows = new Array<{ name: string; isFocused: boolean }>();
  const parts = tree === null ? [] : [tree];
  for (const part of parts) {
    parts.push(...(part.children ?? []));
    if (part.role === "menuitemradio")
      rows.push({
        name: part.name ?? "",
        isFocused: part.focused === true,
      });
  }
  return rows;
}

const pageWithAPasswordField = {
  body: '<div style="padding:40px"><input id="password" type="password" style="width:320px;height:40px"></div>',
};

async function offersBothPasswordsAtTheIcon() {
  site.begin();
  site.answers.set("GET /icon", pageWithAPasswordField);
  await chromium.hold([loginOf(beingSetFor(timeAgo.of(20 * oneMinute)))]);
  const page = await chromium.pageAt(`${siteOfTheTests}/icon`);
  await pressTheIcon(page);
  const rows = await rowsOfTheIcon(page);
  assert.deepEqual(
    rows.map(({ isFocused }) => isFocused),
    [true, false],
  );
  assert.match(rows[0]?.name ?? "", /^시험 사이트 ?alice@example.com/u);
  assert.match(rows[1]?.name ?? "", /^시험 사이트 \(새 비밀번호\)/u);
  assert.equal(await valueOf(page, "#password"), "");
  await page.keyboard.press("Enter");
  await shows(
    page,
    () =>
      document.querySelector<HTMLInputElement>("#password")?.value ===
      "old-secret-1",
  );
  await pressTheIcon(page);
  await rowsOfTheIcon(page);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await shows(
    page,
    () =>
      document.querySelector<HTMLInputElement>("#password")?.value ===
      "new-secret-2",
  );
  await chromium.hold([loginOf(beingSetFor(timeAgo.of(5 * oneMinute)))]);
  await page.reload();
  await pressTheIcon(page);
  await shows(
    page,
    () =>
      document.querySelector<HTMLInputElement>("#password")?.value ===
      "old-secret-1",
  );
  assert.equal(await page.$("vault-inline-menu"), null);
  await page.close();

  await chromium.hold([loginOf(beingSetFor(timeAgo.of(20 * oneMinute)))]);
  const named = await chromium.pageAt(`${siteOfTheTests}/sign-in`);
  await named.type("#user", "alice@example.com");
  await pressTheIcon(named);
  const rowsOfOneName = await rowsOfTheIcon(named);
  assert.deepEqual(
    rowsOfOneName.map(({ name, isFocused }) => [
      name.includes("현재"),
      isFocused,
    ]),
    [
      [false, true],
      [false, false],
    ],
  );
  await named.close();
  log(
    "입력창 아이콘: 확실하지 않으면 두 줄에서 고르고, 바꾸는 중이면 바로 채움",
  );
}

const movedLogin = (name: string, movedTo?: string) =>
  loginOf({
    id: name,
    title: `항목 ${name}` as const,
    password: `p-${name}` as const,
    ...(movedTo !== undefined && { movedTo }),
  });

const isFilledWith = (page: Page, password: string) =>
  shows(
    page,
    (filled: string) =>
      document.querySelector<HTMLInputElement>("#password")?.value === filled,
    password,
  );

async function showsEachEntryOfACircle() {
  site.begin();
  site.answers.set("GET /icon", pageWithAPasswordField);
  const page = await chromium.pageAt(`${siteOfTheTests}/icon`);
  for (const circle of [
    ["a", "b"],
    ["a", "b", "c"],
  ]) {
    await chromium.hold([
      movedLogin("old", "a"),
      ...circle.map((name, at) =>
        movedLogin(name, circle[(at + 1) % circle.length]),
      ),
    ]);
    const titles = circle.map((name) => `항목 ${name}` as const);
    const list = await chromium.popupOver(page);
    await list.waitForSelector("#screen-list:not([hidden])");
    assert.deepEqual(await textsOf(list, ".entry .entry-title"), titles);
    await list.close();
    for (const [at, name] of circle.entries()) {
      await page.reload();
      const popup = await chromium.popupOver(page);
      const closes = new Promise((resolve) => {
        popup.once("close", resolve);
      });
      await popup
        .locator(`.entry[data-id="${name}"] [data-action="fill"]`)
        .click();
      await closes;
      assert.equal(await valueOf(page, "#password"), `p-${name}`);

      await page.reload();
      await pressTheIcon(page);
      const rows = await rowsOfTheIcon(page);
      assert.equal(rows.length, circle.length);
      for (const [row, title] of titles.entries())
        assert.ok(rows[row]?.name.startsWith(title), title);
      for (let presses = 0; presses < at; presses += 1)
        await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await isFilledWith(page, `p-${name}`);
    }
  }
  await page.close();
  log(
    "서로를 가리키는 두 로그인과 세 로그인은 다 보이고 팝업과 아이콘으로 채워지며, 옛 항목은 없음",
  );
}

async function deletesTheOlderEntriesToo() {
  site.begin();
  site.answers.set("GET /icon", pageWithAPasswordField);
  const page = await chromium.pageAt(`${siteOfTheTests}/icon`);
  await chromium.hold([
    movedLogin("first", "second"),
    movedLogin("second", "third"),
    movedLogin("third"),
    movedLogin("other"),
  ]);
  const popup = await chromium.editOver(page, "third");
  await popup.locator("#btn-delete").click();
  await popup.locator("#btn-delete.armed").click();
  await popup.waitForSelector("#screen-list:not([hidden])");
  assert.deepEqual(await textsOf(popup, ".entry .entry-title"), ["항목 other"]);
  await popup.close();
  assert.deepEqual(
    (await chromium.entries()).map(({ id }) => id),
    ["other"],
  );
  await page.reload();
  await pressTheIcon(page);
  await isFilledWith(page, "p-other");
  assert.equal(await page.$("vault-inline-menu"), null);
  await page.close();
  log(
    "두 번 옮긴 로그인을 삭제하면 옛 항목 둘도 파일과 목록과 아이콘에서 없어짐",
  );
}

const pressesOf = {
  저장: async (popup: Page) => {
    await popup.locator("#btn-save").click();
  },
  삭제: async (popup: Page) => {
    await popup.locator("#btn-delete").click();
    await popup.locator("#btn-delete.armed").click();
  },
};

type ActOnAnEntry = keyof typeof pressesOf;

const sentenceOfAnActThatWasNotWritten = (act: ActOnAnEntry) =>
  `그 사이 금고가 바뀌어서 ${act}하지 못했어요. 목록에서 다시 확인해 주세요` as const;

const typedOnTheScreen = {
  "#edit-name": "바꾼 이름",
  "#edit-url": "other.example.com",
  "#edit-username": "bob@example.com",
  "#edit-notes": "새 메모",
  "#edit-change": "90",
  "#edit-password": "typed-secret-2",
  "#edit-password2": "typed-secret-2",
} as const;

const fieldsOfTheScreen = (popup: Page) =>
  popup.evaluate(
    (selectors) =>
      Object.fromEntries(
        selectors.map((selector) => {
          const field = document.querySelector(selector);
          return [
            selector,
            field !== null && "value" in field ? field.value : null,
          ];
        }),
      ),
    Object.keys(typedOnTheScreen),
  );

const whatAnActLeft = (popup: Page) =>
  popup.evaluate(() => ({
    isOnTheScreen:
      document.querySelector<HTMLElement>("#screen-edit")?.hidden === false,
    said: document.querySelector("#edit-msg")?.textContent,
    toast: document.querySelector(".toast.show")?.textContent ?? null,
  }));

async function listAfter(popup: Page, act: ActOnAnEntry) {
  await popup.waitForSelector("#screen-list:not([hidden])");
  await shows(
    popup,
    (told: string) =>
      document.querySelector(".toast.show")?.textContent === told,
    `${act}했어요` as const,
  );
  await popup.close();
}

const notesOf = (entries: Entry[]) =>
  Object.fromEntries(entries.map(({ id, notes }) => [id, notes]));

async function writesNoActOnAnEntryThatIsNotUsed(page: Page) {
  for (const [away, titles] of [
    [[movedLogin("other")], ["항목 other"]],
    [
      [movedLogin("mine", "new"), movedLogin("new"), movedLogin("other")],
      ["항목 new", "항목 other"],
    ],
  ] as const)
    for (const act of ["저장", "삭제"] as const) {
      await chromium.hold([movedLogin("mine"), movedLogin("other")]);
      const popup = await chromium.editOver(page, "mine");
      for (const [selector, text] of Object.entries(typedOnTheScreen))
        await popup.locator(selector).fill(text);
      await chromium.hold([...away]);
      const before = chromium.bytes();
      await pressesOf[act](popup);
      await shows(
        popup,
        () => document.querySelector("#edit-msg")?.textContent !== "",
      );
      assert.deepEqual(await whatAnActLeft(popup), {
        isOnTheScreen: true,
        said: sentenceOfAnActThatWasNotWritten(act),
        toast: null,
      });
      assert.deepEqual(await fieldsOfTheScreen(popup), typedOnTheScreen);
      assert.equal(chromium.bytes(), before);
      await popup.locator("#btn-cancel").click();
      await popup.waitForSelector("#screen-list:not([hidden])");
      assert.deepEqual(await textsOf(popup, ".entry .entry-title"), titles);
      await popup.close();
    }
}

async function writesAnActWhileAnotherEntryChanges(page: Page) {
  await chromium.hold([movedLogin("mine"), movedLogin("second")]);
  const saving = await chromium.editOver(page, "mine");
  await saving.locator("#edit-notes").fill("새 메모");
  await chromium.hold([...(await chromium.entries()), movedLogin("added")]);
  await pressesOf.저장(saving);
  await listAfter(saving, "저장");
  const deleting = await chromium.editOver(page, "second");
  await chromium.hold([...(await chromium.entries()), movedLogin("further")]);
  await pressesOf.삭제(deleting);
  await listAfter(deleting, "삭제");
  assert.deepEqual(notesOf(await chromium.entries()), {
    added: "",
    further: "",
    mine: "새 메모",
  });
}

async function writesAnActOnAnEntryWhoseMoveLeadsNowhere(page: Page) {
  await chromium.hold([movedLogin("one", "gone"), movedLogin("two", "gone")]);
  const saving = await chromium.editOver(page, "one");
  await saving.locator("#edit-notes").fill("새 메모");
  await pressesOf.저장(saving);
  await listAfter(saving, "저장");
  const deleting = await chromium.editOver(page, "two");
  await pressesOf.삭제(deleting);
  await listAfter(deleting, "삭제");
  assert.deepEqual(notesOf(await chromium.entries()), { one: "새 메모" });
}

async function savesAndDeletesOnlyWhileTheFileUsesTheEntry() {
  site.begin();
  site.answers.set("GET /icon", pageWithAPasswordField);
  const page = await chromium.pageAt(`${siteOfTheTests}/icon`);
  await writesNoActOnAnEntryThatIsNotUsed(page);
  await writesAnActWhileAnotherEntryChanges(page);
  await writesAnActOnAnEntryWhoseMoveLeadsNowhere(page);
  await page.close();
  log(
    "화면의 항목이 파일에서 빠졌거나 옮겨진 뒤의 저장과 삭제는 파일을 그대로 두고 화면에 머물러 그렇다고 말함. 취소하면 지금의 목록. 다른 항목만 바뀌었거나 옮긴 곳이 파일에 없으면 그대로 저장하고 삭제함",
  );
}

async function keepsThePasswordsInTheFileAlone() {
  const taken = await change({});
  const given = site.givenPassword();
  assertThatItWasTaken(taken);
  const cut = await change({
    login: { ...taken, passwordChangedAt: ago(timeAgo.of(31 * oneDay)) },
    prepare: () => {
      site.passwords.set("alice@example.com", given);
      site.answers.set("POST /password", waitingAnswer);
    },
    during: async () => {
      await untilItWasSent();
      await chromium.skipTheStepThatWaits();
    },
  });
  assert.ok(cut.passwordBeingSet);
  const script = await chromium.script();
  const storages = await script.evaluate(async () =>
    JSON.stringify([
      await chrome.storage.local.get(null),
      await chrome.storage.session.get(null),
      await chrome.storage.sync.get(null),
      await chrome.storage.managed.get(null).catch(() => null),
    ]),
  );
  const read = [
    storages,
    chromium.bytes(),
    chromium.linesOfTheConsole.join("\n"),
  ];
  for (const password of ["old-secret-1", given, site.givenPassword()])
    for (const text of read)
      for (const form of [
        password,
        Buffer.from(password).toString("base64").replaceAll("=", ""),
        Buffer.from(password).toString("base64url"),
      ])
        assert.equal(text.includes(form), false);
  log("저장소, 콘솔, 금고 파일에 옛 비밀번호도 새 비밀번호도 없음");
}

const longerThanTwoChecksAreApart = milliseconds.of(11_000);

async function waitsWithAnUpdate() {
  const file = path.join(chromium.extension, "manifest.json");
  const manifest = fs.readFileSync(file, "utf8");
  site.begin();
  await chromium.hold([loginOf()]);
  const asks = await chromium.pageAt(`${siteOfTheTests}/sign-in`);
  site.lateAnswers.set("GET /password", sleep(milliseconds.of(3_000)));
  await chromium.recordItsReloadInPlaceOfReloading();
  await chromium.alarm();
  await waitUntil("the page of the new password", () =>
    site.hasAsked("GET /password"),
  );
  fs.writeFileSync(
    file,
    manifest.replace(/"version": "[^"]+"/u, '"version": "9.9.9"'),
  );
  await chromium.skip(longerThanTwoChecksAreApart);
  await asks.reload();
  await asks.waitForSelector("vault-inline-icon");
  await waitUntil("the change is taken", async () =>
    Boolean((await chromium.login(idOfX)).passwordKept),
  );
  await sleep(milliseconds.of(500));
  assert.equal(await chromium.hasReloaded(), false);
  await asks.reload();
  await waitUntil("the extension reloads itself", () => chromium.hasReloaded());
  log(
    "바꾸는 동안에는 새 버전이 설치되어도 기다리고, 끝난 뒤 첫 확인에 다시 로드",
  );
}

const addressOfAPostedPage = "chrome-error://chromewebdata/";

async function leavesTheTabsThatAreOpenedAgain() {
  site.begin();
  site.answers.set("POST /password", waitingAnswer);
  await chromium.hold([loginOf()]);
  await chromium.pageAt(`${siteOfTheTests}/elsewhere`);
  await chromium.alarm();
  await untilItWasSent();
  await sleep(milliseconds.of(500));
  await chromium.end();
  site.asked.length = 0;
  await chromium.start("--restore-last-session");
  await chromium.letTheClockBeMoved();
  const restored = async () =>
    (await chromium.browser.pages()).map((page) => page.url());
  await waitUntil("the tabs are open again", async () => {
    const addresses = await restored();
    return [`${siteOfTheTests}/elsewhere`, addressOfAPostedPage].every(
      (address) => addresses.includes(address),
    );
  });
  await chromium.unlock();
  const before = await restored();
  site.told.length = 0;
  await chromium.alarm();
  await sleep(milliseconds.of(2_000));
  assert.deepEqual(await restored(), before);
  assert.deepEqual(site.told, []);
  assertThatItWasCut(await chromium.login(idOfX));
  log(
    "브라우저가 끝나고 탭을 다시 열면 그 탭들은 그대로이고, 두 비밀번호가 남고, 새 변경은 시작되지 않음",
  );
}

chromium.prepare();
await site.listen();
try {
  site.begin();
  await chromium.hold([]);
  await chromium.start();
  await chromium.connect();
  await chromium.letTheClockBeMoved();
  await chromium.letTheDebuggerMeetATabBeforeItIsClosed();
  await chromium.listenToTheConsole();
  await chromium.unlock();
  await changesInATabOfItsOwn();
  await closesWhatTheTabOpens();
  await leavesATabWhileThePersonIsAtTheSite();
  await leavesTheTabsThatAreNotOfTheChange();
  await waitsForAPageThatIsLate();
  await givesNothingToAPageOfAnotherHost();
  await takesTheOneFieldAndTheOneButton();
  await sendsNothingThatThePageChanged();
  await sendsNothingWhereTheEndIsShown();
  await leavesBothPasswordsWhereItWasCut();
  await endsWithTheLock();
  await closesATabThatWasLeft();
  await keepsThePasswordsInTheFileAlone();
  await survivesTheEndOfItsScript();
  await asksWhichPasswordTheSiteTakes();
  await settlesWithTheKeyboard();
  await offersTheChoice();
  await fitsThePopup();
  await offersBothPasswordsAtTheIcon();
  await showsEachEntryOfACircle();
  await deletesTheOlderEntriesToo();
  await savesAndDeletesOnlyWhileTheFileUsesTheEntry();
  await leavesTheTabsThatAreOpenedAgain();
  await waitsWithAnUpdate();
  assert.deepEqual(chromium.errors, []);
  console.log(`\n통과: ${step}개 단계`);
} catch (error) {
  console.error({
    asked: site.asked.map(({ method, host, path: at }) => [method, host, at]),
    told: site.told.map(({ path: at, kind, of }) => [at, kind, of]),
    lines: chromium.linesOfTheConsole,
    errors: chromium.errors,
  });
  throw error;
} finally {
  await chromium.remove();
  site.close();
}
