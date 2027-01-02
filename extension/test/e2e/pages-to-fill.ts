import type { Entry } from "chrome-vault/src/vault";
import type { ChangingBrowser } from "chrome-vault/test/e2e/changing-browser";
import { siteOfTheLogin } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { SitesOfATab } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { Page } from "puppeteer-core";

export const buttonThatFills = '.entry.match [data-action="fill"]';

export class PagesToFill {
  readonly chromium: ChangingBrowser;
  readonly sites: SitesOfATab;

  constructor(chromium: ChangingBrowser, sites: SitesOfATab) {
    this.chromium = chromium;
    this.sites = sites;
  }

  pageOf(body: string) {
    this.sites.give("/fills", body);
    return this.sites.tabAt(`${siteOfTheLogin}/fills`);
  }

  async pageWith(body: string, logins: Entry[]) {
    await this.chromium.hold(logins);
    return this.pageOf(body);
  }

  async popupThatCanFill(page: Page) {
    const popup = await this.chromium.popupOver(page);
    await popup.waitForSelector(buttonThatFills);
    return popup;
  }

  async pressTheButtonThatFills(page: Page) {
    const popup = await this.popupThatCanFill(page);
    await popup.click(buttonThatFills);
    return popup;
  }
}
