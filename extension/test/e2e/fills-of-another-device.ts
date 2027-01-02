import assert from "node:assert/strict";

import type { LoginOfAnotherDevice } from "chrome-vault/src/asking-of-a-login";
import {
  connectCommandsWhoseAskingEndsWith,
  endTheAskingIn,
  textBeforeAnEvent,
  titleThatAsks,
} from "chrome-vault/test/e2e/asking-that-ends";
import type { ChangingBrowser } from "chrome-vault/test/e2e/changing-browser";
import { pressTheIconIn } from "chrome-vault/test/e2e/list-at-a-field";
import {
  signUp,
  signUpAboveASignIn,
  signUpBesideAFieldForTheUserName,
} from "chrome-vault/test/e2e/pages-that-sign-up";
import {
  untilTheFormHolds,
  valuesIn,
} from "chrome-vault/test/e2e/pages-under-the-parts";
import { twoSignIns } from "chrome-vault/test/e2e/pages-with-several-forms";
import {
  boxOf,
  untilTheBoxIsGone,
  untilTheBoxSays,
  untilTheIconSays,
} from "chrome-vault/test/e2e/parts-in-a-page";
import { siteOfTheLogin } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { SitesOfATab } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { Page } from "puppeteer-core";

const nothingToFill =
  "이 페이지에 채울 입력창이 없어요. 로그인 화면에서 다시 눌러 주세요";

const given = {
  ok: true,
  username: "kim",
  password: "password of another device",
} satisfies LoginOfAnotherDevice;

interface PageThatAsks {
  body: string;
  field: string;
  before?: (page: Page) => Promise<unknown>;
}

const drawTheSecondFormAgain = (page: Page) =>
  page.$$eval("form", ([, second]) =>
    second?.replaceWith(second.cloneNode(true)),
  );

const pagesThatTakeNone = [
  { body: signUp, field: "#password" },
  { body: signUpAboveASignIn, field: "#password" },
  { body: signUpBesideAFieldForTheUserName, field: "#first-user" },
] satisfies PageThatAsks[];

const inTheFirst = [given.username, given.password, "", ""];
const inTheSecond = ["", "", given.username, given.password];

export class FillsOfAnotherDevice {
  private readonly chromium: ChangingBrowser;
  private readonly sites: SitesOfATab;

  constructor(chromium: ChangingBrowser, sites: SitesOfATab) {
    this.chromium = chromium;
    this.sites = sites;
  }

  private connectTheCommands() {
    return connectCommandsWhoseAskingEndsWith(
      { said: given, furtherVaults: [] },
      this.chromium,
    );
  }

  private async pageThatGotTheLogin({ body, field, before }: PageThatAsks) {
    await this.chromium.lock();
    await this.chromium.hold([]);
    this.sites.give("/asks", body);
    const page = await this.sites.tabAt(`${siteOfTheLogin}/asks`);
    await untilTheIconSays(page, titleThatAsks);
    await pressTheIconIn(page, field);
    await untilTheBoxSays(page, textBeforeAnEvent);
    await before?.(page);
    await endTheAskingIn(this.chromium);
    return page;
  }

  async goIntoNoFieldForANewPassword() {
    await this.connectTheCommands();
    for (const asks of pagesThatTakeNone) {
      const page = await this.pageThatGotTheLogin(asks);
      await untilTheBoxSays(page, nothingToFill);
      assert.equal((await boxOf(page))?.button, "닫기");
      assert.deepEqual(
        (await valuesIn(page)).filter((value) => value !== ""),
        [],
      );
      await page.close();
    }

    const page = await this.pageThatGotTheLogin({
      body: signUpAboveASignIn,
      field: "#second-password",
    });
    await untilTheFormHolds(page, "", "", "", given.username, given.password);
    await untilTheBoxIsGone(page);
    await page.close();
  }

  async goIntoTheSecondOfTwoForms() {
    await this.connectTheCommands();
    const runs = [
      { before: async () => undefined, holds: inTheSecond },
      { before: drawTheSecondFormAgain, holds: inTheFirst },
      {
        before: async (page: Page) => {
          await drawTheSecondFormAgain(page);
          await page.focus("#second-user");
        },
        holds: inTheSecond,
      },
    ];
    for (const { before, holds } of runs) {
      const page = await this.pageThatGotTheLogin({
        body: twoSignIns,
        field: "#second-password",
        before,
      });
      await untilTheFormHolds(page, ...holds);
      await page.close();
    }
  }
}
