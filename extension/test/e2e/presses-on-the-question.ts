import assert from "node:assert/strict";

import {
  recordTheEvents,
  untilTheFocusIsIn,
} from "chrome-vault/test/e2e/events-of-a-page";
import { itsRepeatsAreKept } from "chrome-vault/test/e2e/keys-held-on-the-parts";
import { openTheListIn } from "chrome-vault/test/e2e/list-at-a-field";
import {
  formOfALogin,
  typeTheLogin,
} from "chrome-vault/test/e2e/pages-that-sign-in";
import {
  findingUnderTheParts,
  loginsOf,
  signIn,
  untilTheLoginIsFilled,
} from "chrome-vault/test/e2e/pages-under-the-parts";
import type { PagesUnderTheParts } from "chrome-vault/test/e2e/pages-under-the-parts";
import { aFurtherPressOverTheButtonIsKept } from "chrome-vault/test/e2e/presses-on-the-parts";
import {
  comeTo,
  pressInTheQuestion,
  untilTheQuestion,
  whoseLoginIsAsked,
} from "chrome-vault/test/e2e/question-of-a-login";
import { placeOfTheRow } from "chrome-vault/test/e2e/rows-of-the-menu";

export class PressesOnTheQuestion {
  private readonly pages: PagesUnderTheParts;

  constructor(pages: PagesUnderTheParts) {
    this.pages = pages;
  }

  private async askedOverAForm(username: string) {
    const page = await this.pages.pageWith(
      formOfALogin.replace("/home", "/after"),
      [],
    );
    this.pages.sites.give("/after", findingUnderTheParts);
    await typeTheLogin(page, username);
    await page.click("#send");
    await untilTheQuestion(page);
    await recordTheEvents(page);
    await page.focus("#find");
    return page;
  }

  async areOneWhereTheyAreCountedTogether() {
    const closed = await this.askedOverAForm("yoon");
    await pressInTheQuestion(closed, "닫기");
    await untilTheQuestion(closed, (question) => question === null);
    await aFurtherPressOverTheButtonIsKept(closed);
    await closed.close();

    const kept = await this.askedOverAForm("shin");
    await pressInTheQuestion(kept, "저장", { count: 2 });
    await untilTheQuestion(
      kept,
      (question) => question?.sentence === "저장했어요",
    );
    assert.equal((await this.pages.chromium.entries()).length, 1);
    await kept.close();
  }

  async handNoTypedLogin() {
    const page = await this.pages.pageWith(signIn, loginsOf(["kim", "lee"]));
    await typeTheLogin(page, "park");
    await openTheListIn(page, "#password");
    const { x, y } = await placeOfTheRow(page, "kim");
    await page.mouse.click(x, y, { count: 2 });
    await untilTheLoginIsFilled(page, "kim");
    await page.click("#link");
    await page.waitForSelector("#search");
    assert.equal(await whoseLoginIsAsked(page), null);
    await page.close();
  }

  async areOneWhileTheKeyIsHeld() {
    const page = await this.askedOverAForm("moon");
    await comeTo(page, "닫기");
    await page.keyboard.down("Enter");
    await untilTheQuestion(page, (question) => question === null);
    await untilTheFocusIsIn(page, "send");
    await itsRepeatsAreKept(page, "Enter");
    await page.close();
  }
}
