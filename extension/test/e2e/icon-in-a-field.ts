import assert from "node:assert/strict";
import path from "node:path";

import type { Entry } from "chrome-vault/src/vault";
import {
  ChangingBrowser,
  pixelsOfAPage,
  sleep,
  waitUntil,
} from "chrome-vault/test/e2e/changing-browser";
import type { PixelsOfAPage } from "chrome-vault/test/e2e/changing-browser";
import { FillsAtAField } from "chrome-vault/test/e2e/fills-at-a-field";
import { FillsOfAnotherDevice } from "chrome-vault/test/e2e/fills-of-another-device";
import { pressTheIconIn } from "chrome-vault/test/e2e/list-at-a-field";
import { theIconHasOneLook } from "chrome-vault/test/e2e/look-of-the-icon";
import { iconsOf } from "chrome-vault/test/e2e/parts-in-a-page";
import {
  SitesOfATab,
  siteOfTheLogin,
} from "chrome-vault/test/e2e/sites-of-a-tab";
import { TypedNamesAtAPress } from "chrome-vault/test/e2e/typed-names-at-a-press";
import { UnlocksAfterAPress } from "chrome-vault/test/e2e/unlocks-after-a-press";
import { entryOf } from "chrome-vault/test/match-devices";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";
import type { Page } from "puppeteer-core";

interface FieldOfAPage {
  body: string;
  pixels: PixelsOfAPage;
}

interface FieldThatChanges {
  body: string;
  acts: [act: (page: Page) => Promise<unknown>, pixels: PixelsOfAPage][];
}

const folderOfTheScreens = process.env.SHOTS_DIR;
const addressOfTheCase = `${siteOfTheLogin}/case` as const;
const wideWindow = { width: 1000, height: 300 };
const narrowWindow = { width: 600, height: 300 };
const untilThePageWasLookedAt = milliseconds.of(600);
const atTheSide = pixelsOfAPage.of(8);
const besideTheButton = pixelsOfAPage.of(46);

const chromium = new ChangingBrowser();
const sites = new SitesOfATab(chromium);

let step = 0;
const log = (told: string) => {
  step += 1;
  console.log(`  ${String(step).padStart(2)}. ${told}`);
};

const login = {
  ...entryOf("쇼핑몰", "held before"),
  url: siteOfTheLogin,
  username: "kim",
} satisfies Entry;

const inTheField = "position:absolute;top:0;height:40px;padding:0;border:0";
const passwordField = 'id="password" type="password"';

const buttonAt = (place: string) =>
  `<button type="button" class="show" style="${inTheField};${place}" onclick="document.body.dataset.pressed = 'yes'">보기</button>` as const;

const button = buttonAt("right:8px;width:30px");

const pictureWith = (style: string) =>
  `<img alt="" src="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>" style="${inTheField};right:4px;width:20px;${style}">` as const;

const fieldWith = (after: string, attributes = passwordField) =>
  `<div class="field" style="position:relative;width:300px;height:40px"><input ${attributes} placeholder="입력" style="box-sizing:border-box;width:100%;height:100%">${after}</div>` as const;

const shownWhere = (selector: string) =>
  `<style>.show{display:none}${selector}{display:block}</style>${fieldWith(button)}` as const;

const whatAFieldHolds = {
  nothing: { body: fieldWith(""), pixels: atTheSide },
  "a button before the side": {
    body: fieldWith(button),
    pixels: besideTheButton,
  },
  "a button at the side": {
    body: fieldWith(buttonAt("right:0;width:54px")),
    pixels: pixelsOfAPage.of(62),
  },
  "a button over the side": {
    body: fieldWith(buttonAt("right:-41px;width:58px")),
    pixels: pixelsOfAPage.of(25),
  },
  "a button in the space beside the icon": {
    body: fieldWith(buttonAt("right:0;width:6px")),
    pixels: pixelsOfAPage.of(14),
  },
  "a button under the left part of the icon": {
    body: fieldWith(buttonAt("right:24px;width:26px")),
    pixels: pixelsOfAPage.of(58),
  },
  "a picture": {
    body: fieldWith(pictureWith("")),
    pixels: pixelsOfAPage.of(32),
  },
  "two buttons side by side": {
    body: fieldWith(
      buttonAt("right:6px;width:24px") + buttonAt("right:36px;width:24px"),
    ),
    pixels: pixelsOfAPage.of(68),
  },
  "two buttons with room between them": {
    body: fieldWith(
      buttonAt("right:6px;width:24px") + buttonAt("right:80px;width:30px"),
    ),
    pixels: pixelsOfAPage.of(38),
  },
  "a button far from the side": {
    body: fieldWith(buttonAt("right:60px;width:30px")),
    pixels: atTheSide,
  },
  "a button from the left half": {
    body: fieldWith(buttonAt("right:8px;width:152px")),
    pixels: atTheSide,
  },
  "a picture that lets the pointer through": {
    body: fieldWith(pictureWith("pointer-events:none")),
    pixels: atTheSide,
  },
  "a link over the field": {
    body: fieldWith(
      `<a href="/home" style="${inTheField};right:0;width:300px"></a>`,
    ),
    pixels: atTheSide,
  },
  "a label around the field": {
    body: `<label style="display:block">${fieldWith("")}</label>` as const,
    pixels: atTheSide,
  },
} satisfies Record<string, FieldOfAPage>;

const whatHappensToAField = {
  "the page adds a button and takes it out": {
    body: `${fieldWith("")}<template>${button}</template>` as const,
    acts: [
      [
        (page) =>
          page.$eval("template", ({ content }) =>
            document.querySelector(".field")?.append(content.cloneNode(true)),
          ),
        besideTheButton,
      ],
      [
        (page) => page.$eval(".field .show", (shown) => shown.remove()),
        atTheSide,
      ],
    ],
  },
  "the page shows a button that it held hidden": {
    body: fieldWith(button.replace("<button", "<button hidden")),
    acts: [
      [
        (page) =>
          page.$eval(".show", (shown) => shown.removeAttribute("hidden")),
        besideTheButton,
      ],
    ],
  },
  "the page makes the field narrower": {
    body: fieldWith(""),
    acts: [
      [
        (page) =>
          page.$eval(".field", (field) =>
            field.setAttribute("style", "width:200px;height:40px"),
          ),
        atTheSide,
      ],
    ],
  },
  "a text comes and goes": {
    body: shownWhere("input:not(:placeholder-shown) ~ .show"),
    acts: [
      [(page) => page.type("#password", "a"), besideTheButton],
      [(page) => page.keyboard.press("Backspace"), atTheSide],
    ],
  },
  "the focus comes and goes": {
    body: shownWhere("input:focus ~ .show"),
    acts: [
      [(page) => page.focus("#password"), besideTheButton],
      [(page) => page.mouse.click(500, 250), atTheSide],
    ],
  },
  "the person moves the page to the field": {
    body: `<div style="height:2000px"></div>${fieldWith(button)}` as const,
    acts: [[(page) => page.mouse.wheel({ deltaY: 3000 }), besideTheButton]],
  },
  "the window gets narrower": {
    body: shownWhere("@media (max-width:700px){.show{display:block}} .none"),
    acts: [[(page) => page.setViewport(narrowWindow), besideTheButton]],
  },
} satisfies Record<string, FieldThatChanges>;

async function tabWith(body: string) {
  sites.give("/case", body);
  const page = await sites.tab();
  await page.setViewport(wideWindow);
  await page.goto(addressOfTheCase);
  await page.bringToFront();
  return page;
}

async function capture(page: Page, name: string) {
  if (folderOfTheScreens === undefined) return;
  const file = path.join(folderOfTheScreens, `${name}.png`);
  await page.screenshot({ path: file });
}

async function placesOfTheIcons(page: Page) {
  const fields = await page.$$eval("input", (inputs) =>
    inputs.map((input) => {
      const { right, top, height } = input.getBoundingClientRect();
      return { right, halfway: top + height / 2 };
    }),
  );
  const icons = (await iconsOf(page)).map(({ place }) => ({
    right: plain(place.x) + plain(place.width),
    halfway: plain(place.y) + plain(place.height) / 2,
  }));
  return fields.map((field) => {
    const icon = icons.find(({ halfway }) => halfway === field.halfway);
    return icon === undefined ? null : Math.round(field.right - icon.right);
  });
}

const untilTheIconsStandAt = (page: Page, ...wanted: PixelsOfAPage[]) =>
  waitUntil(
    `the icons at ${JSON.stringify(wanted)}`,
    async () =>
      JSON.stringify(await placesOfTheIcons(page)) === JSON.stringify(wanted),
  );

async function standsBesideWhatAFieldHolds() {
  for (const [name, { body, pixels }] of Object.entries(whatAFieldHolds)) {
    const page = await tabWith(body);
    await untilTheIconsStandAt(page, pixels);
    await capture(page, name);
    await page.close();
  }
  log("칸의 끝에 있는 것의 왼쪽에 서고, 없으면 칸의 끝에 섬");
}

async function leavesThePressesApart() {
  const page = await tabWith(fieldWith(button));
  await untilTheIconsStandAt(page, besideTheButton);
  const typed = () => page.$eval("input", ({ value }) => value);
  await page.click(".show");
  assert.equal(await page.$eval("body", (body) => body.dataset.pressed), "yes");
  assert.equal(await typed(), "");
  await pressTheIconIn(page, "#password");
  await waitUntil(
    "the login is filled",
    async () => (await typed()) === login.password,
  );
  await page.close();
  log("사이트의 버튼과 아이콘이 저마다 눌림");
}

async function followsWhatHappens() {
  for (const { body, acts } of Object.values(whatHappensToAField)) {
    const page = await tabWith(body);
    await waitUntil("the icon", async () => (await iconsOf(page)).length === 1);
    for (const [act, pixels] of acts) {
      await sleep(untilThePageWasLookedAt);
      await act(page);
      await untilTheIconsStandAt(page, pixels);
    }
    await page.close();
  }
  log("칸의 끝에 버튼이 생기고 없어지면 따라 움직임");
}

async function standsBesideTheButtonsWhileLocked() {
  const script = await chromium.script();
  await script.evaluate(() => chrome.storage.session.remove("dek"));
  const page = await tabWith(
    fieldWith(button, 'id="user" type="text"') + fieldWith(button),
  );
  await untilTheIconsStandAt(page, besideTheButton, besideTheButton);
  await capture(page, "a locked vault");
  await page.close();
  log("잠긴 금고에서도 아이디 칸과 비밀번호 칸 모두 비켜 섬");
}

const wordsOfTheStates = {
  fills: "채울 수 있는 칸",
  "is locked": "잠긴 금고",
} as const;

async function keepsItsColors(state: keyof typeof wordsOfTheStates) {
  const page = await tabWith(fieldWith(""));
  await untilTheIconsStandAt(page, atTheSide);
  await theIconHasOneLook(page, state);
  await page.close();
  log(
    `${wordsOfTheStates[state]}: 아이콘의 색은 기기가 어두운 화면을 쓸 때도 같음`,
  );
}

async function followsTheTypedName() {
  await chromium.unlockWithoutAPage();
  const names = new TypedNamesAtAPress(chromium, sites);
  await names.fillTheLoginOfTheTypedName();
  log("비밀번호 칸이 비어 있으면 적힌 아이디의 로그인이 목록 없이 채워짐");
  await names.goBeforeANameThatThePageShows();
  log("화면에 다른 아이디가 보여도 적힌 아이디의 로그인이 채워짐");
  await names.openTheMenuOverAPassword();
  log("비밀번호 칸에 글자가 있으면 목록이 적힌 아이디의 줄에서 시작함");
  await names.openTheMenuWhereNoFillFollows();
  log("적힌 아이디의 로그인이 하나가 아니거나 비밀번호 칸이 없으면 목록이 뜸");
  await names.followThePageWhereNoNameIsTyped();
  log(
    "적힌 아이디가 없으면 화면에 보이는 아이디의 로그인이 채워지고, 보이지 않거나 여럿이면 목록이 뜸",
  );
  await names.openTheMenuOfAnUnsureLogin();
  log("비밀번호가 확실하지 않은 로그인은 적힌 아이디여도 두 줄에서 고름");
  await names.fillTheOneLoginOverAnotherName();
  log("하나뿐인 로그인은 다른 아이디가 적혀 있어도 채워짐");
  await names.readTheFormOfThePressedFieldAlone();
  log("다른 양식에 적힌 것과 상관없이 누른 칸의 양식을 읽고 거기에 채움");
  await names.leaveANameOfAnotherFormOutOfAnEmptyOne();
  log(
    "빈 둘째 양식에서 누르면 첫 양식에 적힌 아이디는 로그인을 고르지 않아, 화면의 글이 고르거나 목록이 뜸",
  );
  await names.openTheMenuOverAPasswordForANewAccount();
  log("가입 양식의 비밀번호 칸 하나에라도 글자가 있으면 목록이 뜸");
}

async function fillsWhereItStarts() {
  const fills = new FillsAtAField(chromium, sites);
  await fills.writeIntoThePlaceWhereTheyStart();
  log(
    "아이콘은 누른 칸의 양식을, 팝업은 커서가 있는 곳이나 첫 로그인 양식을 채움",
  );
  await fills.followARowOfTheMenuOfTheSecondForm();
  log("둘째 로그인 양식에서 연 목록의 줄은 둘째 양식을 채움");
}

async function goesOnAfterTheUnlockThatItAskedFor() {
  const unlocks = new UnlocksAfterAPress(chromium, sites);
  await unlocks.fillTheOneLoginOfASite();
  log("아이콘이 연 팝업에서 금고를 열면 하나뿐인 로그인이 채워짐");
  await unlocks.fillTheLoginThatThePageNames();
  log("로그인이 여럿이어도 화면에 아이디가 보이는 로그인이 목록 없이 채워짐");
  await unlocks.followTheTypedName();
  log("적힌 아이디가 있으면 금고를 연 뒤에도 그 로그인을 따름");
  await unlocks.fillTheSecondOfTwoForms();
  log("둘째 로그인 양식에서 눌러 금고를 열면 둘째 양식이 채워짐");
  await unlocks.openTheMenuOfSeveralLogins();
  log("로그인이 여럿이면 목록이 뜨고, 다음 Enter 가 첫 줄을 채움");
  await unlocks.pressTheFirstRowWithAKeyLetGoBefore();
  log("팝업에서 이미 뗀 Enter 는 페이지의 첫 누름부터 첫 줄을 채움");
  await unlocks.openTheMenuThatOffersANewPassword();
  log("새 비밀번호 칸에서는 만들기를 내놓는 목록이 뜨고 아무것도 만들지 않음");
  await unlocks.openTheMenuThatOffersToChangeAPassword();
  log(
    "로그인이 없으면 비밀번호를 바꾸는 양식의 새 비밀번호 칸에서도 목록이 뜸",
  );
  await unlocks.sayWhyAFormForASecondAccountGetsNothing();
  log("둘째 계정의 가입 양식은 그대로이고, 팝업이 목록과 함께 까닭을 말함");
  await unlocks.sayWhyAFieldForTheUserNameBesideNewPasswordsGetsNothing();
  log("가입 양식 곁의 아이디 칸에서 눌러도 팝업이 까닭을 말함");
  await unlocks.sayWhyLongEnoughToBeRead();
  log("그 까닭은 읽을 만큼 오래 보였다가 사라짐");
  await unlocks.keepTheBoxThatAsksForAnotherPress();
  log(
    "만들지 못했다는 상자는 금고를 연 뒤에도 남고, 아이콘을 다시 누르면 없어짐",
  );
  await unlocks.sayNothingOfALoginThatDoesNotFitThePage();
  log("화면에 맞는 로그인이 없으면 까닭을 말하지 않음");
  await unlocks.fillThePresentPasswordOfAFormThatChangesIt();
  log("비밀번호를 바꾸는 양식은 새 칸에서 눌러도 지금 비밀번호가 채워짐");
  await unlocks.openTheMenuOfThePresentPassword();
  log("로그인이 둘이면 지금 비밀번호 칸에서 두 줄의 목록이 뜸");
  await unlocks.sayNothingOfAFormThatWent();
  log("누른 양식이 없어졌으면 까닭을 말하지 않음");
  await unlocks.leaveAPopupWithAMessageOpen();
  log("목록 위에 알릴 것이 있는 팝업은 채운 뒤에도 남음");
  await unlocks.showTheListWhereThePageHasNothingToGoOnTo();
  log("이어서 할 것이 없으면 팝업의 목록이 나오고 페이지는 그대로임");
  await unlocks.leaveThePageAfterAnUnlockElsewhere();
  log("다른 곳에서 연 금고는 페이지를 그대로 두고, 아이콘을 다시 누르면 채움");
  await unlocks.goOnAfterAnAskingThatEnded();
  log(
    "다른 기기에 묻다 끝나 열린 팝업도 이어서 채우거나 목록을 띄우고 상자가 없어짐. 다른 탭 위에 열린 팝업은 물은 페이지를 그대로 둠",
  );
  await unlocks.keepTheBoxOfAnAskingWithNothingToGoOnTo();
  log("묻다 끝난 뒤에 이어서 할 것이 없으면 팝업의 목록이 나오고 상자가 남음");
}

async function fillsTheLoginOfAnotherDevice() {
  const fills = new FillsOfAnotherDevice(chromium, sites);
  await fills.goIntoNoFieldForANewPassword();
  log(
    "다른 기기가 준 로그인은 가입 양식에 채워지지 않고 상자가 그렇게 말하며, 아래의 로그인 양식에는 채워짐",
  );
  await fills.goIntoTheSecondOfTwoForms();
  log(
    "둘째 양식에서 물은 로그인은 둘째 양식에 채워지고, 페이지가 그 양식을 새로 그렸으면 커서가 있는 양식이나 첫 양식에 채워짐",
  );
}

chromium.prepare();
try {
  await chromium.start();
  await chromium.hold([login]);
  await chromium.unlockWithoutAPage();
  await standsBesideWhatAFieldHolds();
  await leavesThePressesApart();
  await followsWhatHappens();
  await keepsItsColors("fills");
  await standsBesideTheButtonsWhileLocked();
  await keepsItsColors("is locked");
  await followsTheTypedName();
  await fillsWhereItStarts();
  await goesOnAfterTheUnlockThatItAskedFor();
  await fillsTheLoginOfAnotherDevice();
  assert.deepEqual(chromium.errors, []);
  console.log("icon in a field: ok");
} finally {
  await chromium.remove();
}
