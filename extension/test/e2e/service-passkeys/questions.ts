import assert from "node:assert/strict";

import { entryWith, passkeyOf } from "chrome-vault/test/asks-of-a-service";
import { pressTheKey } from "chrome-vault/test/e2e/signing-browser";
import type { ShownQuestion } from "chrome-vault/test/e2e/signing-browser";
import {
  holdAPasskey,
  passkeysIn,
  registeredWith,
  visitTo,
} from "chrome-vault/test/e2e/visit";
import type { Scenario } from "chrome-vault/test/e2e/visit";

const nameOfTheCompany = "플리앤드";
const handleOfBob = Buffer.from("bob of the service");

const linesOf = async (question: ShownQuestion) =>
  (await question.text())
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

const chosenIn = (question: ShownQuestion) =>
  question.frame.evaluate(() => {
    const choice = document.querySelector("select");
    return choice && [choice.value, ...[...choice.options].map((o) => o.text)];
  });

const choose = (question: ShownQuestion, name: string) =>
  question.frame.select("select", name);

const lockedWith = (sentence: string, way: string) => [
  "금고가 잠겨 있어요",
  "서비스",
  "localhost",
  sentence,
  "금고 열기",
  way,
  "닫기",
];

const membersMaySignIn = "이 회사의 구성원도 이 패스키로 로그인할 수 있어요";
const itIsReplaced =
  "금고에 있는 이 계정의 패스키를 새 패스키로 바꿔요. 바꾸면 되돌릴 수 없어요";
const anotherCame =
  "그사이 이 항목에 다른 패스키가 보관됐어요. 바꾸면 그 패스키로 로그인할 수 없고, 되돌릴 수 없어요";

export const scenariosOfTheQuestions = {
  "The question of a new account": async (browser) => {
    const visit = await visitTo(browser);
    const call = await visit.create({
      rp: { name: "우리 은행" },
      more: {
        user: {
          id: { bytes: handleOfBob.toString("base64") },
          name: "alice@example.com",
          displayName: "김앨리스",
        },
      },
    });
    const question = await visit.question();
    assert.deepEqual(await linesOf(question), [
      "패스키를 금고에 보관할까요?",
      "서비스",
      "localhost",
      "계정",
      "alice@example.com",
      "보관할 항목",
      "새 항목",
      "금고에 보관",
      "기기에 저장",
      "닫기",
    ]);
    assert.equal(await chosenIn(question), null);
    await question.press("닫기");
    await call.failsWith("NotAllowedError");
  },

  "Names that are no plain names": async (browser) => {
    const visit = await visitTo(browser);
    for (const [name, shown] of [
      ["<b>alice</b>", "<b>alice</b>"],
      ["", "이름 없는 계정"],
      [`start-${"a".repeat(5000)}`, "start-"],
    ] as const) {
      const call = await visit.create({ name });
      const question = await visit.question();
      const lines = await linesOf(question);
      assert.ok(
        lines[lines.indexOf("계정") + 1]?.startsWith(shown),
        lines.join("|"),
      );
      assert.equal(
        await question.frame.evaluate(() =>
          [...document.querySelectorAll("button")].every((button) => {
            const { top, bottom } = button.getBoundingClientRect();
            return top >= 0 && bottom <= innerHeight;
          }),
        ),
        true,
      );
      await question.press("닫기");
      await call.failsWith("NotAllowedError");
    }
  },

  "An entry of the person and one of a company": async (browser) => {
    const company = await browser.knowTheCompany(nameOfTheCompany);
    const own = entryWith(undefined, { url: browser.site, title: "하 메일" });
    const shared = entryWith(undefined, {
      url: browser.site,
      title: "가 메일",
      company,
    });
    await browser.hold([own, shared]);
    const visit = await visitTo(browser);
    const call = await visit.create();
    const question = await visit.question();
    const named = `가 메일 · ${nameOfTheCompany}` as const;
    assert.deepEqual(await chosenIn(question), [
      "하 메일",
      named,
      "하 메일",
      "새 항목",
    ]);
    assert.equal((await question.text()).includes(membersMaySignIn), false);

    await choose(question, named);
    await question.waitForTheText(membersMaySignIn);
    await question.pressWhenSeen("금고에 보관");
    await call.registered();
    const [first, second] = await browser.entries();
    assert.deepEqual(first, own);
    assert.notEqual(second?.passkey, undefined);
  },

  "A passkey from another tab": async (browser) => {
    await browser.hold([entryWith(undefined, { url: browser.site })]);
    const visit = await visitTo(browser);
    const call = await visit.create();
    const question = await visit.question();
    const other = await visitTo(browser);
    const ofTheOther = await other.create({ handle: handleOfBob });
    await (await other.question()).pressWhenSeen("금고에 보관");
    await ofTheOther.registered();
    const held = await passkeysIn(browser);

    await visit.page.bringToFront();
    await question.pressWhenSeen("금고에 보관");
    await question.waitForTheText(anotherCame);
    await call.waits();
    assert.deepEqual(await passkeysIn(browser), held);
    assert.deepEqual(await question.buttons(), [
      "패스키 바꾸기",
      "기기에 저장",
      "닫기",
    ]);

    await question.pressWhenSeen("패스키 바꾸기");
    const { credential } = await call.registered();
    assert.deepEqual(
      (await passkeysIn(browser)).map(
        (passkey) => registeredWith(passkey).credential,
      ),
      [credential],
    );
  },

  "Another place after the sentence": async (browser) => {
    const entry = entryWith(undefined, { url: browser.site });
    await browser.hold([entry]);
    const visit = await visitTo(browser);
    const call = await visit.create();
    const question = await visit.question();
    const passkey = await passkeyOf({ handle: handleOfBob });
    await browser.hold([{ ...entry, passkey }]);
    await question.pressWhenSeen("금고에 보관");
    await question.waitForTheText(anotherCame);

    await choose(question, "새 항목");
    assert.equal((await question.text()).includes(anotherCame), false);
    await question.pressWhenSeen("금고에 보관");
    await call.registered();
    const [first, second] = await browser.entries();
    assert.deepEqual(first, { ...entry, passkey });
    assert.notEqual(second?.passkey, undefined);
  },

  "The same account again": async (browser) => {
    const passkey = await holdAPasskey(browser);
    const visit = await visitTo(browser);
    const call = await visit.create();
    const question = await visit.question();
    const lines = await linesOf(question);
    assert.ok(lines.includes(itIsReplaced));
    assert.deepEqual(lines.slice(-3), ["패스키 바꾸기", "기기에 저장", "닫기"]);

    await question.pressWhenSeen("패스키 바꾸기");
    const registered = await call.registered();
    assert.notEqual(registered.credential, registeredWith(passkey).credential);
    assert.equal((await browser.entries()).length, 1);
    const signing = await visit.get();
    await (await visit.question()).pressWhenSeen("alice@example.com");
    await signing.signedInBy(registered);
  },

  "A write that fails": async (browser) => {
    const visit = await visitTo(browser);
    const call = await visit.create();
    const question = await visit.question();
    await browser.whileTheProgramTakesNoWrite(async () => {
      await question.pressWhenSeen("금고에 보관");
      await question.waitForTheText(
        "패스키를 보관하지 못했어요. 잠시 뒤에 다시 시도해 주세요",
      );
      await call.waits();
    });
    await question.pressWhenSeen("금고에 보관");
    await call.registered();
    assert.equal((await passkeysIn(browser)).length, 1);
  },

  "An excluded passkey": async (browser) => {
    const passkey = await holdAPasskey(browser);
    const before = browser.bytes();
    const visit = await visitTo(browser);
    for (const isEscape of [false, true]) {
      const call = await visit.create({
        name: "alice.new@example.com",
        handle: handleOfBob,
        excluded: [passkey.credential],
      });
      const question = await visit.question();
      assert.deepEqual(await linesOf(question), [
        "이 계정의 패스키가 이미 금고에 있어요",
        "서비스",
        "localhost",
        "계정",
        "alice@example.com",
        "기기에 저장",
        "닫기",
      ]);
      await call.waits();
      if (isEscape) await pressTheKey(visit.page, "Escape");
      else await question.press("닫기");
      await call.failsWith("InvalidStateError");
    }
    assert.equal(browser.bytes(), before);
  },

  "Two accounts and one of a company": async (browser) => {
    const company = await browser.knowTheCompany(nameOfTheCompany);
    await browser.hold([
      entryWith(await passkeyOf({ userName: "" }), { title: "나 메일" }),
      entryWith(await passkeyOf(), { title: "가 메일" }),
      entryWith(await passkeyOf(), { title: "다 메일", company }),
      entryWith(await passkeyOf({ rpId: "example.com" })),
    ]);
    const visit = await visitTo(browser);
    await visit.get();
    assert.deepEqual(await linesOf(await visit.question()), [
      "패스키로 로그인",
      "서비스",
      "localhost",
      "alice@example.com",
      "가 메일",
      "이름 없는 계정",
      "나 메일",
      "alice@example.com",
      `다 메일 · ${nameOfTheCompany}`,
      "다른 방법 사용",
      "닫기",
    ]);
  },

  "A passkey that is gone, and a key that cannot sign": async (browser) => {
    await holdAPasskey(browser);
    const visit = await visitTo(browser);
    const call = await visit.get();
    const question = await visit.question();
    await browser.hold([]);
    await question.pressWhenSeen("alice@example.com");
    await question.waitForTheText(
      "이 패스키로 로그인하지 못했어요. 다른 방법으로 로그인해 주세요",
    );
    await call.waits();
    await question.press("다른 방법 사용");
    await call.goesToTheBrowser();
  },

  "A vault program that does not answer at the press": async (browser) => {
    const passkey = await holdAPasskey(browser);
    const visit = await visitTo(browser);
    const call = await visit.get();
    const question = await visit.question();
    await browser.whileTheProgramDoesNotAnswer(async () => {
      await question.pressWhenSeen("alice@example.com");
      await question.waitForTheText(
        "금고를 읽지 못했어요. 잠시 뒤에 다시 시도해 주세요",
      );
      await call.waits();
    });
    await question.pressWhenSeen("alice@example.com");
    await call.signedInBy(registeredWith(passkey));
  },

  "A sign-in on two locked vaults": async (browser) => {
    await holdAPasskey(browser);
    await browser.lock();
    const visit = await visitTo(browser);
    for (const change of [() => undefined, () => browser.hold([])]) {
      await change();
      const call = await visit.get();
      const question = await visit.question();
      assert.deepEqual(
        await linesOf(question),
        lockedWith(
          "금고를 열면 이 서비스의 패스키가 있는지 볼 수 있어요",
          "다른 방법 사용",
        ),
      );
      await question.press("닫기");
      await call.failsWith("NotAllowedError");
    }
  },

  "A creation on a locked vault": async (browser) => {
    const passkey = await holdAPasskey(browser);
    await browser.lock();
    const visit = await visitTo(browser);
    for (const excluded of [[], [passkey.credential]]) {
      const call = await visit.create({ excluded });
      const question = await visit.question();
      assert.deepEqual(
        await linesOf(question),
        lockedWith(
          "금고를 열면 패스키를 금고에 보관할 수 있어요",
          "기기에 저장",
        ),
      );
      await question.press("닫기");
      await call.failsWith("NotAllowedError");
    }
  },

  "A lock at a sign-in": async (browser) => {
    const passkey = await holdAPasskey(browser);
    const visit = await visitTo(browser);
    const call = await visit.get();
    const question = await visit.question();
    await question.waitForTheText("alice@example.com");
    await browser.lock();
    await question.waitForTheText("금고가 잠겨 있어요");
    assert.equal((await question.text()).includes("alice@example.com"), false);

    await browser.unlock();
    await question.waitForTheText("alice@example.com");
    await question.pressWhenSeen("alice@example.com");
    await call.signedInBy(registeredWith(passkey));
  },
} satisfies Record<string, Scenario>;
