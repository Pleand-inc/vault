import assert from "node:assert/strict";
import { test } from "node:test";

import { addressOfTheTests } from "chrome-vault/test/account-pages";
import { CredentialOfTheTests } from "chrome-vault/test/authenticators";
import {
  aMonthWaits,
  cardOn,
  company,
  connectedDevice,
  follow,
  followedBy,
  holdTheCompany,
  holderOn,
  nameOfTheCompany,
  ofThePerson,
  readFor,
  theChangedSettingsAreFollowed,
  thirtyDays,
} from "chrome-vault/test/card-of-the-options-page";
import {
  connectionToAFurtherAccountOn,
  copyOpened,
  macWithTheCommandsOf,
} from "chrome-vault/test/copies-for-a-mac";
import { settingsWith } from "chrome-vault/test/fake-settings-of-the-keys";
import { passwordOfTheTests } from "chrome-vault/test/passkey-pages";
import {
  addressAtHome,
  connectedFurtherAccountOn,
  endThisDeviceOn,
} from "chrome-vault/test/two-accounts";

const personAtWork = `${ofThePerson} (${addressOfTheTests})`;
const personAtHome = `${ofThePerson} (${addressAtHome})`;
const companyAtHome = `${nameOfTheCompany} (${addressAtHome})`;

const partsOf = (...names: string[]) =>
  names.map((name) => [name, aMonthWaits, follow]);

async function deviceWithTwoAccounts() {
  const device = await connectedDevice();
  const home = await connectedFurtherAccountOn(
    { dek: device.dek, file: () => device.file, pages: device.pages },
    device.further,
    [],
  );
  await holdTheCompany(home.holder());
  return { device, home };
}

async function whereEachOwnerWaits() {
  const { device, home } = await deviceWithTwoAccounts();
  await readFor(holderOn(device), thirtyDays, thirtyDays);
  await readFor(home.holder(), thirtyDays, thirtyDays);
  const card = cardOn(device);
  await card.draw();
  return { device, home, card };
}

async function whereThePersonAtHomeWaits() {
  const { device, home } = await deviceWithTwoAccounts();
  await readFor(home.holder(), thirtyDays);
  return { device, home, card: cardOn(device) };
}

test("the owners of each account are shown with what waits and a button of their own, and all but a company of the first account with the name of the account", async () => {
  const { card } = await whereEachOwnerWaits();

  assert.deepEqual(
    card.owners(),
    partsOf(personAtWork, nameOfTheCompany, personAtHome, companyAtHome),
  );
});

test("an account whose connection ended has no owner on the card", async () => {
  const withoutTheHome = await whereEachOwnerWaits();
  await withoutTheHome.home.end();
  await withoutTheHome.card.draw();
  assert.deepEqual(
    withoutTheHome.card.owners(),
    partsOf(personAtWork, nameOfTheCompany),
  );

  const withoutTheFirst = await whereEachOwnerWaits();
  await endThisDeviceOn(withoutTheFirst.device.pages);
  await withoutTheFirst.card.draw();
  assert.deepEqual(
    withoutTheFirst.card.owners(),
    partsOf(personAtHome, companyAtHome),
  );
});

test("the master password confirms what waits for the person of the further account and for no other owner", async () => {
  const { device, home, card } = await whereEachOwnerWaits();

  card.type(passwordOfTheTests);
  await card.pressFor(personAtHome);

  assert.ok(card.texts().includes(theChangedSettingsAreFollowed));
  assert.deepEqual(
    card.owners(),
    partsOf(personAtWork, nameOfTheCompany, companyAtHome),
  );
  assert.deepEqual(await followedBy(home.holder()), settingsWith(thirtyDays));
  assert.deepEqual(await followedBy(holderOn(device)), settingsWith());
});

test("a confirmation for a company that both accounts are in counts in the account of its button alone", async () => {
  const { device, home, card } = await whereEachOwnerWaits();

  card.type(passwordOfTheTests);
  await card.pressFor(companyAtHome);

  assert.deepEqual(
    card.owners(),
    partsOf(personAtWork, nameOfTheCompany, personAtHome),
  );
  assert.deepEqual(
    await followedBy(home.holder(), company),
    settingsWith(thirtyDays),
  );
  assert.deepEqual(await followedBy(holderOn(device), company), settingsWith());
});

test("a passkey of the first file that is asked once confirms what waits for a further account", async () => {
  const { device, home, card } = await whereThePersonAtHomeWaits();
  await device.hold(new CredentialOfTheTests());
  await card.draw();

  await card.pressFor(personAtHome);

  assert.equal(device.authenticator.asks.length, 1);
  assert.deepEqual(card.saidAboveTheCards, [theChangedSettingsAreFollowed]);
  assert.deepEqual(await followedBy(home.holder()), settingsWith(thirtyDays));
});

test("a confirmation for a further account hands its settings over once, to the connection that the commands of the Mac have for it and sealed for its file", async () => {
  const { device, home, card } = await whereThePersonAtHomeWaits();
  const { mac } = macWithTheCommandsOf(device.pages);
  const askingDevice = connectionToAFurtherAccountOn(mac, home);
  await card.draw();

  card.type(passwordOfTheTests);
  await card.pressFor(personAtHome);

  assert.deepEqual(card.saidAboveTheCards, [theChangedSettingsAreFollowed]);
  const [copy] = await mac.copiesOnceThereAre(1);
  assert.deepEqual([copy?.furtherVault, copy?.device], [home.id, askingDevice]);
  assert.deepEqual(copyOpened(home.holder(), copy), {
    person: settingsWith(thirtyDays),
    companies: [{ company, ...settingsWith() }],
  });
});
