import type { Entry } from "chrome-vault/src/vault";
import type { ChangingBrowser } from "chrome-vault/test/e2e/changing-browser";
import {
  openTheListIn,
  pressInTheList,
} from "chrome-vault/test/e2e/list-at-a-field";
import {
  formOfALogin,
  typeAndPress,
} from "chrome-vault/test/e2e/pages-that-sign-in";
import {
  signUp,
  signUpThatIsTakenAway,
} from "chrome-vault/test/e2e/pages-that-sign-up";
import { untilTheBoxSays } from "chrome-vault/test/e2e/parts-in-a-page";
import { untilTheQuestion } from "chrome-vault/test/e2e/question-of-a-login";
import { siteOfTheLogin } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { SitesOfATab } from "chrome-vault/test/e2e/sites-of-a-tab";
import { entryOf } from "chrome-vault/test/match-devices";

export type PartOverAPage =
  | "menu"
  | "box"
  | "question-that-keeps"
  | "question-that-changes";

const offer = "새 비밀번호 만들기";
const isMade = "새 비밀번호를 만들어 금고에 저장했어요";
const isNotMade = "비밀번호를 만들지 못했어요. 다시 눌러 주세요";

const loginBefore = {
  ...entryOf("쇼핑몰", "held before"),
  url: siteOfTheLogin,
  username: "kim",
} satisfies Entry;

export class PartsOverAPage {
  private readonly chromium: ChangingBrowser;
  private readonly sites: SitesOfATab;
  private loginsOfTheMenu = new Array<Entry>();

  constructor(chromium: ChangingBrowser, sites: SitesOfATab) {
    this.chromium = chromium;
    this.sites = sites;
  }

  async makeTheLoginsOfTheMenu() {
    await this.chromium.hold([]);
    for (const username of ["kim", "lee"]) {
      const page = await this.pageWith(signUp);
      await page.type("#user", username);
      await openTheListIn(page, "#password");
      await pressInTheList(page, offer);
      await untilTheBoxSays(page, isMade);
      await page.close();
    }
    this.loginsOfTheMenu = await this.chromium.entries();
  }

  private pageWith(body: string) {
    this.sites.give("/parts", body);
    return this.sites.tabAt(`${siteOfTheLogin}/parts`);
  }

  private async withTheMenu(styleOfThePage: string) {
    await this.chromium.hold(this.loginsOfTheMenu);
    const page = await this.pageWith(styleOfThePage + signUp);
    await page.type("#user", "kim");
    await openTheListIn(page, "#again");
    return page;
  }

  private async withTheBox(styleOfThePage: string) {
    await this.chromium.hold([]);
    const page = await this.pageWith(styleOfThePage + signUpThatIsTakenAway);
    await openTheListIn(page, "#password");
    await pressInTheList(page, offer);
    await untilTheBoxSays(page, isNotMade);
    return page;
  }

  private async withTheQuestion(styleOfThePage: string, held: Entry[]) {
    await this.chromium.hold(held);
    this.sites.give("/signed-in", `${styleOfThePage}<p>주문</p>`);
    const page = await this.pageWith(
      formOfALogin.replace("/home", "/signed-in"),
    );
    await typeAndPress(page);
    await untilTheQuestion(page);
    return page;
  }

  pageWithThe(part: PartOverAPage, styleOfThePage = "") {
    if (part === "menu") return this.withTheMenu(styleOfThePage);
    if (part === "box") return this.withTheBox(styleOfThePage);
    const held = part === "question-that-keeps" ? [] : [loginBefore];
    return this.withTheQuestion(styleOfThePage, held);
  }
}
