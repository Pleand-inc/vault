import assert from "node:assert/strict";

import type { Entry } from "chrome-vault/src/vault";
import { sleep } from "chrome-vault/test/e2e/changing-browser";
import type { ChangingBrowser } from "chrome-vault/test/e2e/changing-browser";
import {
  namesOfTheIcons,
  openTheListIn,
  pressTheIconIn,
  rowsOn,
} from "chrome-vault/test/e2e/list-at-a-field";
import { loginsMadeFor } from "chrome-vault/test/e2e/making-a-password";
import { site } from "chrome-vault/test/e2e/pages-that-sign-in";
import {
  markedChangeOfAPassword,
  signUp,
  signUpAboveASignIn,
  signUpBesideAFieldForTheUserName,
  signUpWithAPresentPasswordOutOfSight,
  signUpWithoutAForm,
} from "chrome-vault/test/e2e/pages-that-sign-up";
import {
  loginsOf,
  untilTheFormHolds,
} from "chrome-vault/test/e2e/pages-under-the-parts";
import { siteOfTheLogin } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { SitesOfATab } from "chrome-vault/test/e2e/sites-of-a-tab";
import { milliseconds } from "code-checks/values/time";

const aMoment = milliseconds.of(400);
const fieldsWithAnIcon = {
  "a form for a second account": [signUp, []],
  "a form for a second account in no form": [signUpWithoutAForm, []],
  "a form for a second account with a field out of sight": [
    signUpWithAPresentPasswordOutOfSight,
    [],
  ],
  "a field for a user name beside a form for a new account": [
    signUpBesideAFieldForTheUserName,
    [],
  ],
  "a form that signs in beside a form for a new account": [
    signUpAboveASignIn,
    ["second-user", "second-password"],
  ],
  "a form that changes a password": [
    markedChangeOfAPassword,
    ["user", "password"],
  ],
} satisfies Record<string, [body: string, fields: string[]]>;

export class IconsBesideNewPasswords {
  private readonly chromium: ChangingBrowser;
  private readonly sites: SitesOfATab;

  constructor(chromium: ChangingBrowser, sites: SitesOfATab) {
    this.chromium = chromium;
    this.sites = sites;
  }

  private async pageWith(body: string, logins: Entry[]) {
    await this.chromium.hold(logins);
    this.sites.give("/icons", body);
    return this.sites.tabAt(`${siteOfTheLogin}/icons`);
  }

  async standWhereAKeptLoginGoes() {
    for (const [name, [body, fields]] of Object.entries(fieldsWithAnIcon)) {
      const page = await this.pageWith(body, loginsOf(["kim"]));
      assert.deepEqual(Object.keys(await namesOfTheIcons(page)), fields, name);
      await page.close();
    }
  }

  private async signUpWithTheLoginsMadeFor(...names: string[]) {
    const made = await loginsMadeFor(names, this.chromium, this.sites);
    const page = await this.pageWith(signUp, [...made, ...loginsOf(["kept"])]);
    return { page, made };
  }

  async fillTheMadeLoginBesideAKeptOne() {
    for (const field of ["#user", "#password", "#again"]) {
      const { page, made } = await this.signUpWithTheLoginsMadeFor("kim");
      const [login] = made;
      assert.ok(login);
      assert.deepEqual(Object.keys(await namesOfTheIcons(page)), [
        "user",
        "password",
        "again",
      ]);
      await pressTheIconIn(page, field);
      await untilTheFormHolds(page, "kim", login.password, login.password);
      await sleep(aMoment);
      assert.equal(await rowsOn(page), null);
      await page.close();
    }
  }

  async listTheMadeLoginsAlone() {
    const { page } = await this.signUpWithTheLoginsMadeFor("kim", "lee");
    await openTheListIn(page, "#user");
    assert.deepEqual(await rowsOn(page), [site, site]);
    await page.close();
  }
}
