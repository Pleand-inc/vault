import assert from "node:assert/strict";

import {
  eventsHeard,
  idOfTheFocus,
  idUnderTheLastPress,
  pressAgain,
} from "chrome-vault/test/e2e/events-of-a-page";
import type { MultiplePress } from "chrome-vault/test/e2e/events-of-a-page";
import {
  openTheListIn,
  pressInTheList,
  rowsOn,
} from "chrome-vault/test/e2e/list-at-a-field";
import {
  isMade,
  isNotMade,
  loginsMadeFor,
  offer,
} from "chrome-vault/test/e2e/making-a-password";
import {
  noFormIsSent,
  signUpUnderTheParts,
  untilTheFormIsSent,
  untilTheLoginIsFilled,
} from "chrome-vault/test/e2e/pages-under-the-parts";
import type { PagesUnderTheParts } from "chrome-vault/test/e2e/pages-under-the-parts";
import {
  boxOf,
  pressInTheBox,
  untilTheBoxIsGone,
  untilTheBoxSays,
} from "chrome-vault/test/e2e/parts-in-a-page";
import { placeOfTheRow } from "chrome-vault/test/e2e/rows-of-the-menu";
import { plain } from "code-checks/values/kind";
import type { Page } from "puppeteer-core";

const aboveTheMiddleOfTheRow = 11;

const isOfAFurtherPress = (event: string) =>
  /\d$/u.test(event) && !event.endsWith(" 1");

async function aFurtherPressIsKept(
  page: Page,
  press: MultiplePress = "double",
) {
  const focused = await idOfTheFocus(page);
  await pressAgain(page, press);
  await noFormIsSent(page);
  assert.equal(await idOfTheFocus(page), focused);
  assert.deepEqual((await eventsHeard(page)).filter(isOfAFurtherPress), []);
}

export async function aFurtherPressOverTheButtonIsKept(
  page: Page,
  press: MultiplePress = "double",
) {
  assert.equal(await idUnderTheLastPress(page), "send");
  await aFurtherPressIsKept(page, press);
}

export class PressesOnTheParts {
  private readonly pages: PagesUnderTheParts;

  constructor(pages: PagesUnderTheParts) {
    this.pages = pages;
  }

  private async filledByTheRowOfKim() {
    const page = await this.pages.withTheLoginsOf(["kim", "lee"], "#password");
    await pressInTheList(page, "kim");
    await untilTheLoginIsFilled(page, "kim");
    assert.equal(await rowsOn(page), null);
    return page;
  }

  async areOneWhereTheyAreCountedTogether() {
    for (const press of ["double", "triple"] as const) {
      const page = await this.filledByTheRowOfKim();
      await aFurtherPressOverTheButtonIsKept(page, press);
      await page.close();
    }

    const page = await this.pages.withTheOffer();
    await pressInTheList(page, offer);
    await untilTheBoxSays(page, isMade);
    await aFurtherPressOverTheButtonIsKept(page);
    assert.equal((await this.pages.chromium.entries()).length, 1);
    await pressInTheBox(page, "닫기");
    await untilTheBoxIsGone(page);
    await aFurtherPressOverTheButtonIsKept(page);
    await page.close();
  }

  async doNotReachThePartThatCameUnderThem() {
    const { chromium, sites } = this.pages;
    const logins = await loginsMadeFor(["kim"], chromium, sites);
    const page = await this.pages.pageWith(signUpUnderTheParts, logins);
    await openTheListIn(page, "#password");
    await this.pages.whileTheHostIsAway(async () => {
      const middle = await placeOfTheRow(page, offer);
      const y = middle.y - aboveTheMiddleOfTheRow;
      await page.mouse.click(middle.x, y);
      await untilTheBoxSays(page, isNotMade);
      const place = (await boxOf(page))?.place;
      assert.ok(place);
      assert.ok(plain(place.y) < y && y < plain(place.y) + plain(place.height));
      await aFurtherPressIsKept(page);
    });
    const box = await boxOf(page);
    assert.deepEqual([box?.text, box?.button], [isNotMade, "닫기"]);
    await page.close();
  }

  async reachThePageAfterOneThatIsCountedAnew() {
    const sent = await this.filledByTheRowOfKim();
    await sent.click("#send");
    await untilTheFormIsSent(sent);
    await sent.close();

    const page = await this.filledByTheRowOfKim();
    const before = (await eventsHeard(page)).length;
    await page.click("#word");
    await page.click("#word", { count: 2 });
    const heard = (await eventsHeard(page)).slice(before);
    assert.deepEqual(
      heard.filter((event) => event.startsWith("word ")),
      [
        "word mousedown 1",
        "word mouseup 1",
        "word click 1",
        "word mousedown 1",
        "word mouseup 1",
        "word click 1",
        "word mousedown 2",
        "word mouseup 2",
        "word click 2",
        "word dblclick 2",
      ],
    );
    await page.close();
  }
}
