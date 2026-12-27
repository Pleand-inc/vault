import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";

import type { KeySeen, Use } from "chrome-vault/src/uses-of-a-key";
import type { Entry } from "chrome-vault/src/vault";
import {
  backFromTheRecord,
  changeTheKey,
  howToAddAMakerOf,
  labelOfTheLastUse,
  labelOfThePlaceOfAUse,
  labelsOfTheTimeAKeyWasMade,
  replaceTheKeyWhereItIsUsed,
  theKeyBeforeIsStillUsed,
  theKeyBeforeNamed,
  theRecordOfUses,
  whatTheRecordHolds,
} from "chrome-vault/src/words-of-uses";
import {
  ChangingBrowser,
  partsThatAreCutOff,
  pixelsOfAPage,
  shows,
  waitUntil,
} from "chrome-vault/test/e2e/changing-browser";
import {
  ChangingSite,
  siteOfTheTests,
} from "chrome-vault/test/e2e/changing-site";
import { entryOf } from "chrome-vault/test/match-devices";
import type { Page } from "puppeteer-core";

const oneMinute = 60_000;
const oneHour = 60 * oneMinute;
const oneDay = 24 * oneHour;
const widths = [360, 280];
const folderOfTheScreens = process.env.SHOTS_DIR;
const addressOfNeon = "https://console.neon.tech/";
const addressOfIPv6 = "2001:0db8:85a3:0000:0000:8a2e:0370:7334";
const addressOfIPv4 = "198.51.100.24";
const nameOfSixtyCharacters =
  "neon-chat-of-the-team-that-answers-each-customer-in-the-shop";
const valueOfTheKey = "Zq~7p~Lw~2x~";
const valueBefore = "Hn~4k~Tr~9s~";
const valueOfTheSecondKey = "Mc~8j~Rf~3g~";
const valueOfTheOldKey = "Wd~5v~Yb~6n~";
const values = [
  valueOfTheKey,
  valueBefore,
  valueOfTheSecondKey,
  valueOfTheOldKey,
];
const idOfTheKey = randomUUID();
const idOfTheSecondKey = randomUUID();
const idOfTheOldKey = randomUUID();
const idOfTheLogin = randomUUID();

const site = new ChangingSite();
const chromium = new ChangingBrowser();

let step = 0;
const log = (told: string) => {
  step += 1;
  console.log(`  ${String(step).padStart(2)}. ${told}`);
};

const before = (length: typeof oneDay) =>
  new Date(Date.now() - length).toISOString();

const digestOf = (value: string) =>
  createHash("sha256").update(value).digest("base64url");

const keyOf = (title: string, password: string) =>
  ({
    ...entryOf(title, password),
    url: addressOfNeon,
    username: "",
    kind: "key",
    scheme: "bearer",
    createdAt: before(30 * oneDay),
  }) satisfies Entry;

const lineOf = (key: KeySeen, from: string, last: string) =>
  ({
    key: key.id ?? "",
    name: key.name ?? "",
    from,
    day: last.slice(0, 10),
    first: last,
    last,
  }) satisfies Use;

function entriesOfTheVault() {
  const present = {
    service: "neon",
    digest: digestOf(valueOfTheKey),
    id: "org-one/103",
    name: "chat-2",
    madeAt: before(2 * oneDay),
    readAt: before(oneHour),
  } satisfies KeySeen;
  const replaced = {
    service: "neon",
    digest: digestOf(valueBefore),
    id: "org-one/101",
    name: "chat-1",
    replacedAt: before(2 * oneDay),
    readAt: before(oneHour),
  } satisfies KeySeen;
  const ofTheSecondKey = {
    service: "neon",
    digest: digestOf(valueOfTheSecondKey),
    id: "org-one/104",
    name: "web-1",
    readAt: before(oneHour),
  } satisfies KeySeen;
  return [
    {
      ...keyOf(nameOfSixtyCharacters, valueOfTheKey),
      id: idOfTheKey,
      passwordChangedAt: before(2 * oneDay),
      keysSeen: [replaced, present],
      uses: [
        {
          ...lineOf(present, addressOfIPv6, before(2 * oneHour)),
          first: before(3 * oneHour),
        },
        lineOf(replaced, addressOfIPv4, before(90 * oneMinute)),
      ],
    },
    {
      ...keyOf("neon-web", valueOfTheSecondKey),
      id: idOfTheSecondKey,
      keysSeen: [ofTheSecondKey],
      uses: [lineOf(ofTheSecondKey, addressOfIPv4, before(26 * oneHour))],
    },
    {
      ...keyOf("old-key", valueOfTheOldKey),
      id: idOfTheOldKey,
      url: "https://api.example.com/",
      passwordChangedAt: before(100 * oneDay),
    },
    { ...entryOf("login at Neon", "a"), id: idOfTheLogin, url: addressOfNeon },
  ] satisfies Entry[];
}

const isShown = (popup: Page, selector: string) =>
  popup.$eval(selector, (part) => part.getClientRects().length > 0);

const textOf = (popup: Page, selector: string) =>
  popup.$eval(selector, (part) => part.textContent?.trim() ?? "");

const textsOf = (popup: Page, selector: string) =>
  popup.$$eval(selector, (parts) =>
    parts.map((part) => part.textContent?.trim() ?? ""),
  );

const everythingOf = (popup: Page) =>
  popup.evaluate(() => document.documentElement.outerHTML);

const press = (popup: Page, selector: string) =>
  popup.$eval(selector, (button) => {
    if (button instanceof HTMLElement) button.click();
  });

const heightScrolled = (popup: Page) => popup.evaluate(() => window.scrollY);

const opens = (popup: Page, screen: string) =>
  shows(
    popup,
    (at) => document.querySelector(`${at}:not([hidden])`) !== null,
    screen,
  );

async function numberOnTheIcon() {
  const script = await chromium.script();
  return script.evaluate(() => chrome.action.getBadgeText({}));
}

function holdsNoValue(text: string, where: string) {
  for (const value of values)
    for (let start = 0; start + 4 <= value.length; start += 1)
      assert.equal(
        text.includes(value.slice(start, start + 4)),
        false,
        `a part of a value is ${where}`,
      );
}

async function shot(popup: Page, name: string) {
  if (folderOfTheScreens !== undefined)
    await popup.screenshot({
      path: path.join(folderOfTheScreens, `${name}.png`),
      fullPage: true,
    });
}

async function countsTheKeysWithAMark(page: Page) {
  await chromium.unlockWithoutAPage();
  await waitUntil(
    "the icon shows the keys with a mark",
    async () => (await numberOnTheIcon()) === "2",
  );
  log("금고가 열리면 표시가 붙은 키 둘을 아이콘에 숫자로 알림");

  const list = await chromium.popupInATabBeside(page, pixelsOfAPage.of(360));
  await list.waitForSelector(`.entry[data-id="${idOfTheKey}"]`);
  await waitUntil(
    "the icon shows no number",
    async () => (await numberOnTheIcon()) === "",
  );
  assert.deepEqual(
    await textsOf(list, `.entry[data-id="${idOfTheKey}"] .mark-to-change`),
    [theKeyBeforeIsStillUsed],
  );
  assert.deepEqual(
    await textsOf(list, `.entry[data-id="${idOfTheOldKey}"] .mark-to-change`),
    [changeTheKey],
  );
  await list.close();
  log("목록을 열면 숫자가 사라지고, 행의 표시는 그대로 남음");
}

async function listsTheUsesOfAllKeys(page: Page) {
  const seen = new Array<string>();
  for (const width of widths) {
    const list = await chromium.popupInATabBeside(
      page,
      pixelsOfAPage.of(width),
    );
    await list.waitForSelector(`.entry[data-id="${idOfTheKey}"]`);
    assert.equal(await textOf(list, "#btn-record"), theRecordOfUses);
    assert.deepEqual(await partsThatAreCutOff(list, ".entry-marks *"), {
      width,
      isScrolled: false,
      isOutside: [],
    });
    seen.push(await everythingOf(list));
    await press(list, "#btn-record");
    await opens(list, "#screen-record");
    assert.equal(await isShown(list, "#btn-record"), false);
    assert.equal(await textOf(list, "#record-title"), theRecordOfUses);
    assert.equal(
      await textOf(list, "#record .hint"),
      whatTheRecordHolds("Neon"),
    );
    assert.deepEqual(await textsOf(list, "#record .use-of strong"), [
      nameOfSixtyCharacters,
      nameOfSixtyCharacters,
      "neon-web",
    ]);
    assert.deepEqual(await textsOf(list, "#record .use-of span"), [
      addressOfIPv4,
      addressOfIPv6,
      addressOfIPv4,
    ]);
    assert.ok(
      (await textsOf(list, "#record .use small")).includes(
        theKeyBeforeNamed("chat-1"),
      ),
    );
    assert.deepEqual(
      await partsThatAreCutOff(list, "#screen-record, #screen-record *"),
      { width, isScrolled: false, isOutside: [] },
    );
    await shot(list, `record-${width}`);
    seen.push(await everythingOf(list));
    assert.equal(await textOf(list, "#btn-record-back"), backFromTheRecord);
    await press(list, "#btn-record-back");
    await opens(list, "#screen-list");
    assert.equal(await isShown(list, "#btn-record"), true);
    await list.close();
  }
  log(
    "목록의 사용 기록: 모든 키의 줄이 보이고, 360px 와 280px 에서 잘리지 않음",
  );
  return seen;
}

async function showsTheUsesOfOneKey(page: Page) {
  const seen = new Array<string>();
  for (const width of widths) {
    const edit = await chromium.editInATabBeside(
      page,
      idOfTheKey,
      pixelsOfAPage.of(width),
    );
    assert.equal(await heightScrolled(edit), 0);
    assert.equal(
      await textOf(edit, "#edit-uses .unsure p"),
      replaceTheKeyWhereItIsUsed,
    );
    assert.deepEqual(await textsOf(edit, "#edit-uses > .of-the-key dt"), [
      labelsOfTheTimeAKeyWasMade.changed,
      labelOfTheLastUse,
      labelOfThePlaceOfAUse,
    ]);
    assert.deepEqual(await textsOf(edit, "#edit-uses > .of-the-key dd"), [
      "2일 전",
      "2시간 전",
      addressOfIPv6,
    ]);
    assert.deepEqual(await textsOf(edit, "#edit-uses > .hint"), [
      howToAddAMakerOf("Neon"),
    ]);
    assert.deepEqual(
      await partsThatAreCutOff(
        edit,
        "#edit-uses, #edit-uses *, #btn-record-of-the-key",
      ),
      { width, isScrolled: false, isOutside: [] },
    );
    await shot(edit, `edit-${width}`);
    seen.push(await everythingOf(edit));
    await edit.evaluate(() => window.scrollTo(0, 300));
    assert.notEqual(await heightScrolled(edit), 0);
    await press(edit, "#btn-record-of-the-key");
    await opens(edit, "#screen-record");
    assert.equal(await heightScrolled(edit), 0);
    assert.deepEqual(await textsOf(edit, "#record .use-of strong"), [
      nameOfSixtyCharacters,
      nameOfSixtyCharacters,
    ]);
    await press(edit, "#btn-record-back");
    await opens(edit, "#screen-edit");
    assert.equal(
      await edit.$eval("#edit-name", (field) =>
        field instanceof HTMLInputElement ? field.value : null,
      ),
      nameOfSixtyCharacters,
    );
    await edit.close();
  }
  log(
    "키의 편집 화면: 바꾼 때와 마지막으로 쓴 곳이 보이고, 그 키의 사용 기록에서 뒤로 가면 편집 화면으로 돌아옴",
  );
  return seen;
}

async function showsNothingOfUsesForALogin(page: Page) {
  const edit = await chromium.editInATabBeside(
    page,
    idOfTheLogin,
    pixelsOfAPage.of(360),
  );
  assert.equal(await textOf(edit, "#edit-uses"), "");
  assert.equal(await isShown(edit, "#btn-record-of-the-key"), false);
  await edit.close();
  log("로그인 항목의 편집 화면에는 사용 기록이 없음");
}

async function offersNoRecordWithoutAKey(page: Page) {
  await chromium.hold([
    { ...entryOf("login at Neon", "a"), id: idOfTheLogin, url: addressOfNeon },
  ]);
  const list = await chromium.popupInATabBeside(page, pixelsOfAPage.of(360));
  await list.waitForSelector(`.entry[data-id="${idOfTheLogin}"]`);
  assert.equal(await isShown(list, "#btn-record"), false);
  await list.close();
  log("키가 없는 금고의 목록에는 사용 기록 버튼이 없음");
}

async function keepsNoValueOutsideTheFile(screens: string[]) {
  const script = await chromium.script();
  const stored = await script.evaluate(async () =>
    JSON.stringify([
      await chrome.storage.local.get(null),
      await chrome.storage.session.get(null),
    ]),
  );
  for (const screen of screens) holdsNoValue(screen, "on a screen");
  holdsNoValue(stored, "in the storage");
  holdsNoValue(await numberOnTheIcon(), "on the icon");
  holdsNoValue(chromium.linesOfTheConsole.join("\n"), "in the console");
  assert.ok(stored.includes("marks-of-keys-seen"));
  log("화면의 글자와 속성, 저장소, 아이콘, 콘솔에 키의 값이 한 조각도 없음");
}

chromium.prepare();
await site.listen();
try {
  site.begin();
  await chromium.hold(entriesOfTheVault());
  await chromium.start();
  await chromium.listenToTheConsole();
  const page = await chromium.pageAt(`${siteOfTheTests}/elsewhere`);
  await countsTheKeysWithAMark(page);
  const screens = [
    ...(await listsTheUsesOfAllKeys(page)),
    ...(await showsTheUsesOfOneKey(page)),
  ];
  await showsNothingOfUsesForALogin(page);
  await offersNoRecordWithoutAKey(page);
  await keepsNoValueOutsideTheFile(screens);
  assert.deepEqual(chromium.errors, []);
  console.log(`\n통과: ${step}개 단계`);
} catch (error) {
  console.error({ errors: chromium.errors, error });
  process.exitCode = 1;
} finally {
  await chromium.remove();
  site.close();
}
