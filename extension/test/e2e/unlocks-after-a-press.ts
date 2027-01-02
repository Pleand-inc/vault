import assert from "node:assert/strict";

import { anAccountDoesNotOpen } from "chrome-vault/src/account-words";
import type { HostRequest } from "chrome-vault/src/host";
import { sleep, waitUntil } from "chrome-vault/test/e2e/changing-browser";
import type { ChangingBrowser } from "chrome-vault/test/e2e/changing-browser";
import { idOfTheFocus } from "chrome-vault/test/e2e/events-of-a-page";
import { pressTheIconIn, rowsOn } from "chrome-vault/test/e2e/list-at-a-field";
import { backgrounds } from "chrome-vault/test/e2e/look-of-the-icon";
import { offer } from "chrome-vault/test/e2e/making-a-password";
import { formOfALogin } from "chrome-vault/test/e2e/pages-that-sign-in";
import { signUp } from "chrome-vault/test/e2e/pages-that-sign-up";
import {
  capture,
  loginsOf,
  noFormIsSent,
  passwordOf,
  untilTheFormHolds,
  valuesIn,
} from "chrome-vault/test/e2e/pages-under-the-parts";
import {
  boxOf,
  iconsOf,
  untilTheBoxSays,
  untilTheIconSays,
} from "chrome-vault/test/e2e/parts-in-a-page";
import { rowWithTheFocus } from "chrome-vault/test/e2e/rows-of-the-menu";
import { siteOfTheLogin } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { SitesOfATab } from "chrome-vault/test/e2e/sites-of-a-tab";
import {
  plainRow,
  rowOfTheTypedName,
  theRowsAre,
} from "chrome-vault/test/e2e/typed-names-at-a-press";
import { milliseconds } from "code-checks/values/time";
import type { Page } from "puppeteer-core";

const aMoment = milliseconds.of(400);
const fieldOfTheSettings = "#unlock-pw";
const titleThatAsks = "vault: 눌러서 다른 기기의 계정으로 채우기";
const titleThatFills = "vault: 눌러서 채우기";
const titleThatMakes = "vault: 눌러서 새 비밀번호 만들기";
const textBeforeAnEvent = "계정을 가져오고 있어요";

interface EndOfAnAsking {
  error: string;
  message: string;
  furtherVaults: string[];
}

const theServerIsAway = {
  error: "server-not-reached",
  message:
    "승인을 청할 서버에 연결하지 못했어요. 금고를 잠금 해제해 채워 주세요",
  furtherVaults: [],
} satisfies EndOfAnAsking;

const noLoginOnTheDevice = {
  error: "device-cannot-give",
  message: "답한 기기의 금고에 이 사이트의 계정이 없어요",
  furtherVaults: ["AAAAAAAAAAAAAAAAAAAAAA=="],
} satisfies EndOfAnAsking;

interface PageToPress {
  body: string;
  names: string[];
  field: string;
  typed?: Record<string, string>;
}

const signInOf = (...names: string[]) =>
  ({ body: formOfALogin, names, field: "#user" }) satisfies PageToPress;

const signInThatNamesTheSecondOfTwo = {
  ...signInOf("kim", "lee"),
  body: `<p>lee</p>${formOfALogin}` as const,
} satisfies PageToPress;

const signUpWithoutALogin = {
  body: signUp,
  names: [],
  field: "#password",
} satisfies PageToPress;

const untilTheFormHoldsTheLoginOf = (page: Page, name: string) =>
  untilTheFormHolds(page, name, passwordOf(name));

async function bothIconsAreOfAnOpenVault(page: Page, title = titleThatFills) {
  await sleep(aMoment);
  const icon = { title, background: backgrounds.fills };
  const shown = (await iconsOf(page)).map(({ title: said, colors }) => ({
    title: said,
    background: colors.box,
  }));
  assert.deepEqual(shown, [icon, icon]);
}

async function isLeftAsItWas(page: Page) {
  await sleep(aMoment);
  assert.equal(await rowsOn(page), null);
  assert.deepEqual(
    (await valuesIn(page)).filter((value) => value !== ""),
    [],
  );
}

async function theHeldReturnKeyOfThePopupRepeats(page: Page) {
  const session = await page.createCDPSession();
  const returnKey = {
    key: "Enter",
    code: "Enter",
    text: "\r",
    windowsVirtualKeyCode: 13,
  };
  for (let repeats = 0; repeats < 3; repeats += 1)
    await session.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      autoRepeat: true,
      ...returnKey,
    });
  await session.send("Input.dispatchKeyEvent", { type: "keyUp", ...returnKey });
  await session.detach();
}

export class UnlocksAfterAPress {
  private readonly chromium: ChangingBrowser;
  private readonly sites: SitesOfATab;

  constructor(chromium: ChangingBrowser, sites: SitesOfATab) {
    this.chromium = chromium;
    this.sites = sites;
  }

  private async pageOf({ body, names, typed = {} }: PageToPress) {
    await this.chromium.hold(loginsOf(names));
    this.sites.give("/unlock", body);
    const page = await this.sites.tabAt(`${siteOfTheLogin}/unlock`);
    for (const [field, text] of Object.entries(typed))
      await page.type(field, text);
    return page;
  }

  private async pressedWhileLocked(pressed: PageToPress) {
    await this.chromium.lock();
    const page = await this.pageOf(pressed);
    const popup = await this.chromium.popupAfter(() =>
      pressTheIconIn(page, pressed.field),
    );
    return { page, popup };
  }

  private async pressedWhileOpen(pressed: PageToPress) {
    await this.chromium.unlockWithoutAPage();
    const page = await this.pageOf(pressed);
    await pressTheIconIn(page, pressed.field);
    return page;
  }

  private untilThePopupIsClosed() {
    return waitUntil("the popup is closed", () => !this.chromium.popupIsOpen());
  }

  private async showsItsListIn(popup: Page) {
    await popup.waitForSelector("#screen-list:not([hidden])");
    await sleep(aMoment);
    assert.equal(this.chromium.popupIsOpen(), true);
  }

  private async placeOfTheFocusAfterAFill() {
    const page = await this.pressedWhileOpen(signInOf("kim"));
    await untilTheFormHoldsTheLoginOf(page, "kim");
    const place = await idOfTheFocus(page);
    await page.close();
    return place;
  }

  async fillTheOneLoginOfASite() {
    const placeOfTheFocus = await this.placeOfTheFocusAfterAFill();
    for (const isTypedWrongFirst of [false, true]) {
      const { page, popup } = await this.pressedWhileLocked(signInOf("kim"));
      if (isTypedWrongFirst) {
        await popup.type("#unlock-password", "not the master password");
        await popup.keyboard.press("Enter");
        await popup.waitForSelector("#unlock-msg:not(:empty)");
        await isLeftAsItWas(page);
      }
      await this.chromium.typeTheMasterPasswordIn(popup);
      await this.untilThePopupIsClosed();
      await untilTheFormHoldsTheLoginOf(page, "kim");
      assert.equal(await idOfTheFocus(page), placeOfTheFocus);
      await bothIconsAreOfAnOpenVault(page);
      await theHeldReturnKeyOfThePopupRepeats(page);
      await noFormIsSent(page);
      await capture(page, "after-the-master-password-with-one-login");
      await page.close();
    }
  }

  private async unlockedForAPressIn(pressed: PageToPress) {
    const { page, popup } = await this.pressedWhileLocked(pressed);
    await this.chromium.typeTheMasterPasswordIn(popup);
    await this.untilThePopupIsClosed();
    return page;
  }

  async fillTheLoginThatThePageNames() {
    const page = await this.unlockedForAPressIn(signInThatNamesTheSecondOfTwo);
    await untilTheFormHoldsTheLoginOf(page, "lee");
    assert.equal(await rowsOn(page), null);
    await bothIconsAreOfAnOpenVault(page);
    await page.close();
  }

  async followTheTypedName() {
    const filled = await this.unlockedForAPressIn({
      ...signInOf("kim", "lee"),
      typed: { "#user": "lee" },
    });
    await untilTheFormHoldsTheLoginOf(filled, "lee");
    await noFormIsSent(filled);
    assert.equal(await rowsOn(filled), null);
    await filled.close();

    const withAPassword = await this.unlockedForAPressIn({
      ...signInOf("kim", "lee"),
      typed: { "#user": "lee", "#password": "x" },
    });
    await theRowsAre(withAPassword, plainRow("kim"), rowOfTheTypedName("lee"));
    assert.deepEqual(await valuesIn(withAPassword), ["lee", "x"]);
    await withAPassword.close();
  }

  async pressTheFirstRowWithAKeyLetGoBefore() {
    const page = await this.unlockedForAPressIn(signInOf("kim", "lee"));
    await page.keyboard.press("Enter");
    await untilTheFormHoldsTheLoginOf(page, "kim");
    await page.close();
  }

  async openTheMenuOfSeveralLogins() {
    const page = await this.unlockedForAPressIn(signInOf("kim", "lee"));
    assert.deepEqual(await rowsOn(page), ["kim", "lee"]);
    await bothIconsAreOfAnOpenVault(page);
    await theHeldReturnKeyOfThePopupRepeats(page);
    await sleep(aMoment);
    assert.deepEqual(await rowsOn(page), ["kim", "lee"]);
    assert.deepEqual(await valuesIn(page), ["", ""]);
    await capture(page, "after-the-master-password-with-two-logins");
    await page.keyboard.press("Enter");
    await untilTheFormHoldsTheLoginOf(page, "kim");
    await page.close();
  }

  async openTheMenuThatOffersANewPassword() {
    const open = await this.pressedWhileOpen(signUpWithoutALogin);
    await waitUntil("the menu", async () => (await rowsOn(open)) !== null);
    const rowOfTheFocus = await rowWithTheFocus(open);
    await open.close();

    const page = await this.unlockedForAPressIn(signUpWithoutALogin);
    await bothIconsAreOfAnOpenVault(page, titleThatMakes);
    await theHeldReturnKeyOfThePopupRepeats(page);
    await sleep(aMoment);
    assert.deepEqual(await rowsOn(page), [offer]);
    assert.equal(rowOfTheFocus, offer);
    assert.equal(await rowWithTheFocus(page), rowOfTheFocus);
    assert.deepEqual(await valuesIn(page), ["", "", ""]);
    assert.deepEqual(await this.chromium.entries(), []);
    await page.close();
  }

  async leaveAPopupWithAMessageOpen() {
    await this.chromium.whileAFurtherAccountDoesNotOpen(async () => {
      const { page, popup } = await this.pressedWhileLocked(signInOf("kim"));
      await this.chromium.typeTheMasterPasswordIn(popup);
      await untilTheFormHoldsTheLoginOf(page, "kim");
      await this.showsItsListIn(popup);
      await bothIconsAreOfAnOpenVault(page);
      assert.equal(
        await popup.$eval(
          "#account-that-does-not-open",
          ({ textContent }) => textContent,
        ),
        anAccountDoesNotOpen,
      );
      await popup.close();
      await page.close();
    });
  }

  async showTheListWhereThePageHasNothingToGoOnTo() {
    const pages = [
      { names: [], changes: async () => undefined },
      { names: ["kim"], changes: (page: Page) => page.reload() },
      {
        names: ["kim"],
        changes: (page: Page) => page.$eval("form", (form) => form.remove()),
      },
    ];
    for (const { names, changes } of pages) {
      const { page, popup } = await this.pressedWhileLocked(signInOf(...names));
      await changes(page);
      await this.chromium.typeTheMasterPasswordIn(popup);
      await this.showsItsListIn(popup);
      await isLeftAsItWas(page);
      await popup.close();
      await page.close();
    }
  }

  private async pressedAndClosed() {
    const { page, popup } = await this.pressedWhileLocked(signInOf("kim"));
    await popup.close();
    await this.untilThePopupIsClosed();
    return page;
  }

  private async fillsAtAPressOnceThePersonIsBackIn(page: Page) {
    const anotherTab = await this.chromium.pageAt("about:blank");
    await page.bringToFront();
    await anotherTab.close();
    await untilTheIconSays(page, titleThatFills);
    await isLeftAsItWas(page);
    await pressTheIconIn(page, "#user");
    await untilTheFormHoldsTheLoginOf(page, "kim");
    await page.close();
  }

  async leaveThePageAfterAnUnlockElsewhere() {
    const beside = await this.pressedAndClosed();
    const popup = await this.chromium.popupOver(beside);
    await this.chromium.typeTheMasterPasswordIn(popup);
    await this.showsItsListIn(popup);
    await isLeftAsItWas(beside);
    await popup.close();
    await this.fillsAtAPressOnceThePersonIsBackIn(beside);

    const page = await this.pressedAndClosed();
    const settings = await this.chromium.pageAt(
      this.chromium.address("options/options.html"),
    );
    await settings.waitForSelector(fieldOfTheSettings, { visible: true });
    await this.chromium.typeTheMasterPasswordIn(settings, fieldOfTheSettings);
    await settings.waitForSelector("#btn-lock-now", { visible: true });
    await this.fillsAtAPressOnceThePersonIsBackIn(page);
    await settings.close();
  }

  private async connectCommandsWhoseAskingEndsWith(end: EndOfAnAsking) {
    const script = await this.chromium.script();
    await script.evaluate(({ error, message, furtherVaults }) => {
      const { sendNativeMessage } = chrome.runtime;
      const [connectedVault] = furtherVaults;
      Object.assign(chrome.runtime, {
        sendNativeMessage: async (host: string, sent: HostRequest) => {
          if (sent.type === "further-list") return { ok: true, furtherVaults };
          if (sent.type !== "asking-device-status")
            return Promise.resolve<unknown>(sendNativeMessage(host, sent));
          const device =
            sent.furtherVault === connectedVault ? "the asking device" : null;
          return { ok: true, installed: true, device };
        },
        connectNative: () => {
          const listeners = new Array<(said: unknown) => void>();
          return {
            onMessage: { addListener: listeners.push.bind(listeners) },
            onDisconnect: { addListener: () => undefined },
            disconnect: () => undefined,
            postMessage: ({ type }: HostRequest) => {
              if (type !== "login-ask") return;
              const refusal = { ok: false, error, message };
              addEventListener(
                "end-of-the-asking",
                () => {
                  for (const listen of listeners) listen(refusal);
                },
                { once: true },
              );
            },
          };
        },
      });
    }, end);
  }

  private async pageThatAsksADevice(...names: string[]) {
    await this.chromium.lock();
    const pressed = signInOf(...names);
    const page = await this.pageOf(pressed);
    await untilTheIconSays(page, titleThatAsks);
    await pressTheIconIn(page, pressed.field);
    await untilTheBoxSays(page, textBeforeAnEvent);
    return page;
  }

  private async unlockedAfterTheAskingOf(
    page: Page,
    { message }: EndOfAnAsking = theServerIsAway,
  ) {
    const script = await this.chromium.script();
    const popup = await this.chromium.popupAfter(() =>
      script.evaluate(() => dispatchEvent(new Event("end-of-the-asking"))),
    );
    await untilTheBoxSays(page, message);
    await this.chromium.typeTheMasterPasswordIn(popup);
    return popup;
  }

  private async fillTheOneLoginAfterAnAskingThatEndedWith(end: EndOfAnAsking) {
    await this.connectCommandsWhoseAskingEndsWith(end);
    const page = await this.pageThatAsksADevice("kim");
    await this.unlockedAfterTheAskingOf(page, end);
    await this.untilThePopupIsClosed();
    await untilTheFormHoldsTheLoginOf(page, "kim");
    assert.equal(await boxOf(page), null);
    await bothIconsAreOfAnOpenVault(page);
    await page.close();
  }

  async goOnAfterAnAskingThatEnded() {
    await this.fillTheOneLoginAfterAnAskingThatEndedWith(noLoginOnTheDevice);
    await this.fillTheOneLoginAfterAnAskingThatEndedWith(theServerIsAway);

    const withTwoLogins = await this.pageThatAsksADevice("kim", "lee");
    await this.unlockedAfterTheAskingOf(withTwoLogins);
    await this.untilThePopupIsClosed();
    assert.deepEqual(await rowsOn(withTwoLogins), ["kim", "lee"]);
    assert.equal(await boxOf(withTwoLogins), null);
    await bothIconsAreOfAnOpenVault(withTwoLogins);
    await withTwoLogins.close();

    const behind = await this.pageThatAsksADevice("kim");
    const inFront = await this.chromium.pageAt("about:blank");
    const popup = await this.unlockedAfterTheAskingOf(behind);
    await this.showsItsListIn(popup);
    await isLeftAsItWas(behind);
    await popup.close();
    await inFront.close();
    await behind.close();
  }

  async keepTheBoxOfAnAskingWithNothingToGoOnTo() {
    const page = await this.pageThatAsksADevice();
    const popup = await this.unlockedAfterTheAskingOf(page);
    await this.showsItsListIn(popup);
    await isLeftAsItWas(page);
    assert.equal((await boxOf(page))?.text, theServerIsAway.message);
    await popup.close();
    await page.close();
  }
}
