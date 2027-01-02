import assert from "node:assert/strict";

import type { Entry } from "chrome-vault/src/vault";
import {
  shows,
  sleep,
  waitUntil,
} from "chrome-vault/test/e2e/changing-browser";
import type { ChangingBrowser } from "chrome-vault/test/e2e/changing-browser";
import {
  openTheListIn,
  pressInTheList,
  pressTheIconIn,
} from "chrome-vault/test/e2e/list-at-a-field";
import { makeAPasswordIn } from "chrome-vault/test/e2e/making-a-password";
import {
  formOfALogin,
  formWith,
} from "chrome-vault/test/e2e/pages-that-sign-in";
import {
  formOfPasswords,
  signInBelowAPasswordOutOfSight,
  signUp,
  signUpAboveASignIn,
  signUpThatIsRefused,
} from "chrome-vault/test/e2e/pages-that-sign-up";
import type { MarkInAForm } from "chrome-vault/test/e2e/pages-that-sign-up";
import {
  capture,
  loginsOf,
  passwordOf,
  untilTheFormHolds,
  valuesIn,
} from "chrome-vault/test/e2e/pages-under-the-parts";
import { siteOfTheLogin } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { SitesOfATab } from "chrome-vault/test/e2e/sites-of-a-tab";
import { milliseconds } from "code-checks/values/time";
import type { Page } from "puppeteer-core";

interface FormOfPasswords {
  marks: MarkInAForm[];
  filled: string | null;
}

const aMoment = milliseconds.of(400);
const buttonThatFills = '.entry.match [data-action="fill"]';

export const takesANewPassword =
  "새 비밀번호를 받는 입력란이라 채우지 않았어요. 로그인 화면에서 다시 눌러 주세요";
const hasNoField = "이 페이지에서 아이디와 비밀번호 입력란을 찾지 못했어요";

const formsOfPasswords = [
  { marks: ["-"], filled: "password-1" },
  { marks: ["c"], filled: "password-1" },
  { marks: ["c", "n", "n"], filled: "password-1" },
  { marks: ["-", "-", "-"], filled: "password-1" },
  { marks: ["n", "c"], filled: "password-2" },
  { marks: ["-", "c"], filled: "password-2" },
  { marks: ["-", "-", "-", "-"], filled: "password-1" },
  { marks: ["n"], filled: null },
  { marks: ["n", "n"], filled: null },
  { marks: ["-", "-"], filled: null },
] satisfies FormOfPasswords[];

export const untilThePopupSays = (popup: Page, sentence: string) =>
  shows(
    popup,
    (said) => document.querySelector(".toast.show")?.textContent === said,
    sentence,
  );

const timeThatASentenceStandsIn = (popup: Page, sentence: string) =>
  popup.evaluateHandle((said) => {
    const gone = new Promise<DOMHighResTimeStamp>((resolve) => {
      let since: DOMHighResTimeStamp | undefined;
      new MutationObserver(() => {
        const shown = document.querySelector(".toast.show");
        if (shown?.textContent === said) since ??= performance.now();
        else if (since !== undefined) resolve(performance.now() - since);
      }).observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
      });
    });
    return { gone };
  }, sentence);

export async function showsWhyLongEnoughToBeRead(
  popup: Page,
  act: () => Promise<unknown>,
) {
  const time = await timeThatASentenceStandsIn(popup, takesANewPassword);
  await act();
  await untilThePopupSays(popup, takesANewPassword);
  const stood = await time.evaluate(({ gone }) => gone);
  assert.ok(stood > 4000, `gone after ${stood} ms`);
  assert.ok(stood < 7000, `gone after ${stood} ms`);
}

async function sentencesSaidIn(popup: Page) {
  const said = new Array<string>();
  popup.on("console", (message) => said.push(message.text()));
  await popup.evaluate(() => {
    new MutationObserver(() => {
      const shown = document.querySelector(".toast.show");
      if (shown !== null) console.info(shown.textContent);
    }).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
    });
  });
  return said;
}

export class FillsBesideNewPasswords {
  private readonly chromium: ChangingBrowser;
  private readonly sites: SitesOfATab;

  constructor(chromium: ChangingBrowser, sites: SitesOfATab) {
    this.chromium = chromium;
    this.sites = sites;
  }

  private async pageWith(body: string, logins: Entry[]) {
    await this.chromium.hold(logins);
    this.sites.give("/fills", body);
    return this.sites.tabAt(`${siteOfTheLogin}/fills`);
  }

  private async popupThatCanFill(page: Page) {
    const popup = await this.chromium.popupOver(page);
    await popup.waitForSelector(buttonThatFills);
    return popup;
  }

  private async pressTheButtonThatFills(page: Page) {
    const popup = await this.popupThatCanFill(page);
    await popup.click(buttonThatFills);
    return popup;
  }

  private async saysWhyItLeftTheForm(page: Page, popup: Page) {
    const before = await valuesIn(page);
    await untilThePopupSays(popup, takesANewPassword);
    assert.equal(this.chromium.popupIsOpen(), true);
    assert.deepEqual(await valuesIn(page), before);
    await popup.close();
  }

  async goIntoAFieldForThePresentPasswordAlone() {
    for (const { marks, filled } of formsOfPasswords) {
      const page = await this.pageWith(
        formOfPasswords(marks),
        loginsOf(["kim"]),
      );
      const popup = await this.pressTheButtonThatFills(page);
      if (filled === null) await this.saysWhyItLeftTheForm(page, popup);
      await untilTheFormHolds(
        page,
        ...marks.map((_, at) =>
          filled === `password-${at + 1}` ? passwordOf("kim") : "",
        ),
      );
      await page.close();
    }
  }

  async leaveAFormForASecondAccount() {
    const page = await this.pageWith(signUp, loginsOf(["kim"]));
    await page.type("#user", "lee");
    const popup = await this.pressTheButtonThatFills(page);
    await untilThePopupSays(popup, takesANewPassword);
    await capture(popup, "popup-after-a-fill-at-a-form-for-a-second-account");
    await popup.close();
    assert.deepEqual(await valuesIn(page), ["lee", "", ""]);
    await capture(page, "form-for-a-second-account");
    await page.close();
  }

  async sayWhyLongEnoughToBeRead() {
    const page = await this.pageWith(signUp, loginsOf(["kim"]));
    const popup = await this.popupThatCanFill(page);
    await showsWhyLongEnoughToBeRead(popup, () => popup.click(buttonThatFills));
    await popup.close();
    await page.close();
  }

  async sayNothingOfANewPasswordAfterAFill() {
    const page = await this.pageWith(formOfALogin, loginsOf(["kim"]));
    const popup = await this.popupThatCanFill(page);
    const said = await sentencesSaidIn(popup);
    await popup.click(buttonThatFills);
    await untilTheFormHolds(page, "kim", passwordOf("kim"));
    await waitUntil("the popup is closed", () => !this.chromium.popupIsOpen());
    assert.equal(said.includes(takesANewPassword), false);
    await page.close();
  }

  async reachTheFormThatSignsIn() {
    const ways = {
      "the popup": (page: Page) => this.pressTheButtonThatFills(page),
      "the icon": (page: Page) => pressTheIconIn(page, "#second-password"),
    };
    for (const press of Object.values(ways)) {
      const page = await this.pageWith(signUpAboveASignIn, loginsOf(["kim"]));
      await press(page);
      await untilTheFormHolds(page, "", "", "", "kim", passwordOf("kim"));
      await page.close();
    }

    const page = await this.pageWith(
      signUpAboveASignIn,
      loginsOf(["kim", "lee"]),
    );
    await openTheListIn(page, "#second-password");
    await pressInTheList(page, "lee");
    await untilTheFormHolds(page, "", "", "", "lee", passwordOf("lee"));
    await page.close();
  }

  async followTheNameTypedInTheFormThatSignsIn() {
    const page = await this.pageWith(
      signUpAboveASignIn,
      loginsOf(["kim", "lee"]),
    );
    await page.type("#password", "typed by hand");
    await page.type("#second-user", "lee");
    await pressTheIconIn(page, "#second-user");
    await untilTheFormHolds(
      page,
      "",
      "typed by hand",
      "",
      "lee",
      passwordOf("lee"),
    );
    await page.close();
  }

  async passAFieldThatIsOutOfSight() {
    const page = await this.pageWith(
      signInBelowAPasswordOutOfSight,
      loginsOf(["kim"]),
    );
    await this.pressTheButtonThatFills(page);
    await untilTheFormHolds(page, "", "kim", passwordOf("kim"));
    await page.close();
  }

  async writeTheUserNameWhereNoPasswordIsAskedFor() {
    const page = await this.pageWith(
      formWith('<input id="user" type="text" autocomplete="username">'),
      loginsOf(["kim"]),
    );
    await this.pressTheButtonThatFills(page);
    await untilTheFormHolds(page, "kim");
    await page.close();
  }

  async sayThatAPageHasNoField() {
    const page = await this.pageWith("<p>주문</p>", loginsOf(["kim"]));
    const popup = await this.popupThatCanFill(page);
    const time = await timeThatASentenceStandsIn(popup, hasNoField);
    await popup.click(buttonThatFills);
    await untilThePopupSays(popup, hasNoField);
    const stood = await time.evaluate(({ gone }) => gone);
    assert.ok(stood < 3000, `gone after ${stood} ms`);
    assert.equal(this.chromium.popupIsOpen(), true);
    await popup.close();
    await page.close();
  }

  private async pageThatRefusedASignUp() {
    const page = await this.pageWith(signUpThatIsRefused, []);
    this.sites.give("/refused", signUp);
    await page.type("#user", "kim");
    await makeAPasswordIn(page, "#password");
    await page.click("#send");
    await waitUntil("the refusal", () => page.url().endsWith("/refused"));
    await sleep(aMoment);
    assert.deepEqual(await valuesIn(page), ["", "", ""]);
    const [made, ...more] = await this.chromium.entries();
    assert.ok(made);
    assert.deepEqual(more, []);
    return { page, made };
  }

  async writeAMadeLoginIntoTheFirstField() {
    const ways = {
      "the icon": (page: Page) => pressTheIconIn(page, "#user"),
      "the popup": (page: Page) => this.pressTheButtonThatFills(page),
    };
    for (const press of Object.values(ways)) {
      const { page, made } = await this.pageThatRefusedASignUp();
      await press(page);
      await untilTheFormHolds(page, "kim", made.password, "");
      await page.close();
    }
  }
}
