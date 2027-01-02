import assert from "node:assert/strict";
import path from "node:path";

import { z } from "chrome-vault/src/schemas";
import type { Entry } from "chrome-vault/src/vault";
import { waitUntil } from "chrome-vault/test/e2e/changing-browser";
import type { ChangingBrowser } from "chrome-vault/test/e2e/changing-browser";
import { askForTheLook } from "chrome-vault/test/e2e/colors-of-a-part";
import { valueOf } from "chrome-vault/test/e2e/events-of-a-page";
import {
  openTheListIn,
  openTheListWithTheKeyboard,
  rowsOn,
} from "chrome-vault/test/e2e/list-at-a-field";
import {
  isMade,
  loginsMadeFor,
  offer,
} from "chrome-vault/test/e2e/making-a-password";
import { signUp } from "chrome-vault/test/e2e/pages-that-sign-up";
import {
  pixels,
  readInTheRootsOf,
  untilTheBoxSays,
} from "chrome-vault/test/e2e/parts-in-a-page";
import { siteOfTheLogin } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { SitesOfATab } from "chrome-vault/test/e2e/sites-of-a-tab";
import { plain } from "code-checks/values/kind";
import type { Page } from "puppeteer-core";

const folderOfTheScreens = process.env.SHOTS_DIR;
const field = "#password";
const first = "kim";
const second = "lee";
const third = "park";
const namesOfTheLogins = [first, second, third];
const distanceOfTheScroll = 250;
const pageToScroll =
  `<div style="height:250px"></div>${signUp}<div style="height:3000px"></div>` as const;

const rowShown = z.object({
  name: z.string(),
  hasTheFocus: z.boolean(),
  isUnderThePointer: z.boolean(),
  isLit: z.boolean(),
  background: z.string(),
  x: pixels,
  y: pixels,
});

function rowsIn(root: ShadowRoot) {
  const probe = document.createElement("i");
  probe.style.backgroundColor = "var(--accent-soft)";
  root.querySelector(".menu")?.append(probe);
  const colorOfALitRow = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return [...root.querySelectorAll("button")].map((row) => {
    const { x, y, width, height } = row.getBoundingClientRect();
    const { backgroundColor } = getComputedStyle(row);
    return {
      name: (row.querySelector(".user") ?? row).textContent,
      hasTheFocus: root.activeElement === row,
      isUnderThePointer: row.matches(":hover"),
      isLit: backgroundColor === colorOfALitRow,
      background: backgroundColor,
      x: x + width / 2,
      y: y + height / 2,
    };
  });
}

async function rowsShown(page: Page) {
  const [rows, ...more] = rowShown
    .array()
    .array()
    .parse(await readInTheRootsOf(page, "vault-inline-menu", rowsIn));
  assert.ok(rows, "no menu");
  assert.equal(more.length, 0);
  return rows;
}

async function rowNamed(page: Page, name: string) {
  const row = (await rowsShown(page)).find((each) => each.name === name);
  assert.ok(row, `no row ${name}`);
  return row;
}

export const rowWithTheFocus = async (page: Page) =>
  (await rowsShown(page)).find(({ hasTheFocus }) => hasTheFocus)?.name ?? null;

export async function placeOfTheRow(page: Page, name: string) {
  const { x, y } = await rowNamed(page, name);
  return { x: plain(x), y: plain(y) };
}

async function moveOver(page: Page, name: string) {
  const { x, y } = await placeOfTheRow(page, name);
  await page.mouse.move(x, y);
  return { x, y };
}

const untilUnderThePointer = (page: Page, name: string) =>
  waitUntil(
    `the row ${name} is under the pointer`,
    async () => (await rowNamed(page, name)).isUnderThePointer,
  );

async function isTheOneLitRow(page: Page, name: string) {
  const rows = await rowsShown(page);
  assert.deepEqual(
    rows.filter(({ isLit }) => isLit).map((row) => row.name),
    [name],
  );
  assert.equal((await rowNamed(page, name)).hasTheFocus, true);
}

export class RowsOfTheMenu {
  private readonly chromium: ChangingBrowser;
  private readonly sites: SitesOfATab;
  private logins = new Array<Entry>();

  constructor(chromium: ChangingBrowser, sites: SitesOfATab) {
    this.chromium = chromium;
    this.sites = sites;
  }

  async prepare() {
    this.logins = await loginsMadeFor(
      namesOfTheLogins,
      this.chromium,
      this.sites,
    );
  }

  private async opened() {
    await this.chromium.hold(this.logins);
    this.sites.give("/rows", pageToScroll);
    const page = await this.sites.tabAt(`${siteOfTheLogin}/rows`);
    await askForTheLook(page, "light");
    await openTheListIn(page, field);
    assert.deepEqual(
      (await rowsShown(page)).map(({ name }) => name),
      [...namesOfTheLogins, offer],
    );
    await isTheOneLitRow(page, first);
    return page;
  }

  private async openedWithTheSecondRowChosen() {
    const page = await this.opened();
    const atRest = await rowNamed(page, third);
    const place = await moveOver(page, third);
    await isTheOneLitRow(page, third);
    await page.keyboard.press("ArrowUp");
    await isTheOneLitRow(page, second);
    const row = await rowNamed(page, third);
    assert.equal(row.isUnderThePointer, true);
    assert.equal(row.background, atRest.background);
    return { page, place };
  }

  private async returnKeyFills(page: Page, username: string) {
    const login = this.logins.find((each) => each.username === username);
    assert.ok(login);
    await page.keyboard.press("Enter");
    await waitUntil(
      `the login of ${username} is filled`,
      async () => (await valueOf(page, field)) === login.password,
    );
    assert.equal(await valueOf(page, "#user"), username);
  }

  async takeTheFocusFromAPointerThatMoves() {
    const filled = await this.opened();
    await moveOver(filled, third);
    await isTheOneLitRow(filled, third);
    if (folderOfTheScreens !== undefined)
      await filled.screenshot({
        path: path.join(
          folderOfTheScreens,
          "menu-pointer-on-the-third-row.png",
        ),
      });
    await this.returnKeyFills(filled, third);
    await filled.close();

    const made = await this.opened();
    await moveOver(made, offer);
    await isTheOneLitRow(made, offer);
    await made.keyboard.press("Enter");
    await untilTheBoxSays(made, isMade);
    const held = new Set(this.logins.map(({ id }) => id));
    const [login, ...more] = (await this.chromium.entries()).filter(
      ({ id }) => !held.has(id),
    );
    assert.ok(login);
    assert.equal(more.length, 0);
    assert.equal(await valueOf(made, field), login.password);
    await made.close();
  }

  async followTheArrowKeysAndThePointerInTurn() {
    const byTheKey = await this.openedWithTheSecondRowChosen();
    await this.returnKeyFills(byTheKey.page, second);
    await byTheKey.page.close();

    const { page, place } = await this.openedWithTheSecondRowChosen();
    await page.mouse.move(place.x + 10, place.y);
    await isTheOneLitRow(page, third);
    await page.close();
  }

  async stayWhereTheyAreUnderAPointerThatRests() {
    const page = await this.opened();
    const { x, y } = await placeOfTheRow(page, third);
    await page.keyboard.press("Escape");
    assert.equal(await rowsOn(page), null);
    await page.mouse.move(x, y);
    await openTheListWithTheKeyboard(page, field);
    await untilUnderThePointer(page, third);
    await isTheOneLitRow(page, first);
    await page.mouse.move(x, y);
    await isTheOneLitRow(page, first);
    await page.close();

    const scrolled = await this.opened();
    const place = await placeOfTheRow(scrolled, third);
    const beside = { x: place.x, y: place.y - distanceOfTheScroll };
    await scrolled.mouse.move(beside.x, beside.y);
    await isTheOneLitRow(scrolled, first);
    await scrolled.mouse.wheel({ deltaY: distanceOfTheScroll });
    await untilUnderThePointer(scrolled, third);
    await isTheOneLitRow(scrolled, first);
    await scrolled.mouse.move(beside.x, beside.y);
    await isTheOneLitRow(scrolled, first);
    await scrolled.close();
  }

  async keepTheFocusWhenThePointerLeaves() {
    const page = await this.opened();
    await moveOver(page, third);
    await page.mouse.move(1, 1);
    assert.equal((await rowNamed(page, third)).isUnderThePointer, false);
    await isTheOneLitRow(page, third);
    await page.close();
  }
}
