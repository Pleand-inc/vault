import assert from "node:assert/strict";
import { test } from "node:test";

import { answerOpenedByNode } from "chrome-vault/test/asking-mac";
import { passkeyOf } from "chrome-vault/test/asks-of-a-service";
import {
  answerWithALogin,
  answerWithoutALogin,
  plaintextOfAQuestion,
} from "chrome-vault/test/fixtures-of-a-login";
import {
  loginOf,
  loginsOfTheVault,
  mail,
  ofTheMail,
  ofTheShop,
  ofTheWork,
  openedAtALogin,
  openedInACompanyWithoutItsName,
  shop,
} from "chrome-vault/test/logins-of-a-device";
import {
  deviceWithAPopup,
  keyOf,
  pass,
} from "chrome-vault/test/popup-of-a-device";
import { seconds } from "code-checks/values/time";

const isOver = "이미 끝난 요청이에요";
const reasonsEndIt =
  "이 사이트의 계정이 있는 다른 기기에서는 승인할 수 있어요. 이유를 보내면 이 요청은 끝나요";

test("`승인` sends one answer, with the picked login and nothing of the other", async () => {
  const { mac, popup, approval } = await openedAtALogin(mail);
  await popup.card().pick("업무 메일");

  await popup.card().press("승인");

  assert.equal(popup.puts().length, 1);
  assert.deepEqual(mac.loginGivenTo(approval), {
    url: mail,
    username: "two",
    password: ofTheWork.password,
  });
  assert.equal(popup.card().sentence(), "승인했어요");
});

test("a question for another page under the same id gets the answer of the page that the card showed", async () => {
  const { mac, popup, approval } = await openedAtALogin(shop);
  const shown = approval.question;
  approval.question = mac.asksForALogin(mail).question;
  await pass(seconds.of(6));

  await popup.card().press("승인");

  assert.throws(() => mac.textGivenTo(approval));
  const given = answerOpenedByNode(approval.answer ?? "", {
    ...mac.placeOf(approval),
    question: shown,
  });
  assert.equal(given.includes(ofTheShop.password), true);
  for (const { password } of [ofTheMail, ofTheWork])
    assert.equal(given.includes(password), false);
});

test("a login of a company is given as one of the person", async () => {
  const { mac, popup, approval } = await openedInACompanyWithoutItsName(
    shop,
    (company) => [{ ...ofTheShop, company }],
  );

  await popup.card().press("승인");

  assert.deepEqual(mac.loginGivenTo(approval), {
    url: shop,
    username: "main",
    password: ofTheShop.password,
  });
  assert.equal(popup.card().sentence(), "승인했어요");
});

test("the answer with a login is that of its fixture, without the identifier, the title, the note, the times and the passkey", async () => {
  const { mac, popup } = await deviceWithAPopup([
    {
      ...ofTheShop,
      url: `${shop}/admin`,
      notes: "a note",
      passkey: await passkeyOf(),
    },
  ]);
  const approval = mac.asks(mac.sealedText(plaintextOfAQuestion));
  await popup.openForAPress();

  await popup.card().press("승인");

  assert.deepEqual(JSON.parse(mac.textGivenTo(approval)), answerWithALogin);
});

for (const [name, username] of [
  ["an empty user name", ""],
  ["no user name", undefined],
] as const)
  test(`a login with ${name} is given with null for it`, async () => {
    const { mac, popup, approval } = await openedAtALogin(shop, [
      { ...ofTheShop, username },
    ]);

    await popup.card().press("승인");

    assert.equal(mac.loginGivenTo(approval)["username"], null);
  });

test("a login whose change of the password was cut is given with its present password", async () => {
  const { mac, popup, approval } = await openedAtALogin(shop, [
    {
      ...ofTheShop,
      passwordBeingSet: {
        password: "password that was being set",
        since: "2026-01-01T00:00:00.000Z",
      },
    },
  ]);

  await popup.card().press("승인");

  assert.equal(mac.loginGivenTo(approval)["password"], ofTheShop.password);
  assert.equal(mac.textGivenTo(approval).includes("being set"), false);
});

test("`승인` gives the password that the vault holds at the press", async () => {
  const { device, mac, popup, approval } = await openedAtALogin(shop);
  await device.change(ofTheShop.id, { password: "changed password" });

  await popup.card().press("승인");

  assert.equal(mac.loginGivenTo(approval)["password"], "changed password");
});

test("`이유 보내기` at a page that imitates a site sends one answer, which is that of its fixture", async () => {
  const { mac, popup, approval } = await openedAtALogin(
    "https://shop.example.other.example",
  );

  await popup.card().press("이유 보내기");

  assert.equal(popup.puts().length, 1);
  assert.deepEqual(JSON.parse(mac.textGivenTo(approval)), answerWithoutALogin);
  assert.equal(popup.card().sentence(), "이유를 보냈어요");
});

test("a card without a login says that `이유 보내기` ends the request, which ends it on the device that holds one", async () => {
  const page = "https://third.example";
  const { mac, popup, furtherPopup } = await deviceWithAPopup(loginsOfTheVault);
  const other = await furtherPopup([
    keyOf("third", "value of third"),
    loginOf("셋째", page),
  ]);
  mac.asksForALogin(page);
  await popup.openForAPress();
  await other.open();
  assert.equal(popup.card().texts().includes(reasonsEndIt), true);
  assert.equal(other.card().texts().includes(reasonsEndIt), false);

  await popup.card().press("이유 보내기");
  await pass(seconds.of(7));

  assert.equal(other.card().sentence(), isOver);
});
