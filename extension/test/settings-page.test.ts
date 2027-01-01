import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";

import { titleOfThePage as titleOfTheAccount } from "chrome-vault/src/account-words";
import {
  recoveryOfAForgottenPassword,
  recoveryWithoutAMasterPassword,
} from "chrome-vault/src/passkey-words";
import { pageOfTheAccount } from "chrome-vault/src/way-to-the-account";
import { leaveTheSite } from "chrome-vault/src/what-is-not-asked";
import { theSettingsChanged } from "chrome-vault/src/words-of-the-settings-of-the-keys";
import {
  readFor,
  thirtyDays,
} from "chrome-vault/test/card-of-the-options-page";
import { textsShownWithin } from "chrome-vault/test/document-of-the-tests";
import { confirmedOn } from "chrome-vault/test/followed-settings";
import {
  assertTheCardsAre,
  backgroundOfThePage,
  elementOfThePage,
  holderOfTheSettingsPage,
  keepAPasskeyAlone,
  notReceivingYet,
  openWithALockedVault,
  openWithAnOpenVault,
  openWithoutAHost,
  openWithoutAVault,
  tellOfTheReceiving,
  untilThePageHolds,
} from "chrome-vault/test/whole-settings-page";

const lastCards = ["백업 내보내기", "백업에서 복원", "앱 업데이트"];
const cardsOfAnOpenVault = [
  "패스키",
  "자동 잠금",
  "다른 기기",
  "마스터 비밀번호 변경",
  "복구 키 재발급",
  ...lastCards,
];

const textOf = (selector: string) => elementOfThePage(selector).textContent;

const buttonsOfTheSites = () => [
  ...elementOfThePage("#sites-not-asked").querySelectorAll("button"),
];

const sitesOnThePage = () =>
  buttonsOfTheSites().map((button) => button.dataset.site ?? "");

const untilTheSitesAre = (expected: string[]) =>
  untilThePageHolds(expected.join(", "), () =>
    isDeepStrictEqual(sitesOnThePage(), expected),
  );

function pressAskAgainBeside(site: string) {
  const button = buttonsOfTheSites().find((each) => each.dataset.site === site);
  assert.ok(button, `the page has no button beside ${site}`);
  button.focus();
  button.click();
}

const waysToTheAccountInTheHead = () =>
  [...elementOfThePage(".page-head").querySelectorAll("a")].map((link) => [
    link.textContent,
    link.checkVisibility(),
    link.getAttribute("href"),
  ]);

test("with an open vault the settings of each day stand before what is done in trouble", async () => {
  await openWithAnOpenVault();

  await assertTheCardsAre(cardsOfAnOpenVault);
});

test("with a locked vault the way to open it stands first, and no card is about other devices", async () => {
  await openWithALockedVault();

  await assertTheCardsAre([
    "잠금 해제",
    "자동 잠금",
    recoveryOfAForgottenPassword.heading,
    ...lastCards,
  ]);
});

test("the sites that are not asked about have a card after the one for other devices, which goes with the lock", async () => {
  await openWithAnOpenVault();
  await leaveTheSite("example.co.kr");

  await openWithAnOpenVault();

  await assertTheCardsAre([
    "패스키",
    "자동 잠금",
    "다른 기기",
    "묻지 않는 사이트",
    "마스터 비밀번호 변경",
    "복구 키 재발급",
    ...lastCards,
  ]);
  await openWithALockedVault();
  await untilThePageHolds("no site", () => sitesOnThePage().length === 0);
  assert.equal(elementOfThePage("#card-sites-not-asked").hidden, true);
});

test("the card lists each site by its name, also one that was left while the page stood open", async () => {
  await openWithAnOpenVault();
  await leaveTheSite("shop.co.kr");
  await openWithAnOpenVault();
  await untilTheSitesAre(["example.co.kr", "shop.co.kr"]);

  await leaveTheSite("other.co.kr");
  await openWithAnOpenVault();

  await untilTheSitesAre(["example.co.kr", "other.co.kr", "shop.co.kr"]);
  assert.deepEqual(
    buttonsOfTheSites().map((button) => [
      button.textContent,
      button.getAttribute("aria-label"),
    ]),
    [
      ["다시 묻기", "example.co.kr 다시 묻기"],
      ["다시 묻기", "other.co.kr 다시 묻기"],
      ["다시 묻기", "shop.co.kr 다시 묻기"],
    ],
  );
});

test("a site that is asked about again leaves the list, and the focus goes on to its neighbor and at last to the lock", async () => {
  await openWithAnOpenVault();
  await leaveTheSite("travel.co.kr");
  await openWithAnOpenVault();
  await untilTheSitesAre([
    "example.co.kr",
    "other.co.kr",
    "shop.co.kr",
    "travel.co.kr",
  ]);
  const focusedAfter = new Array<string | undefined>();

  for (const site of [
    "other.co.kr",
    "travel.co.kr",
    "shop.co.kr",
    "example.co.kr",
  ]) {
    const left = sitesOnThePage().filter((each) => each !== site);
    pressAskAgainBeside(site);
    await untilThePageHolds(
      `the words on ${site}`,
      () =>
        document.querySelector(".toast")?.textContent ===
        `이제 ${site}에서 다시 물어요`,
    );
    await untilThePageHolds(
      "a button with the focus",
      () => document.activeElement !== document.body,
    );
    assert.deepEqual(sitesOnThePage(), left);
    const focused = document.activeElement;
    assert.ok(focused instanceof HTMLElement);
    focusedAfter.push(focused.dataset.site ?? focused.id);
  }

  assert.deepEqual(focusedAfter, [
    "shop.co.kr",
    "shop.co.kr",
    "example.co.kr",
    "btn-lock-now",
  ]);
  assert.equal(elementOfThePage("#card-sites-not-asked").hidden, true);
});

test("the way to the account stands in the head of the page in each state of the vault", async () => {
  const seen = new Array<ReturnType<typeof waysToTheAccountInTheHead>>();
  for (const open of [
    () => openWithoutAHost("Specified native messaging host not found."),
    openWithoutAVault,
    openWithALockedVault,
    openWithAnOpenVault,
  ]) {
    await open();
    seen.push(waysToTheAccountInTheHead());
  }

  const way = [[titleOfTheAccount, true, pageOfTheAccount]];
  assert.deepEqual(seen, [way, way, way, way]);
});

test("the page says in its own words that no host is registered, and repeats another reason of Chrome below the command", async () => {
  const shown = new Array<string[]>();
  for (const said of [
    "Specified native messaging host not found.",
    "Native host has exited.",
  ]) {
    await openWithoutAHost(said);
    shown.push(textsShownWithin(elementOfThePage("#card-connect")));
  }

  const [unregistered = [], ended = []] = shown;
  assert.equal(unregistered[0], "vault 앱과 연결되지 않았어요");
  assert.deepEqual(unregistered.slice(2), [
    "vault chrome connect",
    "다시 확인",
  ]);
  assert.deepEqual(ended.slice(2), [
    "vault chrome connect",
    "Native host has exited.",
    "다시 확인",
  ]);
});

test("the card for other devices tells the start of the receiving, the name of this device and the reason of a failed start", async () => {
  await openWithAnOpenVault();
  await untilThePageHolds(
    "the state of the receiving",
    () => textOf("#devices-status") !== "",
  );
  const said = [textOf("#devices-status")];
  for (const state of [
    { ...notReceivingYet, listening: true, name: "사무실 PC" },
    { ...notReceivingYet, error: "포트를 열지 못했어요" },
  ]) {
    tellOfTheReceiving(state);
    said.push(textOf("#devices-status"));
  }

  assert.deepEqual(said, [
    "항목을 받을 준비를 하고 있어요",
    '다른 기기에는 "사무실 PC" 이름으로 보여요 · 연결된 기기가 보내는 항목을 받는 중',
    "받기를 시작하지 못했어요: 포트를 열지 못했어요",
  ]);
});

test("an address with a port that no computer has is handed on as it was typed, and the page shows why the connection was refused", async () => {
  const refusal = "상대 기기의 주소와 포트가 요청에 없어요";
  backgroundOfThePage.refusalOfAConnection = refusal;
  await openWithAnOpenVault();
  elementOfThePage("#btn-pair-open").click();

  const address = elementOfThePage("#pair-manual");
  assert.ok(address instanceof HTMLInputElement);
  address.value = "10.0.0.7:99999";
  elementOfThePage("#btn-pair-manual").click();
  await untilThePageHolds("a reason", () => textOf("#devices-msg") !== "");

  assert.equal(textOf("#devices-msg"), refusal);
  assert.deepEqual(backgroundOfThePage.connectionsAskedFor, [
    { type: "share-pair-begin", addr: "10.0.0.7", port: 99_999 },
  ]);
});

test("the card for settings that changed stands before every other card", async () => {
  await readFor(holderOfTheSettingsPage, {});
  await confirmedOn(holderOfTheSettingsPage);
  await readFor(holderOfTheSettingsPage, thirtyDays);

  await openWithAnOpenVault();

  await assertTheCardsAre([theSettingsChanged, ...cardsOfAnOpenVault]);
  await confirmedOn(holderOfTheSettingsPage);
});

test("a vault without a master password has a card for a new one after that of the recovery key", async () => {
  await keepAPasskeyAlone();

  await openWithAnOpenVault();

  await assertTheCardsAre([
    "패스키",
    "자동 잠금",
    "다른 기기",
    "복구 키 재발급",
    recoveryWithoutAMasterPassword.heading,
    ...lastCards,
  ]);
});
