import assert from "node:assert/strict";

import {
  eventsHeard,
  repeatThreeTimes,
  untilTheFocusIsIn,
  valueOf,
} from "chrome-vault/test/e2e/events-of-a-page";
import { rowsOn } from "chrome-vault/test/e2e/list-at-a-field";
import { isMade, isNotMade } from "chrome-vault/test/e2e/making-a-password";
import {
  dialogOfTheBrowser,
  dialogThatClosesAtTheEscapeKey,
  makeTheDialogModal,
  noFormIsSent,
  passwordOf,
  theDialogStands,
  untilTheFormIsSent,
  untilTheLoginIsFilled,
} from "chrome-vault/test/e2e/pages-under-the-parts";
import type { PagesUnderTheParts } from "chrome-vault/test/e2e/pages-under-the-parts";
import {
  boxOf,
  untilTheBoxIsGone,
  untilTheBoxSays,
} from "chrome-vault/test/e2e/parts-in-a-page";
import { rowWithTheFocus } from "chrome-vault/test/e2e/rows-of-the-menu";
import type { KeyInput, Page } from "puppeteer-core";

const threeLogins = ["kim", "lee", "park"];

export async function itsRepeatsAreKept(page: Page, key: KeyInput) {
  await repeatThreeTimes(page, key);
  await noFormIsSent(page);
  assert.deepEqual(
    (await eventsHeard(page)).filter((event) => event.endsWith(" repeats")),
    [],
  );
  await page.keyboard.up(key);
}

const comeToTheButtonOfTheBox = async (page: Page) => {
  await page.evaluate(() => {
    const before = document.createElement("button");
    document.querySelector("vault-inline-box")?.before(before);
    before.focus();
  });
  await page.keyboard.press("Tab");
  assert.equal((await boxOf(page))?.hasTheFocus, true);
};

export class KeysHeldOnTheParts {
  private readonly pages: PagesUnderTheParts;

  constructor(pages: PagesUnderTheParts) {
    this.pages = pages;
  }

  private async filledWithTheKeyDown() {
    const page = await this.pages.withTheLoginsOf(["kim", "lee"], "#password");
    await page.keyboard.down("Enter");
    await untilTheLoginIsFilled(page, "kim");
    await untilTheFocusIsIn(page, "password");
    return page;
  }

  private async areOnePressOnALogin() {
    const page = await this.filledWithTheKeyDown();
    await itsRepeatsAreKept(page, "Enter");
    assert.equal(await valueOf(page, "#password"), passwordOf("kim"));
    await page.close();
  }

  private async areOnePressOnTheOfferAndOnTheBoxAfterIt() {
    const page = await this.pages.withTheOffer();
    await page.keyboard.down("Enter");
    await untilTheBoxSays(page, isMade);
    await itsRepeatsAreKept(page, "Enter");
    assert.equal((await this.pages.chromium.entries()).length, 1);
    await comeToTheButtonOfTheBox(page);
    await page.keyboard.down("Enter");
    await untilTheBoxIsGone(page);
    await untilTheFocusIsIn(page, "password");
    await itsRepeatsAreKept(page, "Enter");
    await page.close();
  }

  private async closeTheMenuOnceWithTheTabKey() {
    const page = await this.pages.withTheLoginsOf(threeLogins, "#user");
    await page.keyboard.down("Tab");
    await page.keyboard.down("Tab");
    await itsRepeatsAreKept(page, "Tab");
    assert.equal(await rowsOn(page), null);
    await untilTheFocusIsIn(page, "user");
    await page.close();
  }

  private async closeTheMenuOnceWithTheEscapeKey() {
    const page = await this.pages.withTheLoginsOf(
      threeLogins,
      "#user",
      dialogThatClosesAtTheEscapeKey,
    );
    await page.keyboard.down("Escape");
    await itsRepeatsAreKept(page, "Escape");
    assert.equal(await rowsOn(page), null);
    assert.equal(await theDialogStands(page), true);
    await page.close();
  }

  private async leaveADialogOfTheBrowserOpen() {
    for (const isModal of [true, false]) {
      const page = await this.pages.withTheLoginsOf(
        threeLogins,
        "#user",
        dialogOfTheBrowser,
      );
      if (isModal) await makeTheDialogModal(page);
      assert.deepEqual(await rowsOn(page), threeLogins);
      await page.keyboard.down("Escape");
      await itsRepeatsAreKept(page, "Escape");
      assert.equal(await rowsOn(page), null);
      assert.equal(await theDialogStands(page), true);
      await page.keyboard.press("Escape");
      assert.equal(await theDialogStands(page), false);
      await page.close();
    }
  }

  async areOnePress() {
    await this.areOnePressOnALogin();
    await this.areOnePressOnTheOfferAndOnTheBoxAfterIt();
    await this.closeTheMenuOnceWithTheTabKey();
    await this.closeTheMenuOnceWithTheEscapeKey();
    await this.leaveADialogOfTheBrowserOpen();
  }

  async doNotReachThePartThatGotTheFocus() {
    const page = await this.pages.withTheOffer();
    await this.pages.whileTheHostIsAway(async () => {
      await page.keyboard.down("Enter");
      await untilTheBoxSays(page, isNotMade);
      assert.equal((await boxOf(page))?.hasTheFocus, true);
      await itsRepeatsAreKept(page, "Enter");
    });
    assert.equal((await boxOf(page))?.text, isNotMade);
    await page.close();
  }

  async areKeptAlsoAfterAnotherKey() {
    const page = await this.filledWithTheKeyDown();
    await page.keyboard.down("Shift");
    await itsRepeatsAreKept(page, "Enter");
    await page.keyboard.up("Shift");
    await page.close();
  }

  async letALetterThroughMeanwhile() {
    const page = await this.filledWithTheKeyDown();
    await page.keyboard.press("a");
    assert.ok((await eventsHeard(page)).includes("document a"));
    assert.equal(
      await valueOf(page, "#password"),
      `${passwordOf("kim")}a` as const,
    );
    await page.keyboard.up("Enter");
    await page.close();
  }

  async reachThePageOnceTheyArePressedAnew() {
    const sent = await this.filledWithTheKeyDown();
    await sent.keyboard.up("Enter");
    await sent.keyboard.press("Enter");
    await untilTheFormIsSent(sent);
    await sent.close();

    const page = await this.filledWithTheKeyDown();
    await page.keyboard.up("Enter");
    await page.keyboard.down("a");
    await repeatThreeTimes(page, "a");
    await page.keyboard.up("a");
    assert.equal(
      await valueOf(page, "#password"),
      `${passwordOf("kim")}aaaa` as const,
    );
    await page.close();
  }

  async moveTheFocusAtEachRepeatOfAnArrow() {
    const page = await this.pages.withTheLoginsOf(
      [...threeLogins, "shin"],
      "#user",
    );
    assert.equal(await rowWithTheFocus(page), "kim");
    await repeatThreeTimes(page, "ArrowDown");
    await page.keyboard.up("ArrowDown");
    assert.equal(await rowWithTheFocus(page), "shin");
    await repeatThreeTimes(page, "ArrowUp");
    await page.keyboard.up("ArrowUp");
    assert.equal(await rowWithTheFocus(page), "kim");
    await page.close();
  }
}
