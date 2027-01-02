import type { ChangingBrowser } from "chrome-vault/test/e2e/changing-browser";
import {
  openTheListIn,
  pressInTheList,
  pressTheIconIn,
} from "chrome-vault/test/e2e/list-at-a-field";
import { PagesToFill } from "chrome-vault/test/e2e/pages-to-fill";
import {
  loginsOf,
  passwordOf,
  untilTheFormHolds,
} from "chrome-vault/test/e2e/pages-under-the-parts";
import {
  signInWithATextFieldAtItsEnd,
  fieldsInNoFormAboveASignIn,
  oneFormWithTwoUserNames,
  twoFormsForTheUserNameAlone,
  twoMarkedPairsInNoForm,
  twoPairsInNoForm,
  twoSignIns,
  twoSignInsBesideATextField,
  userNameAloneAboveAPasswordAlone,
  userNameAloneAboveASignIn,
  userNameAloneBesideAPasswordOutOfSight,
} from "chrome-vault/test/e2e/pages-with-several-forms";
import type { SitesOfATab } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { Page } from "puppeteer-core";

interface RunOfAFill {
  press?: string;
  focus?: string;
  holds: string[];
}

interface PageToFill {
  bodies: string[];
  runs: RunOfAFill[];
}

const name = "kim";
const password = passwordOf(name);

const pagesToFill = {
  "two forms that sign in": {
    bodies: [twoSignIns],
    runs: [
      { press: "#second-password", holds: ["", "", name, password] },
      { press: "#second-user", holds: ["", "", name, password] },
      { holds: [name, password, "", ""] },
    ],
  },
  "a form that asks for the user name alone beside a form that signs in": {
    bodies: [userNameAloneAboveASignIn],
    runs: [
      { press: "#first-user", holds: [name, "", ""] },
      { press: "#password", holds: ["", name, password] },
    ],
  },
  "fields in no form beside a form": {
    bodies: [fieldsInNoFormAboveASignIn],
    runs: [
      { press: "#password", holds: [name, password, "", ""] },
      { press: "#second-password", holds: ["", "", name, password] },
    ],
  },
  "two pairs of fields in no form": {
    bodies: [twoPairsInNoForm, twoMarkedPairsInNoForm],
    runs: [
      { press: "#second-password", holds: ["", "", name, password] },
      { press: "#second-user", holds: ["", "", name, password] },
      { press: "#user", holds: [name, password, "", ""] },
    ],
  },
  "the field of the focus": {
    bodies: [twoSignInsBesideATextField],
    runs: [
      { focus: "#second-user", holds: ["", "", name, password, ""] },
      { focus: "#second-password", holds: ["", "", name, password, ""] },
      { focus: "#after", holds: [name, password, "", "", ""] },
      { focus: "#between", holds: [name, password, "", "", ""] },
    ],
  },
  "the user name and the password in two forms": {
    bodies: [userNameAloneAboveAPasswordAlone],
    runs: [
      { press: "#password", holds: ["", password] },
      { press: "#first-user", holds: [name, ""] },
      { holds: ["", password] },
    ],
  },
  "two forms that ask for the user name alone": {
    bodies: [twoFormsForTheUserNameAlone],
    runs: [
      { press: "#second-user", holds: ["", name] },
      { focus: "#second-user", holds: ["", name] },
      { holds: [name, ""] },
    ],
  },
  "one form with two fields for the user name alone": {
    bodies: [oneFormWithTwoUserNames],
    runs: [{ press: "#second-user", holds: ["", name] }],
  },
  "a text field after the field for the password": {
    bodies: [signInWithATextFieldAtItsEnd],
    runs: [{ holds: [name, password, ""] }],
  },
  "a password field out of sight beside the user name": {
    bodies: [userNameAloneBesideAPasswordOutOfSight],
    runs: [{ holds: [name, ""] }],
  },
} satisfies Record<string, PageToFill>;

export class FillsAtAField {
  private readonly pages: PagesToFill;

  constructor(chromium: ChangingBrowser, sites: SitesOfATab) {
    this.pages = new PagesToFill(chromium, sites);
  }

  private async fill(page: Page, { press, focus }: RunOfAFill) {
    if (press !== undefined) {
      await pressTheIconIn(page, press);
      return;
    }
    if (focus !== undefined) await page.focus(focus);
    await this.pages.pressTheButtonThatFills(page);
  }

  private async fillsAsTheRunSays(body: string, run: RunOfAFill) {
    const page = await this.pages.pageWith(body, loginsOf([name]));
    await this.fill(page, run);
    await untilTheFormHolds(page, ...run.holds);
    await page.close();
  }

  async writeIntoThePlaceWhereTheyStart() {
    for (const [place, { bodies, runs }] of Object.entries(pagesToFill))
      for (const body of bodies)
        for (const run of runs)
          await this.fillsAsTheRunSays(body, run).catch((error: unknown) => {
            throw new Error(`${place}: ${JSON.stringify(run)}`, {
              cause: error,
            });
          });
  }

  async followARowOfTheMenuOfTheSecondForm() {
    const page = await this.pages.pageWith(twoSignIns, loginsOf([name, "lee"]));
    await openTheListIn(page, "#second-password");
    await pressInTheList(page, "lee");
    await untilTheFormHolds(page, "", "", "lee", passwordOf("lee"));
    await page.close();
  }
}
