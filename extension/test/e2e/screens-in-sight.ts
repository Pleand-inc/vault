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
  otherHostOfTheTests,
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

const secondLogin = {
  ...entryOf("shop of the second person", "password of the second person"),
  url: siteOfTheTests,
  username: "jiho",
} satisfies Entry;

const key = {
  ...entryOf("key of a service", "value of the key"),
  url: "https://api.example.com",
  username: "",
  kind: "key",
  scheme: "bearer",
} satisfies Entry;

const noColor = "rgba(0, 0, 0, 0)";
const buttonsBesideTheFill = [
  "btn-record",
  "btn-lock",
  "btn-settings",
  "btn-select",
  "btn-add",
];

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

const colorsOfThePopup = (popup: Page) =>
  popup.evaluate(() => {
    const probe = document.createElement("i");
    probe.style.backgroundColor = "var(--accent)";
    document.body.append(probe);
    const accent = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { accent, page: getComputedStyle(document.body).backgroundColor };
  });

const shownAt = (popup: Page, selector: string) =>
  popup.$$eval(selector, (parts) =>
    parts
      .filter((part) => part.getClientRects().length > 0)
      .map((part) => {
        const { backgroundColor, borderTopColor, borderTopWidth } =
          getComputedStyle(part);
        return {
          id: part.id || part.closest<HTMLElement>(".entry")?.dataset.id || "",
          background: backgroundColor,
          border: borderTopColor,
          widthOfTheBorder: borderTopWidth,
        };
      }),
  );

async function drawingOfThePopup(popup: Page) {
  return {
    ...(await colorsOfThePopup(popup)),
    head: await shownAt(popup, ".bar"),
    fills: await shownAt(popup, '[data-action="fill"]'),
    besideTheFill: await shownAt(
      popup,
      "#btn-add, #btn-select, .bar-actions .btn",
    ),
    copies: await shownAt(popup, ".entry-actions .btn:not([data-action])"),
    opens: await shownAt(popup, ".entry-main"),
    withoutABorder: await shownAt(
      popup,
      "#btn-select, .bar-actions .btn, .entry-actions .btn:not([data-action])",
    ),
    rows: await shownAt(popup, ".entry"),
    ordinary: await shownAt(popup, "#btn-add, #btn-cancel"),
    install: await shownAt(popup, "#btn-app-update"),
  };
}

type Drawing = Awaited<ReturnType<typeof drawingOfThePopup>>;

const backgroundsOf = (parts: Drawing["rows"]) =>
  parts.map(({ background }) => background);

const idsOf = (parts: Drawing["rows"]) => parts.map(({ id }) => id);

const rowOf = ({ rows }: Drawing, entry: Entry) => {
  const row = rows.find(({ id }) => id === entry.id);
  assert.ok(row, entry.title);
  return row;
};

async function listBeside(tab: Page, part = "#list .entry") {
  const popup = await chromium.popupInATabBeside(
    tab,
    pixelsOfAPage.of(widthOfThePopup),
  );
  await shows(popup, (at) => document.querySelector(at) !== null, part);
  await popup.bringToFront();
  return popup;
}

function hasNoMainButtonBesideTheFill(drawing: Drawing) {
  assert.deepEqual(idsOf(drawing.besideTheFill), buttonsBesideTheFill);
  for (const parts of [drawing.besideTheFill, drawing.copies, drawing.opens])
    assert.equal(backgroundsOf(parts).includes(drawing.accent), false);
}

const pointerOffTheParts = (popup: Page) => popup.mouse.move(2, 2);

async function fillsWithTheOneMainButton(popup: Page) {
  const drawing = await drawingOfThePopup(popup);
  assert.deepEqual(idsOf(drawing.fills), [login.id, secondLogin.id]);
  assert.deepEqual(backgroundsOf(drawing.fills), [
    drawing.accent,
    drawing.accent,
  ]);
  assert.equal(drawing.copies.length, 2);
  hasNoMainButtonBesideTheFill(drawing);
  log("목록: 이 사이트의 로그인 둘의 채우기만 강조 색이고, 다른 버튼은 아님");
}

const backgroundOf = (popup: Page, selector: string) =>
  popup.$eval(selector, (part) => getComputedStyle(part).backgroundColor);

const borderOf = (popup: Page, selector: string) =>
  popup.$eval(selector, (part) => getComputedStyle(part).borderTopColor);

const copyOfTheLogin =
  `.entry[data-id="${login.id}"] .entry-actions .btn:not([data-action])` as const;

async function drawsTheOtherButtonsWithoutABorder(popup: Page) {
  const { withoutABorder, page } = await drawingOfThePopup(popup);
  assert.equal(withoutABorder.length, 6);
  for (const button of withoutABorder)
    assert.deepEqual(
      { background: button.background, border: button.border },
      { background: noColor, border: noColor },
      button.id,
    );
  const surfaceOfTheRow = rowOf(await drawingOfThePopup(popup), login);
  for (const button of ["#btn-settings", "#btn-select", copyOfTheLogin]) {
    await popup.hover(button);
    assert.equal(
      [noColor, page, surfaceOfTheRow.background].includes(
        await backgroundOf(popup, button),
      ),
      false,
      button,
    );
  }
  await pointerOffTheParts(popup);
  assert.equal(await backgroundOf(popup, "#btn-settings"), noColor);
  log(
    "목록: 아이디 복사, 보내기, 머리의 버튼은 테두리와 바탕이 없고, 포인터가 올라가면 페이지와도 줄과도 다른 바탕이 생김",
  );
}

const leftEdges = (popup: Page, selector: string) =>
  popup.$$eval(selector, (parts) =>
    parts.map((part) => part.getBoundingClientRect().left),
  );

async function keepsThePlacesOfTheButtons(popup: Page) {
  for (const selector of [
    "#btn-record, #btn-lock, #btn-settings",
    "#search, #btn-select, #btn-add",
    `.entry[data-id="${login.id}"] .entry-actions .btn`,
  ]) {
    const edges = await leftEdges(popup, selector);
    assert.deepEqual(
      edges,
      edges.toSorted((one, other) => one - other),
      selector,
    );
  }
  assert.deepEqual(
    await popup.$$eval(
      `.entry[data-id="${login.id}"] .entry-actions .btn`,
      (buttons) => buttons.map((button) => button.textContent),
    ),
    ["채우기", "아이디 복사"],
  );
  log(
    "목록: 머리의 버튼 셋, 검색 줄의 보내기, 줄의 아이디 복사는 제자리에 있음",
  );
}

const partWithTheFocus = (popup: Page) =>
  popup.evaluate(() => {
    const part = document.activeElement ?? document.body;
    const { borderTopColor, borderTopWidth } = getComputedStyle(part);
    return {
      name: part.id || part.textContent,
      border: borderTopColor,
      widthOfTheBorder: borderTopWidth,
    };
  });

async function focusAfterATab(popup: Page) {
  await popup.keyboard.press("Tab");
  return partWithTheFocus(popup);
}

async function showsTheFocusOfTheKeyboard(popup: Page) {
  const { accent } = await colorsOfThePopup(popup);
  await popup.focus("#search");
  await popup.keyboard.down("Shift");
  const settings = await focusAfterATab(popup);
  await popup.keyboard.up("Shift");
  const search = await focusAfterATab(popup);
  const send = await focusAfterATab(popup);
  const settingsAfter = await borderOf(popup, "#btn-settings");
  const add = await focusAfterATab(popup);
  await focusAfterATab(popup);
  const fill = await focusAfterATab(popup);
  const copy = await focusAfterATab(popup);
  assert.deepEqual(
    [settings, search, send, add, fill, copy].map(({ name }) => name),
    [
      "btn-settings",
      "search",
      "btn-select",
      "btn-add",
      "채우기",
      "아이디 복사",
    ],
  );
  assert.equal(add.border, accent);
  for (const button of [settings, send, copy])
    assert.deepEqual({ ...button, name: add.name }, add, button.name);
  assert.equal(settingsAfter, noColor);
  await popup.focus("#search");
  log(
    "목록: 설정, 보내기, 아이디 복사는 키보드 포커스가 오면 + 추가와 같은 강조 색 테두리가 생기고, 떠나면 없어짐",
  );
}

async function setsTheRowsOfTheSiteApart(popup: Page) {
  const before = await drawingOfThePopup(popup);
  const filled = rowOf(before, login);
  assert.notEqual(filled.background, noColor);
  assert.notEqual(filled.background, before.page);
  assert.deepEqual(
    {
      background: rowOf(before, key).background,
      border: rowOf(before, key).border,
    },
    { background: noColor, border: noColor },
  );
  await popup.hover(`.entry[data-id="${key.id}"]`);
  const under = rowOf(await drawingOfThePopup(popup), key).background;
  assert.equal(
    [noColor, before.page, filled.background].includes(under),
    false,
  );
  await pointerOffTheParts(popup);
  assert.equal(rowOf(await drawingOfThePopup(popup), key).background, noColor);
  log(
    "목록: 채울 수 있는 로그인의 줄은 제 바탕이 있고, 다른 항목의 줄은 포인터가 올라갈 때만 다른 바탕임",
  );
}

async function keepsTheInstallAsAMainButton(popup: Page) {
  await popup.$eval("#update-bar", (bar) => {
    if (bar instanceof HTMLElement) bar.hidden = false;
  });
  const { install, fills, accent } = await drawingOfThePopup(popup);
  assert.deepEqual(backgroundsOf([...install, ...fills]), [
    accent,
    accent,
    accent,
  ]);
  await popup.$eval("#update-bar", (bar) => {
    if (bar instanceof HTMLElement) bar.hidden = true;
  });
  log("목록: 업데이트 줄의 설치는 채우기와 같은 강조 색임");
}

async function keepsTheSurfaceWhileEntriesAreChosen(popup: Page) {
  await popup.click("#btn-select");
  await shows(popup, () => document.querySelector(".entry .pick") !== null);
  const drawing = await drawingOfThePopup(popup);
  assert.deepEqual(drawing.fills, []);
  assert.notEqual(rowOf(drawing, login).background, noColor);
  await popup.click("#btn-select-cancel");
  await pointerOffTheParts(popup);
  log(
    "목록: 보낼 항목을 고르는 동안에도 채울 수 있는 로그인의 줄은 제 바탕이 있음",
  );
}

async function drawsTheAddAsAnOrdinaryButton(popup: Page) {
  const inTheList = await drawingOfThePopup(popup);
  await popup.$eval("#btn-add", (add) => {
    if (add instanceof HTMLElement) add.click();
  });
  await shows(
    popup,
    () => document.querySelector("#screen-edit:not([hidden])") !== null,
  );
  const onTheEditScreen = await drawingOfThePopup(popup);
  const [add] = inTheList.ordinary;
  const [cancel] = onTheEditScreen.ordinary;
  assert.ok(add);
  assert.ok(cancel);
  assert.deepEqual({ ...add, id: "" }, { ...cancel, id: "" });
  assert.deepEqual(
    backgroundsOf([...inTheList.head, ...onTheEditScreen.head]),
    [inTheList.page, inTheList.page],
  );
  log(
    "목록과 편집 화면: + 추가는 취소와 같은 바탕과 테두리이고, 머리는 페이지와 같은 색임",
  );
}

async function looksAtTheList(tab: Page) {
  const popup = await listBeside(tab);
  await pointerOffTheParts(popup);
  await shot(popup, "list-of-a-site-with-logins");
  await fillsWithTheOneMainButton(popup);
  await drawsTheOtherButtonsWithoutABorder(popup);
  await keepsThePlacesOfTheButtons(popup);
  await showsTheFocusOfTheKeyboard(popup);
  await setsTheRowsOfTheSiteApart(popup);
  await keepsTheInstallAsAMainButton(popup);
  await keepsTheSurfaceWhileEntriesAreChosen(popup);
  await drawsTheAddAsAnOrdinaryButton(popup);
  await popup.close();
}

const colorsOfTheSentences = ["var(--text)", "var(--muted)"] as const;

const colorsOfTheText = (popup: Page) =>
  popup.evaluate((names) => {
    const probe = document.createElement("i");
    document.body.append(probe);
    const colors = names.map((name) => {
      probe.style.color = name;
      return getComputedStyle(probe).color;
    });
    probe.remove();
    return colors;
  }, colorsOfTheSentences);

const groupOfTheSite = (popup: Page) =>
  popup.evaluate(() => {
    const group = document.querySelector(".site-without-a-login");
    const sentences = [...(group?.querySelectorAll("p") ?? [])];
    const boxes = sentences.map((part) => part.getBoundingClientRect());
    return {
      colors: sentences.map((part) => getComputedStyle(part).color),
      texts: sentences.map((part) => part.textContent),
      drawn: [group, ...sentences].map((part) => {
        if (part === null) return null;
        const { backgroundColor, borderTopWidth, boxShadow } =
          getComputedStyle(part);
        return { backgroundColor, borderTopWidth, boxShadow };
      }),
      buttons: group?.querySelectorAll("button").length,
      isOneUnderTheOther:
        (boxes[0]?.bottom ?? Infinity) <= (boxes[1]?.top ?? -Infinity),
      isInsideTheWindow: boxes.every(
        ({ left, right, bottom }) =>
          left >= 0 &&
          right <= document.documentElement.clientWidth &&
          bottom <= window.innerHeight,
      ),
    };
  });

const withoutABox = {
  backgroundColor: noColor,
  borderTopWidth: "0px",
  boxShadow: "none",
};

async function saysThatTheSiteHasNoLogin(popup: Page, vault: string) {
  for (const look of ["light", "dark"]) {
    await popup.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: look },
    ]);
    await shot(popup, `site-without-a-login-in-${vault}-${look}`);
    const { colors, ...group } = await groupOfTheSite(popup);
    assert.equal(new Set(colors).size, colorsOfTheSentences.length);
    assert.deepEqual(colors, await colorsOfTheText(popup), look);
    assert.deepEqual(group, {
      texts: [
        "이 사이트의 로그인이 아직 없어요",
        "다음에 로그인할 때 저장할지 물어요. + 추가로 직접 넣을 수도 있어요",
      ],
      drawn: [withoutABox, withoutABox, withoutABox],
      buttons: 0,
      isOneUnderTheOther: true,
      isInsideTheWindow: true,
    });
  }
  log(
    `목록(${vault}): 로그인이 없는 사이트의 두 문장이 밝은 모습과 어두운 모습에서 제 색의 글이고, 상자와 버튼이 없음`,
  );
}

async function looksAtTheListOfAnEmptyVault() {
  await chromium.hold([]);
  const tab = await chromium.pageAt(`${otherHostOfTheTests}/elsewhere`);
  const popup = await listBeside(tab, "#list p");
  await pointerOffTheParts(popup);
  await saysThatTheSiteHasNoLogin(popup, "an-empty-vault");
  await popup.close();
  await tab.close();
}

async function looksAtTheListOfAnotherSite() {
  const tab = await chromium.pageAt(`${otherHostOfTheTests}/elsewhere`);
  const popup = await listBeside(tab);
  await pointerOffTheParts(popup);
  await saysThatTheSiteHasNoLogin(popup, "a-vault-with-entries");
  const drawing = await drawingOfThePopup(popup);
  assert.deepEqual(drawing.fills, []);
  assert.equal(drawing.copies.length, 2);
  hasNoMainButtonBesideTheFill(drawing);
  await popup.close();
  await tab.close();
  log("목록: 로그인이 없는 사이트에서는 채우기가 없고, 강조 색인 버튼도 없음");
}

chromium.prepare();
await site.listen();
try {
  site.begin();
  await chromium.start();
  await withoutTheRegistration(() => showsTheWayToTheAccount("disconnected"));
  await looksAtTheSettings("none");
  await chromium.hold([login, secondLogin, key]);
  await looksAtTheSettings("locked");
  await chromium.unlockWithoutAPage();
  await looksAtTheSettings("unlocked");
  const tab = await chromium.pageAt(`${siteOfTheTests}/elsewhere`);
  await looksAtTheForm(tab, "a new entry");
  await looksAtTheForm(tab, "a login that is there");
  await opensTheDevicesInSight(tab);
  await looksAtTheList(tab);
  await looksAtTheListOfAnotherSite();
  await looksAtTheListOfAnEmptyVault();
  assert.deepEqual(chromium.errors, []);
  console.log(`\n통과: ${step}개 단계`);
} catch (error) {
  console.error({ errors: chromium.errors, error });
  process.exitCode = 1;
} finally {
  await chromium.remove();
  site.close();
}
