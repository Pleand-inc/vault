import type { ChangingBrowser } from "chrome-vault/test/e2e/changing-browser";
import {
  openTheListIn,
  pressInTheList,
} from "chrome-vault/test/e2e/list-at-a-field";
import { signUp } from "chrome-vault/test/e2e/pages-that-sign-up";
import { untilTheBoxSays } from "chrome-vault/test/e2e/parts-in-a-page";
import { siteOfTheLogin } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { SitesOfATab } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { Page } from "puppeteer-core";

export const offer = "새 비밀번호 만들기";
export const isMade = "새 비밀번호를 만들어 금고에 저장했어요";
export const isNotMade = "비밀번호를 만들지 못했어요. 다시 눌러 주세요";

export async function makeAPasswordIn(page: Page, field: string) {
  await openTheListIn(page, field);
  await pressInTheList(page, offer);
  await untilTheBoxSays(page, isMade);
}

export async function loginsMadeFor(
  usernames: string[],
  chromium: ChangingBrowser,
  sites: SitesOfATab,
) {
  await chromium.hold([]);
  sites.give("/sign-up", signUp);
  for (const username of usernames) {
    const page = await sites.tabAt(`${siteOfTheLogin}/sign-up`);
    await page.type("#user", username);
    await makeAPasswordIn(page, "#password");
    await page.close();
  }
  return chromium.entries();
}
