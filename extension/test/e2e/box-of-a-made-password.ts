import assert from "node:assert/strict";
import path from "node:path";

import { waitUntil } from "chrome-vault/test/e2e/changing-browser";
import type { ChangingBrowser } from "chrome-vault/test/e2e/changing-browser";
import { askForTheLook } from "chrome-vault/test/e2e/colors-of-a-part";
import { makeAPasswordIn } from "chrome-vault/test/e2e/making-a-password";
import {
  formWith,
  passwordTyped,
  site,
} from "chrome-vault/test/e2e/pages-that-sign-in";
import { signUp } from "chrome-vault/test/e2e/pages-that-sign-up";
import { boxOf } from "chrome-vault/test/e2e/parts-in-a-page";
import {
  changeOf,
  recordTheParts,
} from "chrome-vault/test/e2e/parts-that-come-and-go";
import { untilTheQuestion } from "chrome-vault/test/e2e/question-of-a-login";
import { siteOfTheLogin } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { SitesOfATab } from "chrome-vault/test/e2e/sites-of-a-tab";
import { plain } from "code-checks/values/kind";
import type { Page } from "puppeteer-core";

const folderOfTheScreens = process.env.SHOTS_DIR;
const timeOfTheBox = 4_000;
const timeToMeasure = 100;
const timeOfABusyComputer = 2_000;
const distanceOfTheScroll = 300;

const buttonUnderTheField = formWith(
  '<input id="password" type="password" autocomplete="new-password" style="display:block;width:200px">',
  '<button id="send" style="display:block;width:200px">가입</button>',
);

const longPage =
  `<div style="height:2000px"></div>${signUp}<div style="height:2000px"></div>` as const;

const signUpBesideASignIn =
  `<div id="layer">${signUp}<form><input id="name" type="text"><input id="known" type="password"><button id="enter" type="button" onclick="layer.remove()">로그인</button></form></div>` as const;

async function boxShown(page: Page) {
  const box = await boxOf(page);
  assert.ok(box, "no box");
  return box;
}

export async function isAtTheUpperRight(page: Page) {
  const { x, y, width } = (await boxShown(page)).box;
  const widthOfThePage = await page.evaluate(
    () => document.documentElement.clientWidth,
  );
  assert.deepEqual(
    [plain(y), widthOfThePage - plain(x) - plain(width)],
    [8, 8],
  );
}

export async function stoodForFourSecondsAfterTheFill(
  page: Page,
  password: string,
) {
  const came = await changeOf(page, "vault-inline-box", "came");
  const went = await changeOf(page, "vault-inline-box", "went");
  assert.ok(came.passwords.length > 0);
  for (const value of came.passwords) assert.equal(value, password);
  const time = plain(went.at) - plain(came.at);
  assert.ok(
    time > timeOfTheBox - timeToMeasure &&
      time < timeOfTheBox + timeOfABusyComputer,
    `${time}`,
  );
}

export class BoxOfAMadePassword {
  private readonly chromium: ChangingBrowser;
  private readonly sites: SitesOfATab;

  constructor(chromium: ChangingBrowser, sites: SitesOfATab) {
    this.chromium = chromium;
    this.sites = sites;
  }

  private async pageWith(body: string) {
    await this.chromium.hold([]);
    this.sites.give("/box", body);
    return this.sites.tabAt(`${siteOfTheLogin}/box`);
  }

  async leavesTheButtonUnderTheFieldFree() {
    const page = await this.pageWith(buttonUnderTheField);
    await askForTheLook(page, "light");
    await makeAPasswordIn(page, "#password");
    if (folderOfTheScreens !== undefined)
      await page.screenshot({
        path: path.join(folderOfTheScreens, "button-under-the-field.png"),
      });
    await boxShown(page);
    await page.click("#send");
    await waitUntil(
      "the form is sent",
      () => page.url() === `${siteOfTheLogin}/home`,
    );
    await page.close();
  }

  async staysInItsCornerOfTheWindow() {
    const page = await this.pageWith(longPage);
    await page.$eval("#password", (field) =>
      field.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await makeAPasswordIn(page, "#password");
    await isAtTheUpperRight(page);
    const before = await page.evaluate(() => scrollY);
    assert.ok(before > 0);
    await page.mouse.wheel({ deltaY: distanceOfTheScroll });
    await waitUntil(
      "the page is scrolled",
      async () =>
        (await page.evaluate(() => scrollY)) === before + distanceOfTheScroll,
    );
    await isAtTheUpperRight(page);
    await page.setViewport({ width: 500, height: 400 });
    await isAtTheUpperRight(page);
    await page.close();
  }

  async goesWhenAQuestionComes() {
    const page = await this.pageWith(signUpBesideASignIn);
    await page.type("#user", "kim");
    await page.type("#name", "lee");
    await page.type("#known", passwordTyped);
    await recordTheParts(page);
    await makeAPasswordIn(page, "#password");
    await page.click("#enter");
    const question = await untilTheQuestion(page);
    assert.equal(question?.whose, `lee · ${site}`);
    const boxCame = await changeOf(page, "vault-inline-box", "came");
    const questionCame = await changeOf(page, "vault-login-question", "came");
    assert.deepEqual(boxCame.standing, ["vault-inline-box"]);
    assert.deepEqual(questionCame.standing, ["vault-login-question"]);
    assert.ok(
      plain(questionCame.at) - plain(boxCame.at) < timeOfTheBox - timeToMeasure,
    );
    await page.close();
  }
}
