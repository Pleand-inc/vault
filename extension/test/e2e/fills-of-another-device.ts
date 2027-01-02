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
} from "chrome-vault/test/e2e/pages-that-sign-up";
import {
  untilTheFormHolds,
  valuesIn,
} from "chrome-vault/test/e2e/pages-under-the-parts";
import {
  boxOf,
  untilTheBoxIsGone,
  untilTheBoxSays,
  untilTheIconSays,
} from "chrome-vault/test/e2e/parts-in-a-page";
import { siteOfTheLogin } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { SitesOfATab } from "chrome-vault/test/e2e/sites-of-a-tab";

const nothingToFill =
  "이 페이지에 채울 입력창이 없어요. 로그인 화면에서 다시 눌러 주세요";

const given = {
  ok: true,
  username: "kim",
  password: "password of another device",
} satisfies LoginOfAnotherDevice;

export class FillsOfAnotherDevice {
  private readonly chromium: ChangingBrowser;
  private readonly sites: SitesOfATab;

  constructor(chromium: ChangingBrowser, sites: SitesOfATab) {
    this.chromium = chromium;
    this.sites = sites;
  }

  private async pageThatGotTheLogin(body: string) {
    await this.chromium.lock();
    await this.chromium.hold([]);
    this.sites.give("/asks", body);
    const page = await this.sites.tabAt(`${siteOfTheLogin}/asks`);
    await untilTheIconSays(page, titleThatAsks);
    await pressTheIconIn(page, "#password");
    await untilTheBoxSays(page, textBeforeAnEvent);
    await endTheAskingIn(this.chromium);
    return page;
  }

  async goIntoNoFieldForANewPassword() {
    await connectCommandsWhoseAskingEndsWith(
      { said: given, furtherVaults: [] },
      this.chromium,
    );
    const signsUp = await this.pageThatGotTheLogin(signUp);
    await untilTheBoxSays(signsUp, nothingToFill);
    assert.equal((await boxOf(signsUp))?.button, "닫기");
    assert.deepEqual(await valuesIn(signsUp), ["", "", ""]);
    await signsUp.close();

    const page = await this.pageThatGotTheLogin(signUpAboveASignIn);
    await untilTheFormHolds(page, "", "", "", given.username, given.password);
    await untilTheBoxIsGone(page);
    await page.close();
  }
}
