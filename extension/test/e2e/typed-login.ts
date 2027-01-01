import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import type { Entry } from "chrome-vault/src/vault";
import {
  ChangingBrowser,
  pixelsOfAPage,
  sleep,
  waitUntil,
} from "chrome-vault/test/e2e/changing-browser";
import {
  formOfALogin,
  pageWhoseFormComesBack,
  pageWhoseFormIsGoneForAMoment,
  pagesThatAskAgain,
  pagesThatStay,
  passwordTyped,
  pressesThatHandNothing,
  site,
  typeAndPress,
  typeTheLogin,
  waysToSignIn,
  wherePasswordsAndNamesStand,
} from "chrome-vault/test/e2e/pages-that-sign-in";
import { PagesUnderTheParts } from "chrome-vault/test/e2e/pages-under-the-parts";
import { PressesOnTheQuestion } from "chrome-vault/test/e2e/presses-on-the-question";
import {
  comeTo,
  placeOf,
  pressInTheQuestion,
  questionOn,
  untilTheQuestion,
  whoseLoginIsAsked,
} from "chrome-vault/test/e2e/question-of-a-login";
import {
  SitesOfATab,
  anotherSite,
  besideTheSite,
  siteOfTheLogin,
} from "chrome-vault/test/e2e/sites-of-a-tab";
import { entryOf } from "chrome-vault/test/match-devices";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";
import type { Page } from "puppeteer-core";

const folderOfTheScreens = process.env.SHOTS_DIR;
const widthOfThePopup = 360;
const passwordBefore = "Hn~4k~Tr~9s~";
const home = `${siteOfTheLogin}/home` as const;
const addressOfTheForm = `${siteOfTheLogin}/form` as const;
const nameOfTheAlarm = "typed-logins";
const oneMinute = 60_000;

const leaveTheSite = "이 사이트는 묻지 않기";
const nameOfTheSite = "example.co.kr";

const sentences = {
  keep: "이 로그인을 금고에 저장할까요?",
  change: "금고에 있는 비밀번호를 이 비밀번호로 바꿀까요?",
  "not-saved": "저장하지 못했어요. 다시 눌러 주세요",
  "site-left": "이제 이 사이트에서는 묻지 않아요. 설정에서 바꿀 수 있어요",
} as const;

const buttonsOf = {
  keep: [leaveTheSite, "닫기", "저장"],
  change: ["닫기", "바꾸기"],
} as const;

const chromium = new ChangingBrowser();
const sites = new SitesOfATab(chromium);

let step = 0;
const log = (told: string) => {
  step += 1;
  console.log(`  ${String(step).padStart(2)}. ${told}`);
};

const loginOfKim = (password: string) =>
  ({
    ...entryOf("쇼핑몰", password),
    url: siteOfTheLogin,
    username: "kim",
  }) satisfies Entry;

const gone = (page: Page) =>
  untilTheQuestion(page, (question) => question === null);

const says = (page: Page, sentence: string) =>
  untilTheQuestion(page, (question) => question?.sentence === sentence);

const namesOfTheButtons = async (page: Page) =>
  (await questionOn(page))?.buttons.map(({ name }) => name);

const storages = async () => {
  const script = await chromium.script();
  return script.evaluate(async () => ({
    session: JSON.stringify(await chrome.storage.session.get(null)),
    local: JSON.stringify(await chrome.storage.local.get(null)),
  }));
};

async function isHeldInTheMemory() {
  const { session, local } = await storages();
  assert.ok(!local.includes(passwordTyped));
  return session.includes(passwordTyped);
}

async function signIn(username = "kim") {
  const page = await sites.tabAt(addressOfTheForm);
  await typeTheLogin(page, username);
  await page.click("#send");
  return page;
}

async function askedPage(username?: string) {
  const page = await signIn(username);
  await untilTheQuestion(page);
  return page;
}

async function signInAgain(page: Page, username = "kim") {
  await page.goto(addressOfTheForm);
  await typeTheLogin(page, username);
  await page.click("#send");
  return whoseLoginIsAsked(page);
}

async function capture(page: Page, name: string) {
  if (folderOfTheScreens === undefined) return;
  const file = path.join(folderOfTheScreens, `${name}.png`);
  await page.screenshot({ path: file });
}

async function asksWhereALoginWasTyped() {
  const pages = {
    ...waysToSignIn,
    ...pressesThatHandNothing,
    ...wherePasswordsAndNamesStand,
    ...pagesThatAskAgain,
  };
  sites.give("/form", formOfALogin);
  sites.give("/refused", formOfALogin);
  for (const [name, { body, act, asks }] of Object.entries(pages)) {
    sites.give("/case", body);
    const page = await sites.tabAt(`${siteOfTheLogin}/case`);
    await act(page);
    assert.equal(await whoseLoginIsAsked(page), asks, name);
    await page.close();
  }
  log(`로그인 화면 ${Object.keys(pages).length} 가지에서 물을 곳에만 물음`);
}

async function waitsUntilTheFormIsGone() {
  const follows = await signIn();
  await waitUntil("the next page", () => follows.url() === home);
  await sleep(milliseconds.of(500));
  assert.equal(await questionOn(follows), null);
  await untilTheQuestion(follows);
  await follows.close();

  for (const body of Object.values(pagesThatStay)) {
    sites.give("/case", body);
    const page = await sites.tabAt(`${siteOfTheLogin}/case`);
    await typeAndPress(page);
    await sleep(milliseconds.of(600));
    assert.equal(await questionOn(page), null);
    await untilTheQuestion(page);
    await page.close();
  }

  sites.give("/case", pageWhoseFormIsGoneForAMoment);
  const moment = await sites.tabAt(`${siteOfTheLogin}/case`);
  await typeAndPress(moment);
  await sleep(milliseconds.of(2_300));
  assert.equal(await questionOn(moment), null);
  await untilTheQuestion(moment);
  await moment.close();
  log("비밀번호 칸이 1초 동안 없을 때에만 물음");
}

async function endsWhenTheFormComesBack() {
  sites.give("/case", pageWhoseFormComesBack);
  const page = await sites.tabAt(`${siteOfTheLogin}/case`);
  await typeAndPress(page);
  await untilTheQuestion(page);
  await gone(page);
  await page.goto(home);
  assert.equal(await whoseLoginIsAsked(page), null);
  await page.close();
  log("로그인 화면이 다시 나오면 물음이 사라짐");
}

async function saysWhoseLoginItIs() {
  await chromium.hold([loginOfKim(passwordBefore)]);
  const ofLee = await askedPage("lee");
  const keep = await questionOn(ofLee);
  await capture(ofLee, "keep");
  await ofLee.close();
  const ofKim = await askedPage();
  const change = await questionOn(ofKim);
  await capture(ofKim, "change");
  await ofKim.close();
  assert.ok(keep && change);
  assert.deepEqual(
    [keep, change].map(({ sentence, whose, buttons }) => [
      sentence,
      whose,
      buttons.map(({ name }) => name),
    ]),
    [
      [sentences.keep, `lee · ${site}`, buttonsOf.keep],
      [sentences.change, "쇼핑몰 · kim", buttonsOf.change],
    ],
  );
  for (const { text, fromTheTop, fromTheRight } of [keep, change]) {
    assert.ok(!text.includes(passwordTyped));
    assert.deepEqual([plain(fromTheTop), plain(fromTheRight)], [8, 8]);
  }
  log("저장과 바꾸기를 따로 묻고, 비밀번호는 보이지 않음");
}

async function keepsAndChanges() {
  await chromium.hold([]);
  const page = await askedPage();
  assert.equal(await isHeldInTheMemory(), true);
  assert.equal(
    await page.evaluate(() => localStorage.length + sessionStorage.length),
    0,
  );
  await pressInTheQuestion(page, "저장");
  await says(page, "저장했어요");
  await capture(page, "kept");
  assert.equal(await isHeldInTheMemory(), false);
  await gone(page);
  const [kept, ...more] = await chromium.entries();
  assert.ok(kept);
  assert.equal(more.length, 0);
  assert.deepEqual(
    [kept.title, kept.url, kept.username, kept.password, kept.company],
    [site, siteOfTheLogin, "kim", passwordTyped, undefined],
  );
  assert.equal(await signInAgain(page), null);

  const before = { ...loginOfKim(passwordBefore), notes: "메모" };
  await chromium.hold([before]);
  assert.equal(await signInAgain(page), "쇼핑몰 · kim");
  await pressInTheQuestion(page, "바꾸기");
  await says(page, "바꿨어요");
  const changed = await chromium.login(before.id);
  assert.deepEqual(changed, {
    ...before,
    password: passwordTyped,
    passwordChangedAt: changed.updatedAt,
    updatedAt: changed.updatedAt,
  });
  await page.goto(home);
  assert.equal(await whoseLoginIsAsked(page), null);
  await page.close();
  log("저장은 새 로그인을, 바꾸기는 비밀번호만 금고에 씀");
}

async function leavesALoginAlone() {
  await chromium.hold([]);
  const page = await askedPage();
  await pressInTheQuestion(page, "닫기");
  await gone(page);
  assert.equal(await isHeldInTheMemory(), false);
  await page.goto(home);
  assert.equal(await whoseLoginIsAsked(page), null);
  assert.equal(await signInAgain(page), null);
  assert.equal(await signInAgain(page, "lee"), `lee · ${site}`);
  assert.deepEqual(await chromium.entries(), []);
  await page.close();
  log("닫기를 누른 로그인은 다시 묻지 않음");
}

async function followsTheTab() {
  sites.give("/second", "<p>둘째 화면</p>");
  const page = await askedPage("park");
  for (const address of [`${besideTheSite}/home`, `${besideTheSite}/second`]) {
    await page.goto(address);
    assert.equal(await whoseLoginIsAsked(page), `park · ${site}`, address);
  }
  for (const address of [`${anotherSite}/home`, `${besideTheSite}/home`]) {
    await page.goto(address);
    assert.equal(await whoseLoginIsAsked(page), null, address);
  }
  assert.equal(await isHeldInTheMemory(), false);
  await page.close();

  const closed = await askedPage("park");
  await closed.close();
  await waitUntil(
    "the login of a closed tab is forgotten",
    async () => !(await isHeldInTheMemory()),
  );
  const beside = await sites.tabAt(home);
  assert.equal(await whoseLoginIsAsked(beside), null);
  await beside.close();
  log("물음은 같은 사이트의 화면을 따라가고, 다른 사이트와 닫힌 탭에서 끝남");
}

async function survivesTheEndOfTheScript() {
  const page = await sites.tabAt(addressOfTheForm);
  sites.give("/case", pagesThatStay["a form that is hidden"]);
  await page.goto(`${siteOfTheLogin}/case`);
  await typeAndPress(page);
  await waitUntil("the login is held", isHeldInTheMemory);
  await (await chromium.script()).close();
  await page.goto(home);
  await waitUntil(
    "the question after the script ended",
    async () => (await questionOn(page)) !== null,
    oneMinute,
  );
  await page.close();
  log("백그라운드 스크립트가 끝난 뒤에도 물음이 이어짐");
}

async function lookNow() {
  const script = await chromium.script();
  await script.evaluate(
    (name: string) => chrome.alarms.create(name, { delayInMinutes: 0.001 }),
    nameOfTheAlarm,
  );
}

async function endsAfterFiveMinutes() {
  await chromium.letTheClockBeMoved();
  const page = await askedPage("park");
  await chromium.skip(milliseconds.of(4 * oneMinute));
  await lookNow();
  assert.equal(await whoseLoginIsAsked(page), `park · ${site}`);
  await chromium.skip(milliseconds.of(oneMinute));
  await lookNow();
  await gone(page);
  await page.goto(home);
  assert.equal(await whoseLoginIsAsked(page), null);
  await page.close();
  log("답이 없으면 5분 뒤에 끝남");
}

async function lockTheVault() {
  const script = await chromium.script();
  await script.evaluate(() => chrome.storage.session.remove("dek"));
}

async function keepsNothingWhileLocked() {
  const [one, other] = [await askedPage("park"), await askedPage("choi")];
  await lockTheVault();
  await gone(one);
  await one.bringToFront();
  await gone(other);
  assert.equal(await isHeldInTheMemory(), false);
  const page = await signIn("park");
  assert.equal(await whoseLoginIsAsked(page), null);
  assert.equal(await isHeldInTheMemory(), false);
  await chromium.unlockWithoutAPage();
  for (const each of [page, one, other]) {
    await each.goto(home);
    assert.equal(await whoseLoginIsAsked(each), null);
    await each.close();
  }
  log("잠긴 금고는 아무것도 갖지 않고, 잠그면 물음이 모두 사라짐");
}

async function cannotBeReadOrPressedByThePage() {
  await chromium.hold([]);
  const page = await askedPage();
  await sleep(milliseconds.of(700));
  const seen = await page.evaluate(() => {
    const host = document.querySelector("vault-login-question");
    host?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    host?.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
    );
    return {
      isThere: host !== null,
      root: host?.shadowRoot ?? null,
      text: document.documentElement.textContent,
    };
  });
  assert.ok(seen.isThere);
  assert.equal(seen.root, null);
  assert.ok(!seen.text.includes("저장할까요"));

  const changes = {
    "opacity of the document": () => {
      document.documentElement.style.opacity = "0.1";
    },
    "an element above": () => {
      const cover = document.createElement("div");
      cover.style.cssText =
        "position:fixed;inset:0;z-index:2147483647;background:#fff";
      document.documentElement.append(cover);
    },
    "another place": () => {
      const host = document.querySelector("vault-login-question");
      if (host instanceof HTMLElement)
        host.style.setProperty("right", "300px", "important");
    },
    "another size": () => {
      const host = document.querySelector("vault-login-question");
      if (host instanceof HTMLElement) host.style.transform = "scale(0.5)";
    },
  };
  for (const [name, change] of Object.entries(changes)) {
    await page.goto(home);
    await untilTheQuestion(page);
    await page.evaluate(change);
    await pressInTheQuestion(page, "저장");
    await sleep(milliseconds.of(300));
    assert.deepEqual(await chromium.entries(), [], name);
    assert.notEqual(await questionOn(page), null, name);
  }
  await page.close();
  log("페이지는 물음을 읽지도, 대신 누르지도, 가리고 누르게 하지도 못함");
}

async function countsNoPressAtItsFirstMoment() {
  const page = await signIn();
  await untilTheQuestion(page);
  const { x, y } = await placeOf(page, "저장");
  await page.goto(home);
  while ((await questionOn(page)) === null) await page.mouse.click(x, y);
  await page.mouse.click(x, y);
  await sleep(milliseconds.of(300));
  assert.deepEqual(await chromium.entries(), []);
  await pressInTheQuestion(page, "저장");
  await says(page, "저장했어요");
  assert.equal((await chromium.entries()).length, 1);
  await page.close();
  log("물음이 막 나온 순간의 누름은 세지 않음");
}

async function leavesThePersonWhereTheyAre() {
  await chromium.hold([]);
  const page = await signIn();
  await page.waitForSelector("#search");
  await page.focus("#search");
  while ((await questionOn(page)) === null)
    await page.keyboard.type("a", { delay: 20 });
  const length = await page.$eval("#search", (field) =>
    field instanceof HTMLInputElement ? field.value.length : 0,
  );
  await page.keyboard.type("bcd", { delay: 20 });
  assert.equal(
    await page.$eval("#search", (field) =>
      field instanceof HTMLInputElement ? field.value.slice(-3) : "",
    ),
    "bcd",
  );
  assert.ok(length > 0);
  const tree = JSON.stringify(
    await page.accessibility.snapshot({ interestingOnly: false }),
  );
  assert.match(tree, /"role":"status"/u);
  assert.match(tree, /이 로그인을 금고에 저장할까요\?/u);
  await page.close();
  log("입력하던 칸이 그대로 있고, 화면을 읽는 프로그램이 물음을 읽음");
}

async function takesAMultiplePressAsOne() {
  const presses = new PressesOnTheQuestion(
    new PagesUnderTheParts(chromium, sites),
  );
  await presses.areOneWhereTheyAreCountedTogether();
  log("물음의 버튼을 두 번 눌러도 둘째는 아래의 버튼에 닿지 않음");
  await presses.handNoTypedLogin();
  log("목록의 줄을 두 번 누른 것은 입력한 로그인을 넘기지 않음");
  await presses.areOneWhileTheKeyIsHeld();
  log("닫기를 Enter 로 누르고 있어도 포커스가 돌아간 양식을 보내지 않음");
  await chromium.hold([]);
}

async function isAnsweredByTheKeyboard() {
  const answers = {
    저장: { key: "Enter", held: [], count: 1 },
    바꾸기: { key: "Enter", held: [loginOfKim(passwordBefore)], count: 1 },
    닫기: { key: "Enter", held: [], count: 0 },
  } as const;
  for (const [name, { key, held, count }] of Object.entries(answers)) {
    await chromium.hold([...held]);
    const page = await askedPage(name === "닫기" ? "jung" : "kim");
    await comeTo(page, name);
    await page.keyboard.press(key);
    await untilTheQuestion(
      page,
      (question) => question === null || question.buttons.length === 0,
    );
    const written = (await chromium.entries()).filter(
      ({ password }) => password === passwordTyped,
    );
    assert.equal(written.length, count, name);
    await page.close();
  }
  const page = await askedPage("han");
  await comeTo(page, "저장");
  await page.keyboard.press("Escape");
  await gone(page);
  assert.equal(await signInAgain(page, "han"), null);
  assert.equal(await signInAgain(page, "jung"), null);
  assert.deepEqual(await chromium.entries(), []);
  await page.close();
  log("Tab, Enter, Escape 만으로 답할 수 있음");
}

async function asksAgainInANewBrowser() {
  await chromium.end();
  await chromium.start();
  await chromium.unlockWithoutAPage();
  const page = await askedPage("han");
  await page.close();
  log("브라우저를 닫았다 열면 닫기를 누른 로그인도 다시 물음");
}

async function pressWhileTheHostIsGone(page: Page, button: string) {
  const away = `${chromium.folderOfTheHosts}-away` as const;
  fs.renameSync(chromium.folderOfTheHosts, away);
  await pressInTheQuestion(page, button);
  await says(page, sentences["not-saved"]);
  fs.renameSync(away, chromium.folderOfTheHosts);
}

async function asksWhatHoldsAtThePress() {
  await chromium.hold([]);
  const page = await askedPage();
  const turns = [
    { press: "저장", held: [loginOfKim(passwordBefore)], next: "change" },
    { press: "바꾸기", held: [], next: "keep" },
  ] as const;
  for (const { press, held, next } of turns) {
    const before = await namesOfTheButtons(page);
    await pressWhileTheHostIsGone(page, press);
    assert.deepEqual(await namesOfTheButtons(page), before);
    await chromium.hold([...held]);
    await pressInTheQuestion(page, press);
    await says(page, sentences[next]);
    assert.deepEqual(await namesOfTheButtons(page), buttonsOf[next]);
  }
  await pressInTheQuestion(page, "저장");
  await says(page, "저장했어요");
  assert.equal((await chromium.entries()).length, 1);
  await page.close();
  log(
    "저장하지 못하면 다시 누를 수 있고, 금고가 달라졌으면 맞는 물음으로 바뀜",
  );
}

async function readsInThePopupThatNothingIsAsked() {
  const beside = await sites.tabAt(`${besideTheSite}/home`);
  const popup = await chromium.popupInATabBeside(
    beside,
    pixelsOfAPage.of(widthOfThePopup),
  );
  await popup.waitForSelector(
    "#list ::-p-text(이 사이트에서는 저장할지 묻지 않아요. 설정에서 바꿀 수 있어요)",
  );
  await popup.close();
  await beside.close();
  log("묻지 않기로 한 사이트의 다른 호스트에서 팝업이 묻지 않는다고 알림");
}

async function asksNothingAtASiteThatWasLeft() {
  await chromium.hold([]);
  const page = await askedPage("lee");
  await pressInTheQuestion(page, leaveTheSite);
  await says(page, sentences["site-left"]);
  assert.deepEqual(await namesOfTheButtons(page), []);
  await capture(page, "site-left");
  await sleep(milliseconds.of(2_900));
  assert.equal((await questionOn(page))?.sentence, sentences["site-left"]);
  await sleep(milliseconds.of(1_600));
  assert.equal(await questionOn(page), null);

  for (const username of ["lee", "kim"])
    assert.equal(await signInAgain(page, username), null, username);
  assert.equal(await isHeldInTheMemory(), false);
  const { session, local } = await storages();
  assert.ok(!`${session}${local}`.includes(nameOfTheSite));
  assert.deepEqual(await chromium.entries(), []);
  await readsInThePopupThatNothingIsAsked();
  await chromium.hold([loginOfKim(passwordBefore)]);
  assert.equal(await signInAgain(page), "쇼핑몰 · kim");

  await chromium.end();
  await chromium.start();
  await chromium.unlockWithoutAPage();
  const later = await signIn("park");
  assert.equal(await whoseLoginIsAsked(later), null);
  await later.close();
  log("묻지 않기로 한 사이트는 브라우저를 다시 열어도 저장할지 묻지 않음");
}

async function asksAgainAtTheSiteFromTheSettings() {
  const settings = await chromium.pageAt(
    chromium.address("options/options.html"),
  );
  const button = `[aria-label="${nameOfTheSite} 다시 묻기"]` as const;
  await settings.waitForSelector(button, { visible: true });
  await settings.$eval(button, (each) =>
    each.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  await capture(settings, "sites-not-asked");
  await settings.click(button);
  await settings.waitForSelector("#card-sites-not-asked[hidden]");
  await settings.waitForSelector(
    `::-p-text(이제 ${nameOfTheSite}에서 다시 물어요)`,
  );
  await waitUntil("the focus is on the lock", () =>
    settings.evaluate(() => document.activeElement?.id === "btn-lock-now"),
  );
  await settings.close();
  const page = await askedPage("park");
  await page.close();
  log("설정에서 다시 묻기를 누르면 그 사이트에서 다시 물음");
}

chromium.prepare();
try {
  await chromium.start();
  await chromium.hold([]);
  await chromium.unlockWithoutAPage();
  await asksWhereALoginWasTyped();
  await waitsUntilTheFormIsGone();
  await endsWhenTheFormComesBack();
  await saysWhoseLoginItIs();
  await keepsAndChanges();
  await cannotBeReadOrPressedByThePage();
  await countsNoPressAtItsFirstMoment();
  await leavesThePersonWhereTheyAre();
  await takesAMultiplePressAsOne();
  await followsTheTab();
  await survivesTheEndOfTheScript();
  await endsAfterFiveMinutes();
  await keepsNothingWhileLocked();
  await isAnsweredByTheKeyboard();
  await leavesALoginAlone();
  await asksAgainInANewBrowser();
  await asksWhatHoldsAtThePress();
  await asksNothingAtASiteThatWasLeft();
  await asksAgainAtTheSiteFromTheSettings();
  assert.deepEqual(chromium.errors, []);
  console.log("typed login: ok");
} finally {
  await chromium.remove();
}
