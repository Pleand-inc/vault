import assert from "node:assert/strict";
import { test } from "node:test";

import {
  changePassword,
  validateVault,
  withPasskey,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Vault } from "chrome-vault/src/vault";
import { linesOf, listOfDevices } from "chrome-vault/test/account-pages";
import { CredentialOfTheTests } from "chrome-vault/test/authenticators";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import {
  MatchingDevice,
  connectedBy,
  entryOf,
  firstDevice,
  twoDevices,
} from "chrome-vault/test/match-devices";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

const oneDay = 24 * 60 * 60_000;

function withoutTheTime(vault: Vault) {
  const { connectedAt: _, ...rest } = vault;
  return rest satisfies Vault;
}

const besidesItsTimes = (vault: Vault) =>
  withoutTheTime({ ...vault, updatedAt: "" });

function forgetsTheTime(device: MatchingDevice) {
  device.vault = withoutTheTime(device.file());
  return device.vault;
}

test("a device that becomes connected writes the time into the file and nothing else, and its end on its page leaves it", async () => {
  const fake = serverOfTheTests();
  const { device } = await firstDevice(fake, [entryOf("one", "a")]);
  const before = forgetsTheTime(device);
  const connectedAt = new Date(plain(fake.now())).toISOString();

  await device.match();
  const after = device.file();
  fake.advance(milliseconds.of(oneDay));
  const page = device.pages.page();
  const list = listOfDevices(await page.load());
  const [row] = list.rows;
  assert.ok(row);
  await page.endADevice(list, row);
  await device.match();

  assert.equal(after.connectedAt, connectedAt);
  assert.deepEqual(besidesItsTimes(after), besidesItsTimes(before));
  assert.deepEqual(device.file(), after);
});

test("a device whose file holds the time of a connection is connected, lists the devices, draws a new connection key and is ended without a write", async () => {
  const { device } = await firstDevice(serverOfTheTests());
  const before = device.file();
  assert.ok(before.connectedAt);
  const page = device.pages.page();
  const list = listOfDevices(await page.load());
  await page.drawANewConnectionKey();
  const [row] = list.rows;
  assert.ok(row);
  await page.endADevice(list, row);

  assert.equal(device.writes, 0);
  assert.equal(device.file(), before);
});

test("a connected device whose file holds no time of its connection writes it before the first request of its match", async () => {
  const fake = serverOfTheTests();
  const { device } = await firstDevice(fake, [entryOf("one", "a")]);
  await device.match();
  forgetsTheTime(device);
  const held = device.pages.holdAt("GET /api/entries");

  const running = device.match();
  await held.arrived;
  const atTheRequest = device.file().connectedAt;
  held.release();
  await running;

  assert.equal(atTheRequest, new Date(plain(fake.now())).toISOString());
});

test("a device that cannot write the time of its connection asks the server for nothing", async () => {
  const fake = serverOfTheTests();
  const { device } = await firstDevice(fake);
  forgetsTheTime(device);
  device.refusesWrites = true;

  assert.deepEqual(linesOf(await device.asksIn(() => device.match())), []);
});

test("a second browser on one file leaves the time that the first one wrote", async () => {
  const fake = serverOfTheTests();
  const { device: first, key } = await firstDevice(fake);
  forgetsTheTime(first);
  await first.match();
  const { connectedAt } = first.file();
  const second = new MatchingDevice(fake);
  second.vault = { ...second.file(), connectedAt };
  fake.advance(milliseconds.of(oneDay));

  await connectedBy(second, key);
  await second.match();

  assert.ok(connectedAt);
  assert.equal(second.file().connectedAt, connectedAt);
});

test("an entry that is saved, another master password, a passkey, the read of a backup and a match keep the time of the connection", async () => {
  const fake = serverOfTheTests();
  const { one: device, two: other } = await twoDevices(fake);
  const { connectedAt } = device.file();
  const { dek } = device;
  const written = [
    await writeEntries(device.file(), dek, [entryOf("one", "a")]),
    await changePassword(device.file(), dek, "another horse battery"),
    withPasskey(
      device.file(),
      await new CredentialOfTheTests().slotIn(device.file(), dek),
    ),
    validateVault(JSON.parse(JSON.stringify(device.file()))),
  ];
  await other.hold([entryOf("two", "b")]);
  await other.match();
  await device.match();

  assert.equal((await device.entries()).length, 1);
  for (const file of [...written, device.file()])
    assert.equal(file.connectedAt, connectedAt);
});
