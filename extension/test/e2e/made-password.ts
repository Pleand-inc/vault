import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import type { Entry } from "chrome-vault/src/vault";
import {
  BoxOfAMadePassword,
  isAtTheUpperRight,
  stoodForFourSecondsAfterTheFill,
} from "chrome-vault/test/e2e/box-of-a-made-password";
import {
  ChangingBrowser,
  sleep,
  waitUntil,
} from "chrome-vault/test/e2e/changing-browser";
import { idOfTheFocus } from "chrome-vault/test/e2e/events-of-a-page";
import { FillsBesideNewPasswords } from "chrome-vault/test/e2e/fills-beside-new-passwords";
import { FillsOfAMadeLogin } from "chrome-vault/test/e2e/fills-of-a-made-login";
import { IconsBesideNewPasswords } from "chrome-vault/test/e2e/icons-beside-new-passwords";
import { KeysHeldOnTheParts } from "chrome-vault/test/e2e/keys-held-on-the-parts";
import { KeysThatLeaveTheMenu } from "chrome-vault/test/e2e/keys-that-leave-the-menu";
import {
  isUnderTheField,
  namesOfTheIcons,
  openTheListIn,
  pressInTheList,
  pressTheIconIn,
  rowsOn,
} from "chrome-vault/test/e2e/list-at-a-field";
import { LooksOfTheParts } from "chrome-vault/test/e2e/looks-of-the-parts";
import {
  isMade,
  isNotMade,
  makeAPasswordIn,
  offer,
} from "chrome-vault/test/e2e/making-a-password";
import { site } from "chrome-vault/test/e2e/pages-that-sign-in";
import {
  changeOfAPassword,
  formsWithoutTheOffer,
  pagesWithoutALogin,
  signUp,
  signUpOfTwelveCharacters,
  signUpThatIsRefused,
  signUpThatIsTakenAway,
  twoSignUps,
} from "chrome-vault/test/e2e/pages-that-sign-up";
import { PagesUnderTheParts } from "chrome-vault/test/e2e/pages-under-the-parts";
import {
  boxOf,
  pressInTheBox,
  untilTheBoxIsGone,
  untilTheBoxSays,
} from "chrome-vault/test/e2e/parts-in-a-page";
import { recordTheParts } from "chrome-vault/test/e2e/parts-that-come-and-go";
import { PressesOnTheParts } from "chrome-vault/test/e2e/presses-on-the-parts";
import { whoseLoginIsAsked } from "chrome-vault/test/e2e/question-of-a-login";
import { RowsOfTheMenu } from "chrome-vault/test/e2e/rows-of-the-menu";
import {
  SitesOfATab,
  anotherSite,
  besideTheSite,
  siteOfTheLogin,
} from "chrome-vault/test/e2e/sites-of-a-tab";
import { entryOf } from "chrome-vault/test/match-devices";
import { milliseconds } from "code-checks/values/time";
import type { Page } from "puppeteer-core";

const folderOfTheScreens = process.env.SHOTS_DIR;
const nameOfTheOffer = "vault: 눌러서 새 비밀번호 만들기";
const typed = "typed by hand 1!";
const addressOfTheCase = `${siteOfTheLogin}/case` as const;
const home = `${siteOfTheLogin}/home` as const;
const aMoment = milliseconds.of(400);

const chromium = new ChangingBrowser();
const sites = new SitesOfATab(chromium);

let step = 0;
const log = (told: string) => {
  step += 1;
  console.log(`  ${String(step).padStart(2)}. ${told}`);
};

const loginAt = (url: string) =>
  ({
    ...entryOf("쇼핑몰", "held before"),
    url,
    username: "kim",
  }) satisfies Entry;

const tabWith = (body: string) => {
  sites.give("/case", body);
  return sites.tabAt(addressOfTheCase);
};

const valuesOf = (page: Page) =>
  page.$$eval("input", (inputs) =>
    Object.fromEntries(inputs.map(({ id, value }) => [id, value])),
  );

async function capture(page: Page, name: string) {
  if (folderOfTheScreens === undefined) return;
  const file = path.join(folderOfTheScreens, `${name}.png`);
  await page.screenshot({ path: file });
}

async function onlyLogin() {
  const [login, ...more] = await chromium.entries();
  assert.ok(login);
  assert.equal(more.length, 0);
  return login;
}

async function offersWhereThePageHasNoLogin() {
  await chromium.hold([loginAt(anotherSite)]);
  for (const [name, { body, offers }] of Object.entries(pagesWithoutALogin)) {
    const page = await tabWith(body);
    assert.deepEqual(
      await namesOfTheIcons(page),
      Object.fromEntries(offers.map((field) => [field, nameOfTheOffer])),
      name,
    );
    const [field] = offers;
    if (field !== undefined) {
      await openTheListIn(page, `#${field}`);
      assert.deepEqual(await rowsOn(page), [offer], name);
    }
    await page.close();
  }

  await chromium.hold([loginAt(besideTheSite)]);
  const beside = await tabWith(signUp);
  await sleep(aMoment);
  assert.deepEqual(await namesOfTheIcons(beside), {});
  await beside.close();

  await chromium.hold([loginAt(siteOfTheLogin)]);
  const page = await tabWith(signUp);
  assert.deepEqual(await namesOfTheIcons(page), {});
  await page.close();
  log("금고에 로그인이 없는 사이트의 새 비밀번호 칸에서만 만들기를 내놓음");
}

async function keepsAKeptLoginFromTheFieldsForANewPassword() {
  const fills = new FillsBesideNewPasswords(chromium, sites);
  await fills.goIntoAFieldForThePresentPasswordAlone();
  log("금고의 로그인은 지금 비밀번호를 받는 첫 칸에만 채워짐");
  await fills.leaveAFormForASecondAccount();
  log("둘째 계정의 가입 양식은 그대로이고, 팝업이 까닭을 말함");
  await fills.sayWhyLongEnoughToBeRead();
  log("그 까닭은 읽을 만큼 오래 보였다가 사라짐");
  await fills.sayNothingOfANewPasswordAfterAFill();
  log("로그인 양식은 채워지고, 팝업이 새 비밀번호의 까닭을 말하지 않음");
  await fills.reachTheFormThatSignsIn();
  log("가입 양식 아래의 로그인 양식은 팝업, 아이콘, 목록의 줄로 채워짐");
  await fills.followTheNameTypedInTheFormThatSignsIn();
  log("그 로그인 양식에 적힌 아이디의 로그인은 목록 없이 채워짐");
  await fills.passAFieldThatIsOutOfSight();
  log("보이지 않는 비밀번호 칸은 건너뜀");
  await fills.writeTheUserNameWhereNoPasswordIsAskedFor();
  log("비밀번호 칸이 없는 화면에는 아이디를 채움");
  await fills.sayThatAPageHasNoField();
  log("칸이 없는 화면에서는 팝업이 칸을 찾지 못했다고 잠깐 말함");
  await fills.writeAMadeLoginIntoTheFormThatIsShownAgain();
  log("가입이 거절된 뒤에는 만든 로그인이 두 비밀번호 칸에 다 채워짐");

  const icons = new IconsBesideNewPasswords(chromium, sites);
  await icons.standWhereAKeptLoginGoes();
  log("아이콘은 금고의 로그인이 채워지는 칸에만 섬");
  await icons.fillTheMadeLoginBesideAKeptOne();
  log("만든 로그인 곁에 금고의 로그인이 있으면 가입 양식은 만든 것만 채움");
  await icons.listTheMadeLoginsAlone();
  log("만든 로그인이 둘이면 목록에 그 둘만 있음");
}

async function fillsAMadeLoginWhereItSignsIn() {
  const fills = new FillsOfAMadeLogin(chromium, sites);
  await fills.prepare();
  await fills.goIntoTheFormOfThePressedField();
  log("만든 로그인은 로그인 양식에서 누르면 거기에, 가입 양식이면 거기에 채움");
  await fills.goIntoTheFormThatSignsInFromThePopup();
  log("두 양식이 있는 화면에서 팝업은 만든 로그인을 로그인 양식에 채움");
  await fills.goIntoAFormForANewAccountThatStandsAlone();
  log(
    "가입 양식만 있으면 팝업이 만든 로그인을 첫 가입 양식의 새 비밀번호 칸에 모두 채움",
  );
  await fills.goIntoThePresentPasswordOfAChange();
  log("비밀번호를 바꾸는 양식에서는 만든 로그인이 지금 비밀번호 칸에만 채워짐");
  await fills.writeTheUserNameWhereItIsAskedForAlone();
  log("아이디만 받는 양식에는 만든 로그인의 아이디만 채움");
  await fills.goIntoTheSecondOfTwoForms();
  log("로그인 양식이 둘이면 만든 로그인도 누른 양식, 커서가 있는 양식에 채움");
}

async function keepsThePasswordAndFillsIt() {
  await chromium.hold([]);
  const page = await tabWith(signUp);
  await page.type("#user", "kim");
  await openTheListIn(page, "#again");
  await capture(page, "offer");
  await recordTheParts(page);
  await pressInTheList(page, offer);
  await untilTheBoxSays(page, isMade);
  await capture(page, "made");
  assert.equal((await boxOf(page))?.button, "닫기");
  await isAtTheUpperRight(page);

  const { password } = await onlyLogin();
  const { title, url, username, company } = await onlyLogin();
  assert.deepEqual(
    [title, url, username, company],
    [site, siteOfTheLogin, "kim", undefined],
  );
  assert.match(password, /^[a-zA-Z0-9!@#$]{15}$/u);
  assert.deepEqual(await valuesOf(page), {
    user: "kim",
    password,
    again: password,
  });

  await untilTheBoxIsGone(page);
  await stoodForFourSecondsAfterTheFill(page, password);

  await page.click("#send");
  await waitUntil("the next page", () => page.url() === home);
  assert.equal(await whoseLoginIsAsked(page), null);
  assert.equal((await onlyLogin()).password, password);
  await page.close();
  log("누르면 금고에 먼저 저장하고 두 칸을 채우며, 가입 뒤에 다시 묻지 않음");
}

async function offersAnotherToTheLoginThatWasMade() {
  const { password } = await onlyLogin();
  const page = await tabWith(signUp);
  await openTheListIn(page, "#password");
  assert.deepEqual(await rowsOn(page), [site, offer]);
  await capture(page, "offer-after-a-login");
  await pressTheIconIn(page, "#user");
  await waitUntil(
    "the made login is filled",
    async () => (await valuesOf(page)).password === password,
  );
  assert.equal(await rowsOn(page), null);
  await page.close();

  for (const [name, body] of Object.entries(formsWithoutTheOffer)) {
    const without = await tabWith(body);
    await pressTheIconIn(without, "#again");
    await sleep(aMoment);
    assert.equal(await rowsOn(without), null, name);
    await without.close();
  }
  log("만든 로그인이 있으면 그 로그인과 만들기를 함께 내놓음");
}

async function fitsTheFields() {
  await chromium.hold([]);
  const page = await tabWith(signUpOfTwelveCharacters);
  await makeAPasswordIn(page, "#password");
  const { password } = await onlyLogin();
  for (const kind of [/^.{12}$/u, /[a-z]/u, /[A-Z]/u, /\d/u, /[!@#$]/u])
    assert.match(password, kind);
  assert.equal((await valuesOf(page)).again, password);
  await pressInTheBox(page, "닫기");
  await untilTheBoxIsGone(page);
  await page.close();
  log("칸이 받는 글자 수에 맞추고, 닫기를 누르면 알림이 사라짐");
}

async function fillsAsTypingDoes() {
  await chromium.hold([]);
  const page = await tabWith(twoSignUps);
  await page.evaluate(() => {
    for (const heard of ["input", "change"])
      document.addEventListener(heard, ({ target }) => {
        if (!(target instanceof HTMLInputElement)) return;
        const before = document.body.dataset.heard ?? "";
        document.body.dataset.heard = `${before}${target.id} ${heard},`;
      });
  });
  await makeAPasswordIn(page, "#second-again");
  assert.equal(
    await page.$eval("body", (body) => body.dataset.heard),
    "second input,second change,second-again input,second-again change,",
  );
  await page.close();

  await chromium.hold([]);
  const change = await tabWith(changeOfAPassword);
  await change.type("#password", typed);
  await makeAPasswordIn(change, "#next");
  const made = await onlyLogin();
  assert.deepEqual(await valuesOf(change), {
    password: typed,
    next: made.password,
    again: made.password,
  });
  await change.close();

  await chromium.hold([]);
  const join = await tabWith(signUp);
  await join.type("#password", typed);
  await makeAPasswordIn(join, "#again");
  const { password } = await onlyLogin();
  assert.deepEqual(await valuesOf(join), {
    user: "",
    password,
    again: password,
  });
  await join.close();
  log("누른 양식의 새 비밀번호 칸만, 입력한 것처럼 채움");
}

async function takesTheUserNameThatIsSent() {
  await chromium.hold([]);
  const page = await tabWith(signUpThatIsRefused);
  sites.give("/refused", signUp);
  await makeAPasswordIn(page, "#password");
  const first = await onlyLogin();
  await page.type("#user", "kim");
  await page.click("#send");
  await waitUntil("the refusal", () => page.url().endsWith("/refused"));
  await waitUntil(
    "the login has its user name",
    async () => (await onlyLogin()).username === "kim",
  );

  await makeAPasswordIn(page, "#password");
  assert.equal((await chromium.entries()).length, 2);
  await page.type("#user", "kim");
  await page.click("#send");
  await waitUntil("the next page", () => page.url() === home);
  assert.equal(await whoseLoginIsAsked(page), null);
  const { id, username, password, passwordKept } = await onlyLogin();
  assert.deepEqual([id, username], [first.id, "kim"]);
  assert.notEqual(password, first.password);
  assert.ok(JSON.stringify(passwordKept).includes(first.password));
  await page.close();
  log("나중에 입력한 아이디를 받고, 거절된 뒤 다시 만들어도 로그인은 하나임");
}

async function saysThatNothingWasMade() {
  await chromium.hold([]);
  const gone = await tabWith(signUpThatIsTakenAway);
  await openTheListIn(gone, "#password");
  await pressInTheList(gone, offer);
  await untilTheBoxSays(gone, isNotMade);
  assert.equal((await chromium.entries()).length, 1);
  await gone.close();

  await chromium.hold([]);
  const [page, closed] = [await tabWith(signUp), await tabWith(signUp)];
  const away = `${chromium.folderOfTheHosts}-away` as const;
  for (const each of [closed, page]) {
    await openTheListIn(each, "#password");
    fs.renameSync(chromium.folderOfTheHosts, away);
    await pressInTheList(each, offer);
    await untilTheBoxSays(each, isNotMade);
    assert.deepEqual(await namesOfTheIcons(each), { password: nameOfTheOffer });
    if (each === closed) {
      await pressTheIconIn(each, "#password");
      await sleep(aMoment);
      const box = await boxOf(each);
      assert.ok(box);
      assert.equal(await isUnderTheField(each, box, "#password"), true);
      await pressInTheBox(each, "닫기");
      await untilTheBoxIsGone(each);
      assert.deepEqual(await namesOfTheIcons(each), {});
    }
    fs.renameSync(away, chromium.folderOfTheHosts);
  }
  await closed.close();
  await capture(page, "not-made");
  assert.deepEqual(await valuesOf(page), { user: "", password: "", again: "" });
  assert.deepEqual(await chromium.entries(), []);

  await openTheListIn(page, "#password");
  assert.equal(await boxOf(page), null);
  const came = loginAt(siteOfTheLogin);
  await chromium.hold([came]);
  await pressInTheList(page, offer);
  await untilTheBoxSays(page, isNotMade);
  assert.deepEqual(await valuesOf(page), { user: "", password: "", again: "" });
  assert.deepEqual(await chromium.entries(), [came]);
  assert.deepEqual(Object.keys(await namesOfTheIcons(page)), ["password"]);
  assert.equal((await boxOf(page))?.text, isNotMade);
  await pressTheIconIn(page, "#password");
  await untilTheBoxIsGone(page);
  assert.deepEqual(await namesOfTheIcons(page), {});
  assert.deepEqual(await valuesOf(page), { user: "", password: "", again: "" });
  await page.close();
  log("저장하거나 채우지 못하면 그렇게 말하고, 그 사이 온 로그인은 그대로 둠");
}

async function countsThePressesOfAPersonAlone() {
  await chromium.hold([]);
  const tricks = {
    "a made click": () => {
      document
        .querySelector("vault-inline-menu")
        ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    },
    "the opacity of the document": () => {
      document.documentElement.style.opacity = "0.1";
    },
    "an element above": () => {
      const cover = document.createElement("div");
      cover.style.cssText =
        "position:fixed;inset:0;z-index:2147483647;background:#fff";
      document.documentElement.append(cover);
    },
  };
  for (const [name, trick] of Object.entries(tricks)) {
    const page = await tabWith(signUp);
    await openTheListIn(page, "#password");
    await page.evaluate(trick);
    if (name !== "a made click") await pressInTheList(page, offer);
    await sleep(aMoment);
    assert.deepEqual(await chromium.entries(), [], name);
    assert.equal((await valuesOf(page)).password, "", name);
    await page.close();
  }
  log("페이지가 대신 누르거나 가리고 누르게 하지 못함");
}

async function standsAwayFromTheForm() {
  const box = new BoxOfAMadePassword(chromium, sites);
  await box.leavesTheButtonUnderTheFieldFree();
  log("알림이 떠 있는 동안 누른 칸 바로 아래의 가입 버튼을 누를 수 있음");
  await box.staysInItsCornerOfTheWindow();
  log("페이지를 스크롤하고 창의 크기를 바꿔도 알림은 창의 오른쪽 위에 있음");
  await box.goesWhenAQuestionComes();
  log("입력한 로그인을 저장할지 물으면 알림이 사라짐");
}

async function lightsOneRowOfTheMenu() {
  const rows = new RowsOfTheMenu(chromium, sites);
  await rows.prepare();
  await rows.takeTheFocusFromAPointerThatMoves();
  log("포인터가 지나간 줄만 강조되고, Enter 는 그 줄을 누름");
  await rows.followTheArrowKeysAndThePointerInTurn();
  log(
    "화살표 키로 옮기면 그 줄만, 포인터를 다시 움직이면 다시 그 아래 줄만 강조됨",
  );
  await rows.stayWhereTheyAreUnderAPointerThatRests();
  log("가만히 있는 포인터 아래로 줄이 와도 강조된 줄은 그대로임");
  await rows.keepTheFocusWhenThePointerLeaves();
  log("포인터가 목록을 벗어나면 마지막 줄이 강조된 채로 있음");
}

async function drawsThePartsInTheLookOfTheDevice() {
  const colors = new LooksOfTheParts(chromium, sites);
  await colors.prepare();
  await colors.areThoseOfThePopupAtRest();
  log("목록, 상자, 물음의 색이 밝은 화면과 어두운 화면에서 팝업의 색과 같음");
  await colors.showThePointerAndTheFocus();
  log("포인터와 키보드의 포커스가 있는 줄과 버튼이 두 화면에서 드러남");
  await colors.followTheDeviceWhileOpen();
  log("열려 있는 동안 기기의 화면이 바뀌면 색이 따라가고 포커스는 그대로임");
  await colors.areNotThoseOfThePage();
  log(
    "페이지의 색, 색 구성, 팝업의 변수에 준 값은 목록, 상자, 물음의 색을 바꾸지 못함",
  );
}

async function takesAMultiplePressAndAHeldKeyAsOne() {
  const pages = new PagesUnderTheParts(chromium, sites);
  const presses = new PressesOnTheParts(pages);
  await presses.areOneWhereTheyAreCountedTogether();
  log("목록과 상자를 두 번, 세 번 눌러도 둘째부터는 아래의 버튼에 닿지 않음");
  await presses.doNotReachThePartThatCameUnderThem();
  log("둘째 누름이 그 자리에 새로 뜬 상자를 닫지 않음");
  await presses.reachThePageAfterOneThatIsCountedAnew();
  log("새로 세는 누름부터는 페이지에 닿음");

  const held = new KeysHeldOnTheParts(pages);
  await held.areOnePress();
  log("누르고 있는 Enter, Tab, Escape 는 한 번 누른 것과 같음");
  await held.doNotReachThePartThatGotTheFocus();
  log("누르고 있는 Enter 가 포커스를 받은 상자를 닫지 않음");
  await held.areKeptAlsoAfterAnotherKey();
  log("누르고 있는 동안 다른 키를 눌러도 양식이 보내지지 않음");
  await held.letALetterThroughMeanwhile();
  log("누르고 있는 동안 누른 글자는 페이지에 닿고 칸에 들어감");
  await held.reachThePageOnceTheyArePressedAnew();
  log("뗐다가 다시 누른 키는 페이지에 닿음");
  await held.moveTheFocusAtEachRepeatOfAnArrow();
  log("누르고 있는 화살표 키는 목록의 줄을 차례로 지나감");
}

async function leavesTheMenuWithTheKeyboard() {
  const keys = new KeysThatLeaveTheMenu(
    new PagesUnderTheParts(chromium, sites),
  );
  await keys.goThroughTheRows();
  log("Tab 은 줄을 차례로 지나고, 끝에서는 목록을 닫고 칸으로 돌아옴");
  await keys.goOnInADialogThatTakesTheFocusBack();
  log("포커스를 되가져가는 대화 상자에서도 Tab 과 Escape 가 목록을 닫음");
  await keys.giveTheFocusToTheField();
  log("Escape 는 목록을 닫고 칸에 포커스를 둠");
  await keys.leaveADialogOpen();
  log("목록을 닫은 Escape 는 사이트의 대화 상자를 닫지 않음");
  await keys.leaveTheFocusOnAnotherThing();
  log("포커스가 다른 곳에 있으면 Escape 는 목록만 닫음");
}

async function isPressedByTheKeyboard() {
  await chromium.hold([]);
  const away = await tabWith(signUp);
  await openTheListIn(away, "#password");
  await new PagesUnderTheParts(chromium, sites).whileTheHostIsAway(async () => {
    await away.keyboard.press("Enter");
    await untilTheBoxSays(away, isNotMade);
  });
  assert.equal((await boxOf(away))?.hasTheFocus, true);
  await away.close();

  for (const press of ["the return key", "a pointer"]) {
    await chromium.hold([]);
    const page = await tabWith(signUp);
    await openTheListIn(page, "#password");
    if (press === "a pointer") await pressInTheList(page, offer);
    else await page.keyboard.press("Enter");
    await untilTheBoxSays(page, isMade);
    assert.equal(await idOfTheFocus(page), "again", press);
    assert.equal((await boxOf(page))?.role, "status", press);
    if (press === "the return key") {
      await page.keyboard.press("Tab");
      assert.equal(await idOfTheFocus(page), "send");
      assert.equal((await boxOf(page))?.text, isMade);
    }
    await page.close();
  }
  log("만들었다는 알림은 포커스를 받지 않고, 만들지 못했다는 알림은 받음");
}

async function offersNothingAfterTheBrowserWasClosed() {
  await onlyLogin();
  await chromium.end();
  await chromium.start();
  await chromium.unlockWithoutAPage();
  const page = await tabWith(signUp);
  assert.deepEqual(await namesOfTheIcons(page), {});
  await page.close();
  await new FillsOfAMadeLogin(
    chromium,
    sites,
  ).leaveAFormForANewAccountOnceTheBrowserWasClosed();
  log("브라우저를 닫았다 열면 만든 로그인도 다른 로그인과 같음");
}

async function makesNothingWhileLocked() {
  await chromium.hold([]);
  const script = await chromium.script();
  await script.evaluate(() => chrome.storage.session.remove("dek"));
  const page = await tabWith(signUp);
  assert.deepEqual(Object.values(await namesOfTheIcons(page)), [
    "vault: 눌러서 잠금 해제",
    "vault: 눌러서 잠금 해제",
    "vault: 눌러서 잠금 해제",
  ]);
  await pressTheIconIn(page, "#password");
  await sleep(aMoment);
  assert.equal(await rowsOn(page), null);
  assert.deepEqual(await chromium.entries(), []);
  await page.close();
  log("잠긴 금고는 만들기를 내놓지 않고 잠금 해제부터 하게 함");
}

chromium.prepare();
try {
  await chromium.start();
  await chromium.hold([]);
  await chromium.unlockWithoutAPage();
  await offersWhereThePageHasNoLogin();
  await keepsThePasswordAndFillsIt();
  await offersAnotherToTheLoginThatWasMade();
  await fitsTheFields();
  await fillsAsTypingDoes();
  await takesTheUserNameThatIsSent();
  await keepsAKeptLoginFromTheFieldsForANewPassword();
  await fillsAMadeLoginWhereItSignsIn();
  await saysThatNothingWasMade();
  await countsThePressesOfAPersonAlone();
  await standsAwayFromTheForm();
  await lightsOneRowOfTheMenu();
  await drawsThePartsInTheLookOfTheDevice();
  await takesAMultiplePressAndAHeldKeyAsOne();
  await leavesTheMenuWithTheKeyboard();
  await isPressedByTheKeyboard();
  await offersNothingAfterTheBrowserWasClosed();
  await makesNothingWhileLocked();
  assert.deepEqual(chromium.errors, []);
  console.log("made password: ok");
} finally {
  await chromium.remove();
}
