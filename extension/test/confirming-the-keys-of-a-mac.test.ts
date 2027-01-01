import assert from "node:assert/strict";
import { test } from "node:test";

import {
  usablePasskeysOf,
  withoutTheMasterPassword,
} from "chrome-vault/src/vault";
import { linesOf, listOfDevices } from "chrome-vault/test/account-pages";
import { failureOf } from "chrome-vault/test/authenticators";
import { MatchingDevice } from "chrome-vault/test/match-devices";
import { assertAnAskFor } from "chrome-vault/test/passkey-pages";
import { isOfAChange } from "chrome-vault/test/permissions-of-a-mac";
import {
  aPasskeyOn,
  changesSentTo,
  chosen,
  chosenIn,
  deviceWithKeys,
  first,
  masterPassword,
  namesAllowedOn,
  openedStepOn,
  second,
  stepOfTheKeys,
  third,
} from "chrome-vault/test/step-of-the-keys";

const threeKeys = [first, second, third];

const noPasskey = {
  at: "step",
  text: "패스키를 확인하지 못해서 저장하지 않았어요",
};

const wrongPassword = {
  at: "field",
  text: "비밀번호가 맞지 않아요. 다시 입력해 주세요",
};

const notGiven = failureOf("NotAllowedError");

async function stepWithAPasskey() {
  const given = await deviceWithKeys(threeKeys);
  await aPasskeyOn(given.device);
  const opened = await openedStepOn(given);
  given.fake.asked.length = 0;
  return {
    ...given,
    ...opened,
    authenticator: given.device.pages.authenticator,
  };
}

test("a passkey confirms a key that is allowed, and no request goes out before it was given", async () => {
  const given = await stepWithAPasskey();
  const { authenticator, page, step } = given;
  const sentBefore = new Array<string[]>();
  authenticator.beforeTheAnswer = async () => {
    sentBefore.push(linesOf(given.fake.asked));
  };

  listOfDevices(await page.saveTheKeysOf(step, chosen("", first)));

  assert.equal(step.takesAPassword, false);
  assert.deepEqual(sentBefore, [[]]);
  assertAnAskFor(authenticator.asks[0], usablePasskeysOf(given.device.file()));
  assert.deepEqual(namesAllowedOn(given), ["first"]);
});

test("a vault without a passkey takes the master password in a field that the press brings, with the boxes as they were set", async () => {
  const given = await deviceWithKeys(threeKeys);
  const { page, step } = await openedStepOn(given);
  given.fake.asked.length = 0;

  const asked = stepOfTheKeys(
    await page.saveTheKeysOf(step, chosen("", first)),
  );
  const sentBefore = given.fake.asked.length;
  await page.saveTheKeysOf(asked, chosen(masterPassword, first));

  assert.equal(step.takesAPassword, false);
  assert.equal(asked.takesAPassword, true);
  assert.equal(asked.message, null);
  assert.deepEqual(chosenIn(asked), ["first"]);
  assert.equal(sentBefore, 0);
  assert.deepEqual(given.device.pages.authenticator.asks, []);
  assert.deepEqual(namesAllowedOn(given), ["first"]);
});

test("the master password takes the place of a passkey that was not given, and a wrong one sends nothing", async () => {
  const given = await stepWithAPasskey();
  const { authenticator, page, step } = given;
  authenticator.failureOfTheAsk = notGiven;

  const ended = stepOfTheKeys(
    await page.saveTheKeysOf(step, chosen("", first)),
  );
  const wrong = stepOfTheKeys(
    await page.saveTheKeysOf(ended, chosen("a wrong password", first)),
  );
  const sentBefore = given.fake.asked.length;
  await page.saveTheKeysOf(wrong, chosen(masterPassword, first));

  assert.deepEqual(
    [ended, wrong].map(({ message, takesAPassword }) => [
      message,
      takesAPassword,
    ]),
    [
      [noPasskey, true],
      [wrongPassword, true],
    ],
  );
  assert.deepEqual([ended, wrong].map(chosenIn), [["first"], ["first"]]);
  assert.equal(sentBefore, 0);
  assert.equal(authenticator.asks.length, 1);
  assert.deepEqual(namesAllowedOn(given), ["first"]);
});

test("a passkey that does not open the file and a wrong password hold the end of the same press back too", async () => {
  const given = await deviceWithKeys(threeKeys);
  given.allow(second);
  const credential = await aPasskeyOn(given.device);
  const ofAnotherFile = new MatchingDevice(given.fake);
  given.device.vault = {
    ...given.device.file(),
    passkeys: [
      await credential.slotIn(ofAnotherFile.file(), ofAnotherFile.dek),
    ],
  };
  const { page, step } = await openedStepOn(given);

  const ended = stepOfTheKeys(
    await page.saveTheKeysOf(step, chosen("", first)),
  );
  const wrong = stepOfTheKeys(
    await page.saveTheKeysOf(ended, chosen("a wrong password", first)),
  );

  assert.deepEqual(ended.message, noPasskey);
  assert.deepEqual(wrong.message, wrongPassword);
  assert.deepEqual(changesSentTo(given), []);
  assert.deepEqual(namesAllowedOn(given), ["second"]);
});

test("a vault by a passkey alone shows no field for a password", async () => {
  const given = await stepWithAPasskey();
  given.device.vault = withoutTheMasterPassword(given.device.file());
  given.authenticator.failureOfTheAsk = notGiven;

  const ended = stepOfTheKeys(
    await given.page.saveTheKeysOf(given.step, chosen("", first)),
  );

  assert.deepEqual(ended.message, noPasskey);
  assert.equal(ended.takesAPassword, false);
  assert.deepEqual(changesSentTo(given), []);
});

test("the passkey of the first vault file confirms on the page of a further account, and the one of the further file is not asked", async () => {
  const given = await deviceWithKeys(threeKeys);
  await aPasskeyOn(given.device);
  const ofTheComputer = new MatchingDevice(given.fake);
  given.device.pages.authenticator.credentials.push(
    await aPasskeyOn(ofTheComputer),
  );
  given.device.pages.holderOfTheFirstFile = ofTheComputer.holder();
  given.device.pages.vaultOfTheFirstFile = async () => ofTheComputer.file();
  const { page, step } = await openedStepOn(given);

  listOfDevices(await page.saveTheKeysOf(step, chosen("", first)));

  const { asks } = given.device.pages.authenticator;
  assert.equal(asks.length, 1);
  assertAnAskFor(asks[0], usablePasskeysOf(ofTheComputer.file()));
  assert.deepEqual(namesAllowedOn(given), ["first"]);
});

test("the end of a permission asks for neither a passkey nor a password", async () => {
  for (const hasAPasskey of [true, false]) {
    const given = await deviceWithKeys(threeKeys);
    given.allow(first, second);
    if (hasAPasskey) await aPasskeyOn(given.device);
    const { page, step } = await openedStepOn(given);

    listOfDevices(await page.saveTheKeysOf(step, chosen("", second)));

    assert.deepEqual(given.device.pages.authenticator.asks, []);
    assert.deepEqual(namesAllowedOn(given), ["second"]);
  }
});

test("a lock before the confirmation sends nothing of the press, also when the passkey is given after it", async () => {
  const given = await deviceWithKeys(threeKeys);
  given.allow(second);
  await aPasskeyOn(given.device);
  const { page, step } = await openedStepOn(given);
  given.device.pages.authenticator.beforeTheAnswer = async () => {
    given.device.pages.holder = { kind: "locked" };
  };

  const after = await page.saveTheKeysOf(step, chosen("", first));

  assert.equal(after?.kind, "locked");
  assert.deepEqual(changesSentTo(given), []);
  assert.deepEqual(namesAllowedOn(given), ["second"]);
});

test("a lock while the field of the password stands sends nothing of the next press", async () => {
  const given = await deviceWithKeys(threeKeys);
  const { page, step } = await openedStepOn(given);
  const asked = stepOfTheKeys(
    await page.saveTheKeysOf(step, chosen("", first)),
  );
  given.device.pages.holder = { kind: "locked" };

  const after = await page.saveTheKeysOf(asked, chosen(masterPassword, first));

  assert.equal(after?.kind, "locked");
  assert.deepEqual(changesSentTo(given), []);
});

test("a lock after the first of two keys keeps that one and sends no other", async () => {
  const given = await stepWithAPasskey();
  const { pages } = given.device;
  const open = pages.holder;
  pages.afterARequest = async ({ method, url }) => {
    if (isOfAChange(`${method} ${new URL(url).pathname}`))
      pages.holder = { kind: "locked" };
  };

  const after = await given.page.saveTheKeysOf(
    given.step,
    chosen("", first, third),
  );
  pages.holder = open;
  const again = await openedStepOn(given);

  assert.equal(after?.kind, "locked");
  assert.equal(changesSentTo(given).length, 1);
  assert.deepEqual(namesAllowedOn(given), ["first"]);
  assert.deepEqual(chosenIn(again.step), ["first"]);
});
