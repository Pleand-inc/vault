import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";

import { tab as tabKind } from "chrome-vault/src/kinds-of-numbers";
import { passwordOfTheTests } from "chrome-vault/test/passkey-pages";
import {
  hostOfThePopup,
  lockTheVaultOutsideThePopup,
  openThePopupByThePressIn,
  openThePopupFromTheToolbar,
  openTheVaultInThePopup,
  pageUnderThePopup,
  popupOfTheTests,
  screensShown,
  typeTheMasterPassword,
  untilItHolds,
} from "chrome-vault/test/whole-popup";
import { plain } from "code-checks/values/kind";

const { tab } = pageUnderThePopup;
const askedToGoOn = [
  { tab: plain(tab), message: { type: "go-on-after-the-unlock" } },
];
const takesANewPassword =
  "새 비밀번호를 받는 입력란이라 채우지 않았어요. 로그인 화면에서 다시 눌러 주세요";
const turnsUntilTheBackgroundAnswered = 50;

const untilThePopupIsClosed = () =>
  untilItHolds("its end", () => popupOfTheTests.isClosed);

const placesWithAMessage = () =>
  ["#approvals", "#changed-settings", "#account-that-does-not-open"].filter(
    (place) => {
      const message = document.querySelector<HTMLElement>(place);
      return message?.hidden === false && message.textContent !== "";
    },
  );

async function goesOnAfterTheBackgroundAnswered() {
  for (let turn = 0; turn < turnsUntilTheBackgroundAnswered; turn += 1)
    await nextTurn();
  return true;
}

beforeEach(() => {
  popupOfTheTests.addressesOfTheTab.push("https://shop.example.com/login");
  popupOfTheTests.isClosed = false;
  popupOfTheTests.told.length = 0;
  pageUnderThePopup.asked.length = 0;
  pageUnderThePopup.answer = async () => true;
});

afterEach(async () => {
  await lockTheVaultOutsideThePopup();
  popupOfTheTests.addressesOfTheTab.length = 0;
  popupOfTheTests.furtherVaultsWithACard.clear();
  popupOfTheTests.aSettingWaits = false;
  hostOfThePopup.further.unread.length = 0;
});

test("the popup that a press opened asks the page to go on and closes before it shows its list", async () => {
  await openThePopupByThePressIn(tab);

  typeTheMasterPassword(passwordOfTheTests);
  await untilThePopupIsClosed();

  assert.deepEqual(pageUnderThePopup.asked, askedToGoOn);
  assert.deepEqual(popupOfTheTests.screensAtTheClose, ["screen-locked"]);
});

test("a popup that closed without its list tells nobody that the list was seen", async () => {
  await openThePopupByThePressIn(tab);

  typeTheMasterPassword(passwordOfTheTests);
  await untilThePopupIsClosed();

  assert.deepEqual(
    popupOfTheTests.told.filter((type) => type.endsWith("-seen")),
    [],
  );
});

test("a wrong master password asks the page for nothing, and the right one after it has the page go on", async () => {
  await openThePopupByThePressIn(tab);

  typeTheMasterPassword("not the master password");
  await untilItHolds(
    "a reason",
    () => document.querySelector("#unlock-msg")?.textContent !== "",
  );
  const askedAfterTheWrongOne = [...pageUnderThePopup.asked];
  typeTheMasterPassword(passwordOfTheTests);
  await untilThePopupIsClosed();

  assert.deepEqual(askedAfterTheWrongOne, []);
  assert.deepEqual(pageUnderThePopup.asked, askedToGoOn);
});

test("the popup shows its list where the page does not go on", async () => {
  const answers = {
    "a page that neither filled nor opened a menu": async () => false,
    "a page whose script does not know the message": async () => undefined,
    "a page without a script": async () => {
      throw new Error("Receiving end does not exist.");
    },
  };
  for (const [name, answer] of Object.entries(answers)) {
    pageUnderThePopup.asked.length = 0;
    pageUnderThePopup.answer = answer;
    await openThePopupByThePressIn(tab);

    await openTheVaultInThePopup(passwordOfTheTests);

    assert.deepEqual(pageUnderThePopup.asked, askedToGoOn, name);
    assert.deepEqual(screensShown(), ["screen-list"], name);
    assert.equal(popupOfTheTests.isClosed, false, name);
    await lockTheVaultOutsideThePopup();
  }
});

test("the popup says beside its list why a field for a new password took nothing, and only where the page says so", async () => {
  const answers = [
    ["takes-a-new-password", takesANewPassword],
    [false, ""],
  ] satisfies [VaultAnswerToGoOn, string][];
  for (const [answer, said] of answers) {
    document.querySelector(".toast")?.remove();
    pageUnderThePopup.answer = async () => answer;
    await openThePopupByThePressIn(tab);

    await openTheVaultInThePopup(passwordOfTheTests);

    assert.deepEqual(screensShown(), ["screen-list"], said);
    assert.equal(popupOfTheTests.isClosed, false, said);
    assert.equal(document.querySelector(".toast")?.textContent ?? "", said);
    await lockTheVaultOutsideThePopup();
  }
});

test("the popup waits five seconds for a page that does not answer, and then shows its list", async (t) => {
  pageUnderThePopup.answer = () => new Promise(() => undefined);
  await openThePopupByThePressIn(tab);
  t.mock.timers.enable({ apis: ["setTimeout"] });

  typeTheMasterPassword(passwordOfTheTests);
  await untilItHolds(
    "the question to the page",
    () => pageUnderThePopup.asked.length === 1,
  );
  t.mock.timers.tick(4_999);
  await nextTurn();
  const shownBefore = screensShown();
  t.mock.timers.tick(1);
  await untilItHolds("its list", () => screensShown().includes("screen-list"));

  assert.deepEqual(shownBefore, ["screen-locked"]);
  assert.equal(popupOfTheTests.isClosed, false);
});

test("a popup asks no page that did not open it", async () => {
  const openings = {
    "from the toolbar": openThePopupFromTheToolbar,
    "by a press in a tab that is no longer the active one": () =>
      openThePopupByThePressIn(tabKind.of(plain(tab) + 1)),
  };
  for (const [name, open] of Object.entries(openings)) {
    await open();

    await openTheVaultInThePopup(passwordOfTheTests);

    assert.deepEqual(pageUnderThePopup.asked, [], name);
    await lockTheVaultOutsideThePopup();
  }
});

test("the vault that is opened in the popup a second time has no page go on", async () => {
  await openThePopupByThePressIn(tab);
  typeTheMasterPassword(passwordOfTheTests);
  await untilThePopupIsClosed();
  await lockTheVaultOutsideThePopup();

  await openTheVaultInThePopup(passwordOfTheTests);

  assert.deepEqual(pageUnderThePopup.asked, askedToGoOn);
});

test("the popup stays open with each message that stands above its list when the page went on", async () => {
  pageUnderThePopup.answer = goesOnAfterTheBackgroundAnswered;
  const messages = {
    "#account-that-does-not-open": () =>
      hostOfThePopup.further.unread.push("/vault.json.further/00.json"),
    "#changed-settings": () => {
      popupOfTheTests.aSettingWaits = true;
    },
    "#approvals": () => popupOfTheTests.furtherVaultsWithACard.add(""),
  };
  for (const [place, putItThere] of Object.entries(messages)) {
    putItThere();
    await openThePopupByThePressIn(tab);

    await openTheVaultInThePopup(passwordOfTheTests);

    assert.deepEqual(placesWithAMessage(), [place]);
    assert.equal(popupOfTheTests.isClosed, false, place);
    await lockTheVaultOutsideThePopup();
    hostOfThePopup.further.unread.length = 0;
    popupOfTheTests.aSettingWaits = false;
    popupOfTheTests.furtherVaultsWithACard.clear();
  }
});
