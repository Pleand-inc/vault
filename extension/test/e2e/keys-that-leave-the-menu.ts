import assert from "node:assert/strict";

import {
  eventsHeard,
  idOfTheFocus,
  valueOf,
} from "chrome-vault/test/e2e/events-of-a-page";
import { openTheListIn, rowsOn } from "chrome-vault/test/e2e/list-at-a-field";
import {
  dialogOfTheBrowser,
  dialogThatClosesAtTheEscapeKey,
  dialogThatTakesTheFocusBack,
  loginsOf,
  signIn,
  theDialogStands,
} from "chrome-vault/test/e2e/pages-under-the-parts";
import type { PagesUnderTheParts } from "chrome-vault/test/e2e/pages-under-the-parts";
import { rowWithTheFocus } from "chrome-vault/test/e2e/rows-of-the-menu";
import type { Page } from "puppeteer-core";

const threeLogins = ["kim", "lee", "park"];

async function pressTheTabKeyWithShift(page: Page) {
  await page.keyboard.down("Shift");
  await page.keyboard.press("Tab");
  await page.keyboard.up("Shift");
}

async function theMenuIsGoneAndTheFocusIsIn(page: Page, id: string) {
  assert.equal(await rowsOn(page), null);
  assert.equal(await idOfTheFocus(page), id);
}

const isOfTheKey = (event: string) => /(?:Tab|Escape)$/u.test(event);

async function closesUnheard(page: Page, press: () => Promise<void>) {
  const before = (await eventsHeard(page)).filter(isOfTheKey);
  await press();
  assert.deepEqual((await eventsHeard(page)).filter(isOfTheKey), before);
}

export class KeysThatLeaveTheMenu {
  private readonly pages: PagesUnderTheParts;

  constructor(pages: PagesUnderTheParts) {
    this.pages = pages;
  }

  private opened(body?: string) {
    return this.pages.withTheLoginsOf(threeLogins, "#user", body);
  }

  async goThroughTheRows() {
    const page = await this.opened();
    assert.equal(await rowWithTheFocus(page), "kim");
    for (const row of ["lee", "park"]) {
      await page.keyboard.press("Tab");
      assert.equal(await rowWithTheFocus(page), row);
    }
    await closesUnheard(page, () => page.keyboard.press("Tab"));
    await theMenuIsGoneAndTheFocusIsIn(page, "user");
    await page.close();

    const back = await this.opened();
    await closesUnheard(back, () => pressTheTabKeyWithShift(back));
    await theMenuIsGoneAndTheFocusIsIn(back, "user");
    await back.close();

    const inTheMiddle = await this.opened();
    await inTheMiddle.keyboard.press("Tab");
    await inTheMiddle.keyboard.press("Tab");
    await pressTheTabKeyWithShift(inTheMiddle);
    assert.equal(await rowWithTheFocus(inTheMiddle), "lee");
    await inTheMiddle.close();
  }

  private async openedInADialogThatTookTheFocusBack() {
    const page = await this.opened(dialogThatTakesTheFocusBack);
    assert.deepEqual(await rowsOn(page), threeLogins);
    assert.equal(await idOfTheFocus(page), "user");
    return page;
  }

  async goOnInADialogThatTakesTheFocusBack() {
    const tab = await this.openedInADialogThatTookTheFocusBack();
    await tab.keyboard.press("Tab");
    await theMenuIsGoneAndTheFocusIsIn(tab, "password");
    await tab.close();

    const escape = await this.openedInADialogThatTookTheFocusBack();
    await closesUnheard(escape, () => escape.keyboard.press("Escape"));
    await theMenuIsGoneAndTheFocusIsIn(escape, "user");
    assert.equal(await theDialogStands(escape), true);
    await escape.close();
  }

  async giveTheFocusToTheField() {
    const page = await this.pages.pageWith(signIn, loginsOf(threeLogins));
    await page.focus("#link");
    await openTheListIn(page, "#password");
    await page.keyboard.press("Escape");
    await theMenuIsGoneAndTheFocusIsIn(page, "password");
    await page.keyboard.press("a");
    assert.equal(await valueOf(page, "#password"), "a");
    await page.close();
  }

  async leaveADialogOpen() {
    for (const body of [dialogThatClosesAtTheEscapeKey, dialogOfTheBrowser]) {
      const page = await this.opened(body);
      await closesUnheard(page, () => page.keyboard.press("Escape"));
      assert.equal(await rowsOn(page), null);
      assert.equal(await theDialogStands(page), true);
      await page.keyboard.press("Escape");
      assert.equal(await theDialogStands(page), false);
      await page.close();
    }
  }

  async leaveTheFocusOnAnotherThing() {
    const onTheLink = await this.opened();
    await onTheLink.focus("#link");
    await closesUnheard(onTheLink, () => onTheLink.keyboard.press("Escape"));
    await theMenuIsGoneAndTheFocusIsIn(onTheLink, "link");
    await onTheLink.close();

    const onNothing = await this.opened();
    await onNothing.$eval("#link", (link) => {
      if (!(link instanceof HTMLElement)) return;
      link.focus();
      link.blur();
    });
    assert.equal(
      await onNothing.evaluate(() => document.activeElement?.localName),
      "body",
    );
    await onNothing.keyboard.press("Escape");
    assert.equal(await rowsOn(onNothing), null);
    await onNothing.close();
  }
}
