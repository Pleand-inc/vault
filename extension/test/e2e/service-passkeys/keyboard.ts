import assert from "node:assert/strict";

import { entryWith, passkeyOf } from "chrome-vault/test/asks-of-a-service";
import { sleep } from "chrome-vault/test/e2e/changing-browser";
import type { KindOfACall } from "chrome-vault/test/e2e/service-page";
import {
  nameOfTheElement,
  pressTheKey,
} from "chrome-vault/test/e2e/signing-browser";
import type {
  ShownQuestion,
  SigningBrowser,
} from "chrome-vault/test/e2e/signing-browser";
import {
  holdAPasskey,
  registeredWith,
  visitTo,
} from "chrome-vault/test/e2e/visit";
import type { Scenario, Visit } from "chrome-vault/test/e2e/visit";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";
import type { SerializedAXNode } from "puppeteer-core";

const handleOfBob = Buffer.from("bob of the service");

const focusedIn = (question: ShownQuestion) =>
  question.frame.evaluate(() => {
    const focused = document.activeElement;
    return focused instanceof HTMLSelectElement
      ? "choice"
      : (focused?.textContent ?? "");
  });

function partsBelow(whole: SerializedAXNode | null) {
  const parts = whole ? [whole] : [];
  for (const part of parts) parts.push(...(part.children ?? []));
  return parts;
}

const nameOfTheFocusOf = (page: Visit["page"]) =>
  page.evaluate(() => document.activeElement?.localName);

const notSeen = "질문이 다 보일 때만 누를 수 있어요";

async function fitsTheWindow(visit: Visit, question: ShownQuestion) {
  const box = await visit.page.evaluate((name: string) => {
    const { x, y, width, height } =
      document.querySelector(name)?.getBoundingClientRect() ?? new DOMRect();
    return { x, y, width, height, innerWidth, innerHeight };
  }, nameOfTheElement);
  assert.ok(box.x >= 0 && box.x + box.width <= box.innerWidth);
  assert.ok(box.y >= 0 && box.y + box.height <= box.innerHeight);
  const inside = await question.frame.evaluate(() => ({
    isWide: [
      document.documentElement,
      ...document.querySelectorAll("main"),
    ].some((part) => part.scrollWidth > part.clientWidth),
    lowest: Math.min(
      ...[...document.querySelectorAll("button")].map(
        (button) => button.getBoundingClientRect().height,
      ),
    ),
  }));
  assert.equal(inside.isWide, false);
  assert.ok(inside.lowest >= 24);
  for (const name of await question.buttons()) {
    const point = await question.pointOf(name.split("\n").at(0) ?? name);
    const x = plain(point.x);
    const y = plain(point.y);
    assert.ok(x > box.x && x < box.x + box.width, name);
    assert.ok(y > box.y && y < box.y + box.height, name);
  }
}

async function narrowVisit(browser: SigningBrowser) {
  const visit = await visitTo(browser);
  await visit.page.setViewport({ width: 320, height: 400 });
  return visit;
}

export const scenariosOfTheKeyboard = {
  "A sign-in without a pointer": async (browser) => {
    const second = await passkeyOf();
    await browser.hold([
      entryWith(await passkeyOf(), { title: "가" }),
      entryWith(second, { title: "나" }),
    ]);
    const visit = await visitTo(browser);
    await visit.page.focus("#field");
    const call = await visit.get();
    await visit.question();
    await sleep(milliseconds.of(1000));
    await visit.page.keyboard.press("Tab");
    await pressTheKey(visit.page, "Enter");

    await call.signedInBy(registeredWith(second));
    assert.equal(
      await visit.page.evaluate(() => document.activeElement?.id),
      "field",
    );
  },

  "The first focus of each question": async (browser) => {
    const passkey = await passkeyOf();
    const visit = await visitTo(browser);
    const focusAt = async (kind: KindOfACall, asked: object = {}) => {
      const call = await (kind === "create"
        ? visit.create(asked)
        : visit.get(asked));
      const question = await visit.question();
      await sleep(milliseconds.of(200));
      const focused = await focusedIn(question);
      await question.press("닫기");
      await call.settled();
      return focused;
    };
    assert.equal(await focusAt("create"), "금고에 보관");
    await browser.hold([entryWith(passkey, { title: "메일" })]);
    assert.equal(await focusAt("create"), "패스키 바꾸기");
    assert.equal(await focusAt("get"), "alice@example.com메일");
    assert.equal(
      await focusAt("create", { excluded: [passkey.credential] }),
      "닫기",
    );
    await browser.lock();
    assert.equal(await focusAt("get"), "금고 열기");
    assert.equal(await focusAt("create"), "금고 열기");
  },

  "Tab through the question": async (browser) => {
    await browser.hold([entryWith(undefined, { url: browser.site })]);
    const visit = await visitTo(browser);
    await visit.create();
    const question = await visit.question();
    const focused = new Set<string>();
    for (let press = 0; press < 10; press++) {
      await visit.page.keyboard.press("Tab");
      focused.add(await focusedIn(question));
      assert.equal(await nameOfTheFocusOf(visit.page), nameOfTheElement);
    }
    assert.deepEqual(
      [...focused].toSorted(),
      ["choice", "금고에 보관", "기기에 저장", "닫기"].toSorted(),
    );
  },

  "The names of the question": async (browser) => {
    await holdAPasskey(browser);
    const visit = await visitTo(browser);
    await visit.get();
    const question = await visit.question();
    const named = async (role: string) =>
      partsBelow(
        await visit.page.accessibility.snapshot({
          includeIframes: true,
          interestingOnly: false,
        }),
      )
        .filter((part) => part.role === role)
        .map((part) => part.name ?? "");
    const dialogs = ["Chrome Vault", "패스키로 로그인"];
    assert.deepEqual(await named("dialog"), dialogs);
    assert.deepEqual(await named("alert"), []);

    await question.frame.evaluate(() =>
      document.querySelector<HTMLElement>(".account")?.focus(),
    );
    await visit.page.evaluate(() => {
      const over = document.createElement("div");
      over.popover = "manual";
      over.style.cssText = "pointer-events: none; width: 100%; height: 100%";
      document.body.append(over);
      over.showPopover();
    });
    await sleep(milliseconds.of(500));
    await question.press("alice@example.com");
    await question.waitForTheText(notSeen);
    assert.equal((await named("alert")).length, 1);
    assert.deepEqual(await named("dialog"), dialogs);
  },

  "A small window with many accounts": async (browser) => {
    const entries = await Promise.all(
      Array.from({ length: 12 }, async (_, at) =>
        entryWith(
          await passkeyOf({
            userName: at === 5 ? "a".repeat(200) : (`account-${at}` as const),
          }),
        ),
      ),
    );
    await browser.hold(entries);
    const visit = await narrowVisit(browser);
    const call = await visit.get();
    const question = await visit.question();
    assert.equal((await question.buttons()).length, 14);
    await fitsTheWindow(visit, question);
    await question.pressWhenSeen("account-11");
    assert.ok((await call.settled()).value);
  },

  "The other questions in a small window": async (browser) => {
    const name = "가".repeat(200);
    const company = await browser.knowTheCompany(name);
    const passkey = await passkeyOf();
    const shared = entryWith(undefined, { url: browser.site, company });
    const visit = await narrowVisit(browser);

    await browser.hold([shared]);
    const kept = await visit.create();
    const choice = await visit.question();
    await browser.hold([
      { ...shared, passkey: await passkeyOf({ handle: handleOfBob }) },
    ]);
    await choice.pressWhenSeen("금고에 보관");
    await choice.waitForTheText("그사이 이 항목에 다른 패스키가 보관됐어요");
    await fitsTheWindow(visit, choice);
    await choice.press("닫기");
    await kept.failsWith("NotAllowedError");

    await browser.hold([entryWith(passkey)]);
    const replaced = await visit.create();
    const replacement = await visit.question();
    await browser.whileTheProgramTakesNoWrite(async () => {
      await replacement.pressWhenSeen("패스키 바꾸기");
      await replacement.waitForTheText("패스키를 보관하지 못했어요");
    });
    await fitsTheWindow(visit, replacement);
    await replacement.press("닫기");
    await replaced.failsWith("NotAllowedError");

    const barred = await visit.create({ excluded: [passkey.credential] });
    const excluded = await visit.question();
    await fitsTheWindow(visit, excluded);
    await excluded.press("닫기");
    await barred.failsWith("InvalidStateError");

    await browser.lock();
    await visit.create();
    await fitsTheWindow(visit, await visit.question());
  },
} satisfies Record<string, Scenario>;
