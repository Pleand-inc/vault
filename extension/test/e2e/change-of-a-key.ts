import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import path from "node:path";

import { lastChangeIn } from "chrome-vault/src/fields-of-a-change";
import { keyBeingMadeIn } from "chrome-vault/src/fields-of-a-key-change";
import { keysAtTheIssuerIn } from "chrome-vault/src/keys-at-the-issuer";
import type { Entry } from "chrome-vault/src/vault";
import { theLastChange } from "chrome-vault/src/words-of-a-change";
import {
  descriptionOfTheKeyChange,
  endTheKeyYouUsedBefore,
  labelOfTheKeyChange,
} from "chrome-vault/src/words-of-a-key-change";
import { timeAgo } from "chrome-vault/test/changing-devices";
import type { TimeAgo } from "chrome-vault/test/changing-devices";
import {
  issuerOfKAndM,
  keyThatIsDue,
  makerOfTheTests,
} from "chrome-vault/test/changing-keys";
import {
  ChangingBrowser,
  partsThatAreCutOff,
  pixelsOfAPage,
  waitUntil,
} from "chrome-vault/test/e2e/changing-browser";
import {
  ChangingSite,
  siteOfTheTests,
} from "chrome-vault/test/e2e/changing-site";
import {
  serverThatGives,
  whatWasSentWith,
} from "chrome-vault/test/e2e/server-that-gives";
import { entryOf } from "chrome-vault/test/match-devices";
import { addressOfTheInterface } from "chrome-vault/test/test-issuer";
import { plain } from "code-checks/values/kind";
import type { Page } from "puppeteer-core";

const portOfTheIssuer = Number(new URL(addressOfTheInterface).port);
const oneHour = 60 * 60_000;
const oneDay = 24 * oneHour;
const folderOfTheScreens = process.env.SHOTS_DIR;
const idOfTheKey = randomUUID();
const idOfTheMaker = randomUUID();
const idOfTheLogin = randomUUID();
const newKey = "new-key-1";

const site = new ChangingSite();
const issuer = issuerOfKAndM();
issuer.tellsTheIdentifier = true;
const serverOfTheIssuer = serverThatGives(async (request) =>
  issuer.fetch(
    `${addressOfTheInterface}${request.url}`,
    await whatWasSentWith(request),
  ),
);
const chromium = new ChangingBrowser();

let step = 0;
const log = (told: string) => {
  step += 1;
  console.log(`  ${String(step).padStart(2)}. ${told}`);
};

const ago = (length: TimeAgo) =>
  new Date(Date.now() - plain(length)).toISOString();

const keyWithoutAChange = () => {
  const {
    change: _,
    passwordChangedAt: __,
    ...key
  } = keyThatIsDue({
    id: idOfTheKey,
  });
  return key satisfies Entry;
};

const isShown = (popup: Page, selector: string) =>
  popup.$eval(selector, (part) => part.getClientRects().length > 0);

const textOf = (popup: Page, selector: string) =>
  popup.$eval(selector, (part) => part.textContent?.trim() ?? "");

const idsInTheList = (popup: Page) =>
  popup.$$eval(".entry[data-id]", (rows) =>
    rows.map((row) => row.getAttribute("data-id")),
  );

async function offersTheChoiceForAKeyBesideAMaker(page: Page) {
  await chromium.hold([
    keyWithoutAChange(),
    makerOfTheTests({ id: idOfTheMaker }),
    { ...entryOf("mail", "old-secret-1"), id: idOfTheLogin },
  ]);
  const ofTheMaker = await chromium.editOver(page, idOfTheMaker);
  assert.equal(await isShown(ofTheMaker, "#edit-change-field"), false);
  assert.equal(await isShown(ofTheMaker, "#btn-share"), false);
  await ofTheMaker.close();

  const popup = await chromium.editOver(page, idOfTheKey);
  assert.equal(await isShown(popup, "#btn-share"), true);
  assert.equal(await textOf(popup, "#edit-change-label"), labelOfTheKeyChange);
  assert.equal(
    await textOf(popup, "#edit-change-hint"),
    descriptionOfTheKeyChange,
  );
  assert.deepEqual(
    await popup.$eval("#edit-change-field", (field) => {
      const select = field.querySelector("select");
      const above = document.querySelector("#edit-password2");
      return (
        select &&
        above && {
          chosen: select.value,
          offered: [...select.options].map(({ text }) => text),
          isBelowTheNewValue:
            above.getBoundingClientRect().bottom <
            field.getBoundingClientRect().top,
        }
      );
    }),
    {
      chosen: "off",
      offered: ["안 함", "30일마다", "90일마다"],
      isBelowTheNewValue: true,
    },
  );
  await popup.select("#edit-change", "30");
  await popup.locator("#btn-save").click();
  await popup.waitForSelector("#screen-list:not([hidden])");
  assert.deepEqual((await chromium.login(idOfTheKey)).change, {
    issuer: "test-issuer",
    days: 30,
  });
  log("키 자동 변경: 발급용 키가 있는 키에만 있고, 고른 간격이 저장됨");

  assert.deepEqual(
    new Set(await idsInTheList(popup)),
    new Set([idOfTheKey, idOfTheMaker, idOfTheLogin]),
  );
  await popup.$eval("#btn-select", (button) => {
    if (button instanceof HTMLElement) button.click();
  });
  assert.deepEqual(
    new Set(await idsInTheList(popup)),
    new Set([idOfTheKey, idOfTheLogin]),
  );
  await popup.close();
  log("다른 기기로 보낼 항목을 고르는 동안 발급용 키는 목록에 없음");
}

async function changesTheKey(page: Page) {
  await chromium.alarm("change-keys");
  await waitUntil(
    "the key has a new value",
    async () => (await chromium.login(idOfTheKey)).password === newKey,
  );
  const changed = await chromium.login(idOfTheKey);
  assert.equal(keyBeingMadeIn(changed), null);
  assert.deepEqual(
    new Set(keysAtTheIssuerIn(changed).map(({ password }) => password)),
    new Set(["old-key-1", newKey]),
  );
  assert.equal(issuer.names().length, 1);
  assert.equal(issuer.doesItTake("old-key-1"), true);
  const last = lastChangeIn(changed);
  assert.ok(last);
  const popup = await chromium.editOver(page, idOfTheKey);
  assert.equal(
    await textOf(popup, "#edit-change-state"),
    theLastChange(last, new Date()),
  );
  await popup.close();
  log("알람이 오면 새 키를 받아 금고에 넣고, 전에 쓰던 키는 아직 그대로 둠");
}

async function endsTheKeyThatWasReplaced() {
  await chromium.hold(
    (await chromium.entries()).map((entry) =>
      entry.id === idOfTheKey
        ? {
            ...entry,
            keysAtTheIssuer: keysAtTheIssuerIn(entry).map((key) =>
              key.password === newKey
                ? key
                : { ...key, until: ago(timeAgo.of(oneHour)) },
            ),
          }
        : entry,
    ),
  );
  await chromium.alarm("change-keys");
  await waitUntil(
    "the key before is ended",
    () => !issuer.doesItTake("old-key-1"),
  );
  await waitUntil(
    "the file holds the key before no longer",
    async () => !JSON.stringify(await chromium.entries()).includes("old-key-1"),
  );
  assert.equal((await chromium.login(idOfTheKey)).password, newKey);
  assert.equal(issuer.doesItTake(newKey), true);
  const answer = await fetch(`${addressOfTheInterface}/about`, {
    headers: { authorization: "Bearer old-key-1" },
  });
  assert.equal(answer.status, 401);
  log("이레가 지나면 전에 쓰던 키를 끊어, 어딘가 남은 옛 키는 거절됨");
}

async function keepsTheKeysInTheFileAlone() {
  const script = await chromium.script();
  const stored = await script.evaluate(async () =>
    JSON.stringify([
      await chrome.storage.local.get(null),
      await chrome.storage.session.get(null),
    ]),
  );
  const said = chromium.linesOfTheConsole.join("\n");
  for (const value of ["old-key-1", "maker-key-1", newKey]) {
    assert.equal(stored.includes(value), false, "a key is in the storage");
    assert.equal(said.includes(value), false, "a key is in the console");
    assert.equal(chromium.bytes().includes(value), false, "a key is readable");
  }
  log("저장소, 콘솔, 금고 파일의 글자에 키의 값이 없음");
}

async function fitsThePopup(page: Page) {
  await chromium.hold([
    keyThatIsDue({
      id: idOfTheKey,
      changeFailure: {
        at: ago(timeAgo.of(oneDay)),
        count: 3,
        why: "no-maker",
      },
      keysAtTheIssuer: [
        {
          issuer: "test-issuer",
          password: "replaced-key-1",
          until: ago(timeAgo.of(oneDay)),
          triedAt: ago(timeAgo.of(oneHour)),
        },
      ],
    }),
    makerOfTheTests({ id: idOfTheMaker }),
  ]);
  for (const width of [360, 320]) {
    const list = await chromium.popupInATabBeside(
      page,
      pixelsOfAPage.of(width),
    );
    await list.waitForSelector(`.entry[data-id="${idOfTheKey}"]`);
    assert.ok(
      (await textOf(list, `.entry[data-id="${idOfTheKey}"]`)).includes(
        endTheKeyYouUsedBefore,
      ),
    );
    assert.deepEqual(await partsThatAreCutOff(list, ".entry-marks *"), {
      width,
      isScrolled: false,
      isOutside: [],
    });
    await list.close();
    const edit = await chromium.editInATabBeside(
      page,
      idOfTheKey,
      pixelsOfAPage.of(width),
    );
    assert.equal(await isShown(edit, "#edit-change-state"), true);
    assert.equal(await isShown(edit, "#edit-key-left-text"), true);
    assert.deepEqual(
      await partsThatAreCutOff(
        edit,
        "#edit-change-field, #edit-change-field *, #edit-key-left, #edit-key-left *",
      ),
      { width, isScrolled: false, isOutside: [] },
    );
    if (folderOfTheScreens !== undefined) {
      await edit.$eval("#edit-change-field", (part) =>
        part.scrollIntoView({ block: "center" }),
      );
      await edit.screenshot({
        path: path.join(folderOfTheScreens, `key-change-${width}.png`),
      });
    }
    await edit.close();
  }
  log("360px 와 320px 에서 가로로 넘치지 않고 문장이 다 보임");
}

chromium.prepare();
await site.listen();
await new Promise<void>((resolve, reject) => {
  serverOfTheIssuer.once("error", reject);
  serverOfTheIssuer.listen(portOfTheIssuer, "127.0.0.1", resolve);
});
try {
  site.begin();
  await chromium.hold([]);
  await chromium.start();
  await chromium.connect();
  await chromium.listenToTheConsole();
  await chromium.unlock();
  const page = await chromium.pageAt(`${siteOfTheTests}/elsewhere`);
  await offersTheChoiceForAKeyBesideAMaker(page);
  await changesTheKey(page);
  await endsTheKeyThatWasReplaced();
  await keepsTheKeysInTheFileAlone();
  await fitsThePopup(page);
  assert.deepEqual(chromium.errors, []);
  console.log(`\n통과: ${step}개 단계`);
} catch (error) {
  console.error({
    asked: issuer.asked.map(({ line }) => line),
    errors: chromium.errors,
    error,
  });
  process.exitCode = 1;
} finally {
  await chromium.remove();
  site.close();
  serverOfTheIssuer.closeAllConnections();
  serverOfTheIssuer.close();
}
