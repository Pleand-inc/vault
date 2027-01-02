import assert from "node:assert/strict";

import { waitUntil } from "chrome-vault/test/e2e/changing-browser";
import type { ChangingBrowser } from "chrome-vault/test/e2e/changing-browser";
import {
  sentencesSaidIn,
  takesANewPassword,
  untilThePopupSays,
} from "chrome-vault/test/e2e/fills-beside-new-passwords";
import {
  openTheListIn,
  pressInTheList,
  pressTheIconIn,
} from "chrome-vault/test/e2e/list-at-a-field";
import { loginsMadeFor } from "chrome-vault/test/e2e/making-a-password";
import { site } from "chrome-vault/test/e2e/pages-that-sign-in";
import {
  formOfPasswords,
  newPasswordsBesideAFieldForTheUserName,
  signUp,
  signUpAboveASignIn,
  signUpWithAPresentPasswordOutOfSight,
  userNameAlone,
} from "chrome-vault/test/e2e/pages-that-sign-up";
import {
  PagesToFill,
  buttonThatFills,
} from "chrome-vault/test/e2e/pages-to-fill";
import {
  untilTheFormHolds,
  valuesIn,
} from "chrome-vault/test/e2e/pages-under-the-parts";
import {
  bothFormsBelowAPasswordOutOfSight,
  signUpAboveAnother,
  twoSignIns,
  userNameAloneAboveASignIn,
} from "chrome-vault/test/e2e/pages-with-several-forms";
import type { SitesOfATab } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { Page } from "puppeteer-core";

type Press = (page: Page) => Promise<unknown>;

const name = "kim";
const changeOfAPassword = formOfPasswords(["c", "n", "n"]);

const theIconIn = (field: string) => (page: Page) =>
  pressTheIconIn(page, field);

async function theRowOfTheSecondNewPassword(page: Page) {
  await openTheListIn(page, "#again");
  await pressInTheList(page, site);
}

export class FillsOfAMadeLogin {
  private readonly chromium: ChangingBrowser;
  private readonly sites: SitesOfATab;
  private readonly pages: PagesToFill;
  private password = "";

  constructor(chromium: ChangingBrowser, sites: SitesOfATab) {
    this.chromium = chromium;
    this.sites = sites;
    this.pages = new PagesToFill(chromium, sites);
  }

  async prepare() {
    const [made] = await loginsMadeFor([name], this.chromium, this.sites);
    assert.ok(made);
    this.password = made.password;
  }

  private async pressLeaves(body: string, press: Press, values: string[]) {
    const page = await this.pages.pageOf(body);
    await press(page);
    await untilTheFormHolds(page, ...values);
    await page.close();
  }

  private readonly theButton = (page: Page) =>
    this.pages.pressTheButtonThatFills(page);

  async goIntoTheFormOfThePressedField() {
    const { password } = this;
    await this.pressLeaves(signUpAboveASignIn, theIconIn("#second-password"), [
      "",
      "",
      "",
      name,
      password,
    ]);
    for (const press of [theIconIn("#user"), theRowOfTheSecondNewPassword])
      await this.pressLeaves(signUpAboveASignIn, press, [
        name,
        password,
        password,
        "",
        "",
      ]);
  }

  async goIntoTheFormThatSignsInFromThePopup() {
    const filledBelow = ["", "", "", name, this.password];
    await this.pressLeaves(signUpAboveASignIn, this.theButton, filledBelow);
    await this.pressLeaves(
      signUpAboveASignIn,
      async (page) => {
        await page.focus("#user");
        await this.theButton(page);
      },
      filledBelow,
    );
    await this.pressLeaves(bothFormsBelowAPasswordOutOfSight, this.theButton, [
      "",
      ...filledBelow,
    ]);
  }

  async goIntoAFormForANewAccountThatStandsAlone() {
    const { password } = this;
    const pages = [
      { body: signUp, values: [name, password, password] },
      {
        body: signUpWithAPresentPasswordOutOfSight,
        values: [name, "", password, password],
      },
      {
        body: newPasswordsBesideAFieldForTheUserName,
        values: ["", password, password],
      },
      {
        body: signUpAboveAnother,
        values: [name, password, password, "", "", ""],
      },
    ];
    for (const { body, values } of pages) {
      const page = await this.pages.pageOf(body);
      const popup = await this.pages.popupThatCanFill(page);
      const said = await sentencesSaidIn(popup);
      await popup.click(buttonThatFills);
      await untilTheFormHolds(page, ...values);
      await waitUntil(
        "the popup is closed",
        () => !this.chromium.popupIsOpen(),
      );
      assert.equal(said.includes(takesANewPassword), false);
      await page.close();
    }
  }

  async goIntoThePresentPasswordOfAChange() {
    for (const press of [theIconIn("#password-1"), this.theButton])
      await this.pressLeaves(changeOfAPassword, press, [this.password, "", ""]);
  }

  async writeTheUserNameWhereItIsAskedForAlone() {
    for (const press of [theIconIn("#first-user"), this.theButton])
      await this.pressLeaves(userNameAlone, press, [name]);
    for (const body of [
      userNameAloneAboveASignIn,
      newPasswordsBesideAFieldForTheUserName,
    ])
      await this.pressLeaves(body, theIconIn("#first-user"), [name, "", ""]);
  }

  async goIntoTheSecondOfTwoForms() {
    const filledBelow = ["", "", name, this.password];
    await this.pressLeaves(
      twoSignIns,
      theIconIn("#second-password"),
      filledBelow,
    );
    await this.pressLeaves(
      twoSignIns,
      async (page) => {
        await page.focus("#second-user");
        await this.theButton(page);
      },
      filledBelow,
    );
  }

  async leaveAFormForANewAccountOnceTheBrowserWasClosed() {
    const page = await this.pages.pageOf(signUp);
    const popup = await this.theButton(page);
    await untilThePopupSays(popup, takesANewPassword);
    assert.deepEqual(await valuesIn(page), ["", "", ""]);
    await popup.close();
    await page.close();
  }
}
