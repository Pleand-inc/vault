import assert from "node:assert/strict";
import { test } from "node:test";

import { withoutTheMasterPassword } from "chrome-vault/src/vault";
import {
  CredentialOfTheTests,
  failureOf,
} from "chrome-vault/test/authenticators";
import {
  aMonthWaits,
  cardOn,
  company,
  connectedDevice,
  follow,
  followedBy,
  holderOn,
  nameOfTheCompany,
  ofThePerson,
  readFor,
  theChangedSettingsAreFollowed,
  thirtyDays,
} from "chrome-vault/test/card-of-the-options-page";
import {
  copyOpened,
  hostsThatTakeNoCopy,
  macWithTheCommandsOf,
  macsOfNoAccountOf,
} from "chrome-vault/test/copies-for-a-mac";
import {
  settingsWith,
  typesOfTheStart,
} from "chrome-vault/test/fake-settings-of-the-keys";
import type { SettingsToSet } from "chrome-vault/test/fake-settings-of-the-keys";
import { confirmedOn } from "chrome-vault/test/followed-settings";
import {
  assertAnAskFor,
  passwordOfTheTests,
  waysToOpenNoSlot,
} from "chrome-vault/test/passkey-pages";
import type { DeviceWithPasskeys } from "chrome-vault/test/passkey-pages";

const heading = "키 확인 설정이 바뀌었어요";
const whatAConfirmationDoes =
  "웹에서 키를 덜 자주 묻도록 바꿨어요. 확인하면 이 기기가 바뀐 설정을 따라요. 그때까지는 더 자주 묻는 쪽을 따라요";
const theMasterPassword = "마스터 비밀번호";
const theSettingsStay = "패스키를 확인하지 못해서 설정을 그대로 두었어요";
const wrongPassword = "비밀번호가 맞지 않아요. 다시 입력해 주세요";
const theSettingsChangedAgain =
  "설정이 다시 바뀌어서 그대로 두었어요. 바뀐 내용을 확인하고 다시 눌러 주세요";
const tenYearsWait = "보통 키: 8시간 → 10년";
const tenYears = { usual: [10, "year"] } satisfies SettingsToSet;

const reads = (
  device: DeviceWithPasskeys,
  person: SettingsToSet,
  ofTheCompany: SettingsToSet = {},
) => readFor(holderOn(device), person, ofTheCompany);

const followedOn = (device: DeviceWithPasskeys, owner: string | null = null) =>
  followedBy(holderOn(device), owner);

async function whereThirtyDaysWait() {
  const device = await connectedDevice();
  await reads(device, thirtyDays);
  const card = cardOn(device);
  await card.draw();
  return { device, card };
}

async function whereAPasskeyIsAsked() {
  const device = await connectedDevice();
  const slot = await device.hold(new CredentialOfTheTests());
  await reads(device, thirtyDays);
  const card = cardOn(device);
  await card.draw();
  return { device, card, slot };
}

const endTheQuestion = ({ authenticator }: DeviceWithPasskeys) => {
  authenticator.failureOfTheAsk = failureOf("NotAllowedError");
};

test("the card shows what each part of the person follows and what waits, with one button", async () => {
  const device = await connectedDevice();
  await reads(device, { important: "each-use" });
  await confirmedOn(holderOn(device));
  await reads(device, {
    ...thirtyDays,
    important: [15, "minute"],
    importantTypes: typesOfTheStart.slice(0, 2),
  });
  const card = cardOn(device);

  await card.draw();

  assert.deepEqual(card.texts(), [
    heading,
    whatAConfirmationDoes,
    theMasterPassword,
    ofThePerson,
    aMonthWaits,
    "중요한 키: 쓸 때마다 → 15분",
    "보통 키가 되는 종류: 고객 데이터, 서버 비밀값",
    follow,
  ]);
});

test("the card has no line on a part that the device follows already", async () => {
  const device = await connectedDevice();
  await reads(device, { ...thirtyDays, important: [5, "minute"] });
  const card = cardOn(device);

  await card.draw();

  assert.deepEqual(card.texts().slice(-3), [ofThePerson, aMonthWaits, follow]);
});

test("each owner has its line and a button, and a confirmation counts for the owner of its button alone", async () => {
  const device = await connectedDevice();
  await reads(device, thirtyDays, thirtyDays);
  const card = cardOn(device);
  await card.draw();
  assert.deepEqual(card.texts().slice(-6), [
    ofThePerson,
    aMonthWaits,
    follow,
    nameOfTheCompany,
    aMonthWaits,
    follow,
  ]);

  card.type(passwordOfTheTests);
  await card.press();

  assert.deepEqual(card.texts().slice(-4), [
    nameOfTheCompany,
    aMonthWaits,
    follow,
    theChangedSettingsAreFollowed,
  ]);
  assert.deepEqual(await followedOn(device), settingsWith(thirtyDays));
  assert.deepEqual(await followedOn(device, company), settingsWith());
});

test("there is no card while nothing waits, and none on a locked vault until it was opened", async () => {
  const device = await connectedDevice();
  await reads(device, {});
  const card = cardOn(device);
  await card.draw();
  assert.deepEqual(card.texts(), []);

  await reads(device, thirtyDays);
  await device.lock();
  await card.draw();
  assert.deepEqual(card.texts(), []);

  await device.open();
  await card.draw();
  assert.ok(card.texts().includes(aMonthWaits));
});

test("a passkey that is asked once with a check of its user confirms what waits, without a field for a password and without a request to the server", async () => {
  const { device, card, slot } = await whereAPasskeyIsAsked();
  assert.deepEqual(card.names(), [follow]);
  const requests = device.fake.asked.length;

  await card.press();

  assert.equal(device.authenticator.asks.length, 1);
  assertAnAskFor(device.authenticator.asks[0], [slot]);
  assert.equal(device.fake.asked.length, requests);
  assert.deepEqual(card.texts(), []);
  assert.deepEqual(card.saidAboveTheCards, [theChangedSettingsAreFollowed]);
  assert.deepEqual(await followedOn(device), settingsWith(thirtyDays));
});

test("a confirmation hands the settings with what was confirmed over to the connected commands of the Mac, once and not before", async () => {
  const { device, card } = await whereThirtyDaysWait();
  const { mac } = macWithTheCommandsOf(device.pages);
  card.type("another password");
  await card.press();
  await mac.copiesOnceThereAre(0);

  card.type(passwordOfTheTests);
  await card.press();

  const [copy] = await mac.copiesOnceThereAre(1);
  assert.deepEqual(copyOpened(holderOn(device), copy), {
    person: settingsWith(thirtyDays),
    companies: [{ company, ...settingsWith() }],
  });
});

test("the copy after the confirmations of a person and of a company holds the three parts of each as they were set", async () => {
  const device = await connectedDevice();
  const ofThePersonAlone = {
    usual: [1, "hour"],
    important: [2, "hour"],
    importantTypes: ["usage-fees"],
  } satisfies SettingsToSet;
  const ofTheCompany = {
    usual: [2, "day"],
    important: "each-use",
    importantTypes: [],
  } satisfies SettingsToSet;
  await reads(device, ofThePersonAlone, ofTheCompany);
  const { mac } = macWithTheCommandsOf(device.pages);
  const card = cardOn(device);
  await card.draw();

  card.type(passwordOfTheTests);
  await card.press();
  card.type(passwordOfTheTests);
  await card.press();

  const [, copy] = await mac.copiesOnceThereAre(2);
  assert.deepEqual(copyOpened(holderOn(device), copy), {
    person: settingsWith(ofThePersonAlone),
    companies: [{ company, ...settingsWith(ofTheCompany) }],
  });
});

for (const name of [
  "without a connection",
  "of another person",
  "of another server",
] as const)
  test(`a confirmation beside commands ${name} hands nothing over`, async () => {
    const { device, card } = await whereThirtyDaysWait();
    const mac = macsOfNoAccountOf(device.pages)[name];
    device.pages.mac = mac;

    card.type(passwordOfTheTests);
    await card.press();

    assert.deepEqual(await followedOn(device), settingsWith(thirtyDays));
    await mac.copiesOnceThereAre(0);
  });

for (const [name, answer] of hostsThatTakeNoCopy)
  test(`a host that ${name} at the copy holds the confirmation not back, and the page tells nothing of it`, async () => {
    const { device, card } = await whereThirtyDaysWait();
    const { mac } = macWithTheCommandsOf(device.pages);
    mac.answersEach("asking-device-settings", answer);

    card.type(passwordOfTheTests);
    await card.press();

    await mac.copiesOnceThereAre(1);
    assert.deepEqual(card.texts(), []);
    assert.deepEqual(card.saidAboveTheCards, [theChangedSettingsAreFollowed]);
  });

test("the master password confirms each part at once on a vault without a passkey, and no passkey is asked", async () => {
  const device = await connectedDevice();
  const set = {
    ...thirtyDays,
    important: [1, "hour"],
    importantTypes: typesOfTheStart.slice(1),
  } satisfies SettingsToSet;
  await reads(device, set);
  const card = cardOn(device);
  await card.draw();
  assert.deepEqual(card.names(), [theMasterPassword, follow]);

  card.type(passwordOfTheTests);
  await card.press();

  assert.deepEqual(device.authenticator.asks, []);
  assert.deepEqual(card.texts(), []);
  assert.deepEqual(card.saidAboveTheCards, [theChangedSettingsAreFollowed]);
  assert.deepEqual(await followedOn(device), settingsWith(set));
});

for (const [name, fail] of Object.entries({
  "is not given": endTheQuestion,
  ...waysToOpenNoSlot,
}))
  test(`a passkey (${name}) that gives no key leaves the settings as they are, and the master password then takes its place`, async () => {
    const { device, card } = await whereAPasskeyIsAsked();
    fail(device);

    await card.press();

    assert.deepEqual(card.names(), [theMasterPassword, follow]);
    assert.ok(card.texts().includes(theSettingsStay));
    assert.ok(card.texts().includes(aMonthWaits));
    assert.deepEqual(await followedOn(device), settingsWith());

    card.type(passwordOfTheTests);
    await card.press();

    assert.equal(device.authenticator.asks.length, 1);
    assert.deepEqual(card.saidAboveTheCards, [theChangedSettingsAreFollowed]);
    assert.deepEqual(await followedOn(device), settingsWith(thirtyDays));
  });

test("a wrong password after a passkey that was not given leaves the settings as they are", async () => {
  const { device, card } = await whereAPasskeyIsAsked();
  endTheQuestion(device);
  await card.press();

  card.type("another password");
  await card.press();

  assert.ok(card.texts().includes(wrongPassword));
  assert.ok(!card.texts().includes(theSettingsStay));
  assert.ok(card.texts().includes(aMonthWaits));
  assert.deepEqual(await followedOn(device), settingsWith());
});

test("a vault by a passkey alone gets no field for a password, and its button asks for the passkey again", async () => {
  const { device, card } = await whereAPasskeyIsAsked();
  device.put(withoutTheMasterPassword(device.file));
  endTheQuestion(device);
  await card.press();
  assert.deepEqual(card.names(), [follow]);
  assert.ok(card.texts().includes(theSettingsStay));
  device.authenticator.failureOfTheAsk = undefined;

  await card.press();

  assert.equal(device.authenticator.asks.length, 2);
  assert.deepEqual(await followedOn(device), settingsWith(thirtyDays));
});

test("a vault that locks while the passkey is asked follows what it followed, and the page says nothing of the step", async () => {
  const { device, card } = await whereAPasskeyIsAsked();
  device.authenticator.beforeTheAnswer = async () => {
    await device.lock();
    await card.draw();
  };

  await card.press();

  assert.deepEqual(card.texts(), []);
  assert.deepEqual(card.saidAboveTheCards, []);
  await device.open();
  await card.draw();
  assert.ok(card.texts().includes(aMonthWaits));
  assert.ok(!card.texts().includes(theSettingsStay));
  assert.deepEqual(await followedOn(device), settingsWith());
});

test("a setting that changed after the card was drawn is not confirmed, also when the page was drawn again before the press, and the card then shows it", async () => {
  const { device, card } = await whereThirtyDaysWait();
  await reads(device, tenYears);
  await card.draw();
  assert.ok(card.texts().includes(aMonthWaits));

  card.type(passwordOfTheTests);
  await card.press();

  assert.ok(card.texts().includes(theSettingsChangedAgain));
  assert.ok(card.texts().includes(tenYearsWait));
  assert.deepEqual(await followedOn(device), settingsWith());

  card.type(passwordOfTheTests);
  await card.press();

  assert.deepEqual(await followedOn(device), settingsWith(tenYears));
});

test("a setting that changes while the passkey is asked is not confirmed", async () => {
  const { device, card } = await whereAPasskeyIsAsked();
  device.authenticator.beforeTheAnswer = () => reads(device, tenYears);

  await card.press();

  assert.ok(card.texts().includes(theSettingsChangedAgain));
  assert.ok(card.texts().includes(tenYearsWait));
  assert.deepEqual(await followedOn(device), settingsWith());
});
