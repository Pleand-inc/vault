import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import type { Entry } from "chrome-vault/src/vault";
import { sleep, waitUntil } from "chrome-vault/test/e2e/changing-browser";
import type { ChangingBrowser } from "chrome-vault/test/e2e/changing-browser";
import {
  recordTheEvents,
  valueOf,
} from "chrome-vault/test/e2e/events-of-a-page";
import { openTheListIn } from "chrome-vault/test/e2e/list-at-a-field";
import { formOfALogin } from "chrome-vault/test/e2e/pages-that-sign-in";
import { signUp } from "chrome-vault/test/e2e/pages-that-sign-up";
import { siteOfTheLogin } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { SitesOfATab } from "chrome-vault/test/e2e/sites-of-a-tab";
import { entryOf } from "chrome-vault/test/match-devices";
import { milliseconds } from "code-checks/values/time";
import type { Page } from "puppeteer-core";

const folderOfTheScreens = process.env.SHOTS_DIR;
const longerThanAFormTakesToBeSent = milliseconds.of(400);
const addressUnderTheParts = `${siteOfTheLogin}/under` as const;

const sendsFromEveryPlace =
  "<style>#send{position:fixed;inset:0;width:100%;height:100%}input,a,p{position:relative;z-index:1}</style>";

const wordAndLink = '<p id="word">주문</p><a id="link" href="/home">홈으로</a>';

export const signIn = sendsFromEveryPlace + formOfALogin + wordAndLink;

export const signUpUnderTheParts = sendsFromEveryPlace + signUp;

export const findingUnderTheParts =
  `${sendsFromEveryPlace}<form action="/home"><input id="find" type="search"><button id="send">찾기</button></form>` as const;

const dialogWith = (script: string) =>
  `<div id="dialog" role="dialog">${formOfALogin}</div>${wordAndLink}<script>${script}</script>` as const;

export const dialogThatClosesAtTheEscapeKey = dialogWith(
  'document.addEventListener("keydown", ({ key }) => { if (key === "Escape") dialog.hidden = true; });',
);

export const dialogThatTakesTheFocusBack = dialogWith(
  'document.addEventListener("focusin", ({ target }) => { if (!dialog.contains(target)) user.focus(); });',
);

export const dialogOfTheBrowser =
  `<dialog id="dialog" closedby="closerequest">${formOfALogin}</dialog><script>dialog.show();</script>` as const;

export const makeTheDialogModal = (page: Page) =>
  page.$eval("#dialog", (dialog) => {
    if (!(dialog instanceof HTMLDialogElement)) return;
    dialog.close();
    dialog.showModal();
  });

export const theDialogStands = (page: Page) =>
  page.$eval("#dialog", (dialog) => dialog.getClientRects().length > 0);

export const passwordOf = (name: string) => `password of ${name}` as const;

export const loginsOf = (names: string[]) =>
  names.map(
    (name) =>
      ({
        ...entryOf(name, passwordOf(name)),
        url: siteOfTheLogin,
        username: name,
      }) satisfies Entry,
  );

export const untilTheLoginIsFilled = (page: Page, name: string) =>
  waitUntil(
    `the login of ${name} is filled`,
    async () => (await valueOf(page, "#password")) === passwordOf(name),
  );

export const valuesIn = (page: Page) =>
  page.$$eval("input", (fields) => fields.map(({ value }) => value));

export const untilTheFormHolds = (page: Page, ...values: string[]) =>
  waitUntil(
    `the form holds ${JSON.stringify(values)}`,
    async () => JSON.stringify(await valuesIn(page)) === JSON.stringify(values),
  );

export async function capture(page: Page, name: string) {
  if (folderOfTheScreens === undefined) return;
  await page.screenshot({ path: path.join(folderOfTheScreens, `${name}.png`) });
}

const isSent = (page: Page) => new URL(page.url()).pathname === "/home";

export async function noFormIsSent(page: Page) {
  await sleep(longerThanAFormTakesToBeSent);
  assert.equal(isSent(page), false);
}

export const untilTheFormIsSent = (page: Page) =>
  waitUntil("the form is sent", () => isSent(page));

export class PagesUnderTheParts {
  readonly chromium: ChangingBrowser;
  readonly sites: SitesOfATab;

  constructor(chromium: ChangingBrowser, sites: SitesOfATab) {
    this.chromium = chromium;
    this.sites = sites;
  }

  async pageWith(body: string, logins: Entry[]) {
    await this.chromium.hold(logins);
    this.sites.give("/under", body);
    const page = await this.sites.tabAt(addressUnderTheParts);
    await recordTheEvents(page);
    return page;
  }

  async withTheLoginsOf(names: string[], field: string, body: string = signIn) {
    const page = await this.pageWith(body, loginsOf(names));
    await openTheListIn(page, field);
    return page;
  }

  async withTheOffer() {
    const page = await this.pageWith(signUpUnderTheParts, []);
    await openTheListIn(page, "#password");
    return page;
  }

  async whileTheHostIsAway(act: () => Promise<void>) {
    const { folderOfTheHosts } = this.chromium;
    const away = `${folderOfTheHosts}-away` as const;
    fs.renameSync(folderOfTheHosts, away);
    try {
      await act();
    } finally {
      fs.renameSync(away, folderOfTheHosts);
    }
  }
}
