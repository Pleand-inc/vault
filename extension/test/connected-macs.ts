import assert from "node:assert/strict";

import type {
  DevicesScreen,
  QuestionBeforeAnAct,
  Screen,
} from "chrome-vault/src/account";
import type { RowOfAMac } from "chrome-vault/src/connected-macs";
import {
  DeviceOfTheTests,
  addressOfTheTests,
  codeGivenOn,
  furtherDeviceOf,
  keyToKeep,
  linesOf,
  listOfDevices,
  stepOfTheConnectionKey,
} from "chrome-vault/test/account-pages";
import type { AskingDeviceOfTheFake } from "chrome-vault/test/fake-asking-devices";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import { MacOfTheTests } from "chrome-vault/test/mac-of-the-tests";

export const nameOfTheDevice = "작업실 맥";

export async function openedPageOf(device: DeviceOfTheTests) {
  const page = device.page();
  return { page, list: listOfDevices(await page.load()) };
}

export function macsIn({ macs }: DevicesScreen) {
  assert.ok(macs.kind === "listed", `the Macs are ${macs.kind}`);
  return macs;
}

export function listWithoutAQuestion(got: Screen | QuestionBeforeAnAct | null) {
  assert.ok(got?.kind !== "question", "the page asks a question");
  return listOfDevices(got);
}

export async function pressToConnect(device: DeviceOfTheTests) {
  const { page, list } = await openedPageOf(device);
  return listWithoutAQuestion(await page.askToConnectTheCommands(list));
}

export const askingDevicesOn = (
  fake: ServerOfTheTests,
  address = addressOfTheTests,
) => fake.personOf(address).askingDevices;

export function onlyOneOf<Item>(items: Item[]) {
  assert.equal(items.length, 1);
  const [item] = items;
  assert.ok(item !== undefined);
  return item;
}

export const lastingOf = (devices: AskingDeviceOfTheFake[]) =>
  devices.filter(({ endedAt }) => endedAt === null);

export const endsOf = (fake: ServerOfTheTests) =>
  linesOf(fake.asked).filter((line) =>
    /^POST \/api\/asking-devices\/[^/]+\/end$/u.test(line),
  );

export const lineOfTheEndOf = (id: string) =>
  `POST /api/asking-devices/${id}/end` as const;

export async function deviceOnAMac() {
  const fake = serverOfTheTests();
  const { device, key } = await firstDeviceAt(fake, addressOfTheTests);
  const mac = new MacOfTheTests();
  device.mac = mac;
  return { fake, device, key, mac };
}

export async function connectedMac() {
  const first = await deviceOnAMac();
  await pressToConnect(first.device);
  const askingDevice = onlyOneOf(askingDevicesOn(first.fake));
  return { ...first, askingDevice };
}

export async function connectedMacAndAnotherDevice() {
  const connected = await connectedMac();
  const { device: other } = await furtherDeviceOf(
    connected.fake,
    connected.key,
  );
  return { ...connected, other };
}

export async function connectedAgain(device: DeviceOfTheTests, key: string) {
  const { page, screen } = await codeGivenOn(device);
  return listOfDevices(
    await page.giveTheConnectionKey(stepOfTheConnectionKey(screen), key),
  );
}

export async function rowOfAMacOn(device: DeviceOfTheTests, id: string) {
  const { page, list } = await openedPageOf(device);
  const row = macsIn(list).rows.find((each) => each.id === id);
  assert.ok(row, "the page lists no such Mac");
  return { page, list, row };
}

export const namesOf = (rows: RowOfAMac[]) => rows.map(({ name }) => name);

export async function firstDeviceAt(fake: ServerOfTheTests, address: string) {
  const device = new DeviceOfTheTests(fake);
  device.address = address;
  device.name = nameOfTheDevice;
  const { page, screen } = await codeGivenOn(device);
  const shown = keyToKeep(screen);
  await page.confirmKept(shown, true);
  return { device, key: shown.key };
}
