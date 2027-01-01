import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import type { Entry } from "chrome-vault/src/vault";
import { pageOfTheAccount } from "chrome-vault/src/way-to-the-account";
import {
  ChangingBrowser,
  pixelsOfAPage,
  shows,
} from "chrome-vault/test/e2e/changing-browser";
import {
  ChangingSite,
  siteOfTheTests,
} from "chrome-vault/test/e2e/changing-site";
import { entryOf } from "chrome-vault/test/match-devices";
import type { Page } from "puppeteer-core";

const folderOfTheScreens = process.env.SHOTS_DIR;
const widthOfThePopup = 360;
const lowerThanTheForm = 420;
const widthsOfTheSettings = [390, 1100] as const;
const narrowestWindow = 320;
const heightOfTheSettings = 800;
const addressThatCannotBeRead = "no address";
const longestWayThroughTheForm = 40;

const login = {
  ...entryOf("shop", "password of the shop"),
  url: siteOfTheTests,
  username: "minji",
} satisfies Entry;

const site = new ChangingSite();
const chromium = new ChangingBrowser();

let step = 0;
const log = (told: string) => {
  step += 1;
  console.log(`  ${String(step).padStart(2)}. ${told}`);
};

async function shot(page: Page, name: string) {
  if (folderOfTheScreens !== undefined)
    await page.screenshot({
      path: path.join(folderOfTheScreens, `${name}.png`),
    });
}

const isInsideTheWindow = (page: Page, selector: string) =>
  page.$eval(selector, (part) => {
    const { top, right, bottom, left, width } = part.getBoundingClientRect();
    return (
      width > 0 &&
      top >= 0 &&
      left >= 0 &&
      right <= document.documentElement.clientWidth &&
      bottom <= window.innerHeight
    );
  });

type WidthOfTheSettings =
  | (typeof widthsOfTheSettings)[number]
  | typeof narrowestWindow;

async function settingsIn(state: string, width: WidthOfTheSettings) {
  const page = chromium.watch(await chromium.browser.newPage());
  await page.setViewport({ width, height: heightOfTheSettings });
  await page.goto(chromium.address("options/options.html"));
  await shows(
    page,
    (expected) =>
      document.querySelector<HTMLElement>("#status")?.dataset.state ===
      expected,
    state,
  );
  return page;
}

const pixelsBesideTheWindow = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

const fileWithALongName = () => {
  const file = path.join(chromium.folder, `${"backup".repeat(17)}.json`);
  fs.writeFileSync(file, "{}");
  return file;
};

const placeOfTheFieldOfTheFile = async (page: Page) => ({
  isInsideTheCard: await page.$eval("#restore-file", (field) => {
    const card = field.closest(".card")?.getBoundingClientRect();
    const { left, right } = field.getBoundingClientRect();
    return card !== undefined && left >= card.left && right <= card.right;
  }),
  besideTheWindow: await pixelsBesideTheWindow(page),
});

async function restoresInsideANarrowWindow(state: string) {
  const page = await settingsIn(state, narrowestWindow);
  const field = await page.waitForSelector("input#restore-file", {
    visible: true,
  });
  assert.ok(field);
  const seen = [await placeOfTheFieldOfTheFile(page)];
  await field.uploadFile(fileWithALongName());
  await shows(
    page,
    () => (document.querySelector("#restore-msg")?.textContent ?? "") !== "",
  );
  seen.push(await placeOfTheFieldOfTheFile(page));
  await shot(page, `settings-${state}-${narrowestWindow}`);
  await page.close();
  const inside = { isInsideTheCard: true, besideTheWindow: 0 };
  assert.deepEqual(seen, [inside, inside], state);
  log(
    `설정 화면(${state}): 백업에서 복원이 ${narrowestWindow}px 창 안에 있고, 이름이 긴 파일을 골라도 그대로임`,
  );
}

async function showsTheWayToTheAccount(state: string) {
  for (const width of widthsOfTheSettings) {
    const page = await settingsIn(state, width);
    const way = ".page-head a";
    await shows(page, (at) => document.querySelector(at) !== null, way);
    assert.equal(await isInsideTheWindow(page, way), true, state);
    assert.equal(
      await page.$eval(way, (link) => link.getAttribute("href")),
      pageOfTheAccount,
    );
    assert.equal(await pixelsBesideTheWindow(page), 0);
    await shot(page, `settings-${state}-${width}`);
    await page.close();
  }
  log(`설정 화면(${state}): 회사 계정 링크가 390px 와 1100px 의 맨 위에 보임`);
}

async function looksAtTheSettings(state: string) {
  await showsTheWayToTheAccount(state);
  await restoresInsideANarrowWindow(state);
}

async function withoutTheRegistration(look: () => Promise<void>) {
  const elsewhere = `${chromium.folderOfTheHosts}-elsewhere` as const;
  fs.renameSync(chromium.folderOfTheHosts, elsewhere);
  await look();
  fs.renameSync(elsewhere, chromium.folderOfTheHosts);
}

const openTheForm = {
  "a new entry": async (tab: Page) => {
    const popup = await chromium.popupInATabBeside(
      tab,
      pixelsOfAPage.of(widthOfThePopup),
    );
    await shows(
      popup,
      () => document.querySelector("#screen-list:not([hidden])") !== null,
    );
    await popup.$eval("#btn-add", (add) => {
      if (add instanceof HTMLElement) add.click();
    });
    return popup;
  },
  "a login that is there": (tab: Page) =>
    chromium.editInATabBeside(tab, login.id, pixelsOfAPage.of(widthOfThePopup)),
};

const whatIsWrongWith = {
  "a new entry": async () => undefined,
  "a login that is there": async (popup: Page) => {
    await popup.locator("#edit-url").fill(addressThatCannotBeRead);
  },
};

type Form = keyof typeof openTheForm;

const endsOfTheForm = ["start", "end"] as const;

const moveTo = (popup: Page, end: (typeof endsOfTheForm)[number]) =>
  popup.evaluate((place) => {
    window.scrollTo(
      0,
      place === "start" ? 0 : document.documentElement.scrollHeight,
    );
  }, end);

async function endsAreInside(popup: Page, ends: string[]) {
  for (const end of ends)
    assert.equal(await isInsideTheWindow(popup, end), true, end);
}

async function keepsItsEndsInSight(popup: Page, form: Form) {
  assert.equal(
    await popup.evaluate(
      () => document.documentElement.scrollHeight > window.innerHeight,
    ),
    true,
    `the form of ${form} is not longer than the popup`,
  );
  const ends = ["#btn-cancel", "#btn-save"];
  await endsAreInside(popup, ends);
  await moveTo(popup, "end");
  await endsAreInside(popup, ends);
  log(`${form}: 취소와 저장이 처음에도, 끝까지 내려도 팝업 안에 있음`);
}

const placeOf = (popup: Page, selector: string) =>
  popup.evaluate((at) => {
    const part = document.querySelector(at);
    const head = document.querySelector(".bar");
    const ends = document.querySelector(".edit-ends");
    if (!part || !head || !ends) return null;
    const { top, bottom, height } = part.getBoundingClientRect();
    return {
      id: part.id,
      isWhole:
        ends.contains(part) ||
        head.contains(part) ||
        (height > 0 &&
          top >= head.getBoundingClientRect().bottom &&
          bottom <= ends.getBoundingClientRect().top),
    };
  }, selector);

async function goThroughTheFields(popup: Page, last: string) {
  const met = new Array<string>();
  for (let count = 0; count < longestWayThroughTheForm; count += 1) {
    const focused = await placeOf(popup, ":focus");
    assert.ok(focused);
    assert.equal(focused.isWhole, true, `${focused.id} is covered`);
    met.push(focused.id);
    if (focused.id === last) return met;
    await popup.keyboard.press("Tab");
  }
  throw new Error(`the way through the form does not come to ${last}`);
}

async function coversNoFieldWithTheFocus(popup: Page, form: Form) {
  await popup.bringToFront();
  const fields = await popup.$$eval(
    "#form-edit input, #form-edit select, #form-edit textarea",
    (all) =>
      all
        .filter((each) => each.getClientRects().length > 0)
        .map(({ id }) => id),
  );
  const [first = "", ...others] = fields;
  const last = others.at(-1) ?? "";
  await moveTo(popup, "start");
  await popup.focus(`#${first}`);
  const forth = await goThroughTheFields(popup, last);
  await popup.keyboard.down("Shift");
  const back = await goThroughTheFields(popup, first);
  await popup.keyboard.up("Shift");
  for (const field of fields) {
    assert.ok(forth.includes(field), `${field} is not met on the way forth`);
    assert.ok(back.includes(field), `${field} is not met on the way back`);
  }
  log(`${form}: Tab 으로 오가는 칸 ${fields.length}개가 가려지지 않음`);
}

async function keepsItsMessageInSight(popup: Page, form: Form) {
  await whatIsWrongWith[form](popup);
  await popup.locator("#btn-save").click();
  await shows(
    popup,
    () => (document.querySelector("#edit-msg")?.textContent ?? "") !== "",
  );
  for (const end of endsOfTheForm) {
    await moveTo(popup, end);
    await endsAreInside(popup, ["#edit-msg", "#btn-cancel", "#btn-save"]);
  }
  log(`${form}: 메시지가 맨 위에서도, 맨 아래에서도 팝업 안에 있음`);
}

async function opensTheDevicesInSight(tab: Page) {
  const popup = await openTheForm["a login that is there"](tab);
  await popup.setViewport({ width: widthOfThePopup, height: lowerThanTheForm });
  await popup.bringToFront();
  await moveTo(popup, "end");
  await popup.click("#btn-share");
  assert.deepEqual(await placeOf(popup, "#share-panel"), {
    id: "share-panel",
    isWhole: true,
  });
  await shot(popup, "devices");
  await popup.close();
  log("다른 기기로 보내기: 펼친 기기 목록이 취소와 저장에 가려지지 않음");
}

async function looksAtTheForm(tab: Page, form: Form) {
  const popup = await openTheForm[form](tab);
  await popup.setViewport({ width: widthOfThePopup, height: lowerThanTheForm });
  await shot(popup, `form-of-${form.replaceAll(" ", "-")}`);
  await keepsItsEndsInSight(popup, form);
  await coversNoFieldWithTheFocus(popup, form);
  await keepsItsMessageInSight(popup, form);
  await shot(popup, `message-of-${form.replaceAll(" ", "-")}`);
  await coversNoFieldWithTheFocus(popup, form);
  await popup.close();
}

chromium.prepare();
await site.listen();
try {
  site.begin();
  await chromium.start();
  await withoutTheRegistration(() => showsTheWayToTheAccount("disconnected"));
  await looksAtTheSettings("none");
  await chromium.hold([login]);
  await looksAtTheSettings("locked");
  await chromium.unlockWithoutAPage();
  await looksAtTheSettings("unlocked");
  const tab = await chromium.pageAt(`${siteOfTheTests}/elsewhere`);
  await looksAtTheForm(tab, "a new entry");
  await looksAtTheForm(tab, "a login that is there");
  await opensTheDevicesInSight(tab);
  assert.deepEqual(chromium.errors, []);
  console.log(`\n통과: ${step}개 단계`);
} catch (error) {
  console.error({ errors: chromium.errors, error });
  process.exitCode = 1;
} finally {
  await chromium.remove();
  site.close();
}
