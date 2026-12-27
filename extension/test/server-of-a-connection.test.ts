import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { beforeEach, test } from "node:test";

import { giveAServerToTheConnection } from "chrome-vault/src/connection";
import { randomBytes } from "chrome-vault/src/crypto";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import { PasskeysOfTheAccount } from "chrome-vault/src/passkeys-of-the-account";
import { z } from "chrome-vault/src/schemas";
import { serverOfAConnection } from "chrome-vault/src/server-settings";
import { serverOfThisDevice, wayToAServer } from "chrome-vault/src/this-device";
import {
  addressOfTheTests,
  codeStep,
  endEachDeviceOn,
  keyToKeep,
  listOfDevices,
} from "chrome-vault/test/account-pages";
import {
  build,
  device,
  fake,
  itemOfTheConnection,
  network,
  openTheVault,
  putTheItemOfTheConnection,
  requestsAfter,
  serverAtThisTime,
} from "chrome-vault/test/background-of-a-device";
import {
  secondAddressOfTheTests,
  serverOfTheTests,
} from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import {
  MatchingDevice,
  accountOf,
  connectedAgain,
  connectedBy,
  entryOf,
  firstDevice,
  identifiersOf,
} from "chrome-vault/test/match-devices";

const second = serverAtThisTime({
  address: secondAddressOfTheTests,
  name: "다른 회사",
  passkeyDomain: "passkeys-2.company.example",
});
network.servers.push(second);
const first = serverOfAConnection.parse(fake.settings);

beforeEach(() => {
  network.asked.length = 0;
});

async function connectTo(server: ServerOfTheTests) {
  const page = device.pages.page({
    ...wayToAServer,
    settings: server.settings,
  });
  const code = codeStep(
    await page.askForACode(await page.atTheAddress(), addressOfTheTests),
  );
  const shown = keyToKeep(
    await page.giveTheCode(code, server.codeMailedTo(code.address) ?? ""),
  );
  listOfDevices(await page.confirmKept(shown, true));
}

async function identifierOfTheDevice() {
  const { state } = await device.pages.held();
  assert.ok(state.kind === "connected");
  return state.device;
}

const signersAt = (server: ServerOfTheTests) =>
  new Set(
    server.asked.flatMap(({ headers }) => headers.get("vault-device") ?? []),
  );

test("a connection that another program writes in clear, and one with a changed byte, count as none, and no server gets a request", async () => {
  const held = await device.pages.held();
  const item = itemOfTheConnection();
  const { box } = z
    .object({ box: z.object({ iv: z.string(), ct: z.string() }) })
    .parse(item);
  const sealed = Buffer.from(box.ct, "base64");
  sealed.writeUInt8(sealed.readUInt8(0) ^ 1, 0);

  for (const written of [
    { ...held, server: serverOfAConnection.parse(second.settings) },
    { box: { ...box, ct: sealed.toString("base64") } },
  ]) {
    putTheItemOfTheConnection(written);

    await requestsAfter(openTheVault);

    assert.deepEqual(network.asked, []);
    assert.equal(await device.pages.connection(), null);
    assert.equal(await serverOfThisDevice(), null);
  }
  putTheItemOfTheConnection(item);
});

test("a server is written into no connection and over no server", async () => {
  const another = serverOfAConnection.parse(second.settings);
  const item = itemOfTheConnection();

  await giveAServerToTheConnection(device.holder(), another);
  assert.deepEqual(itemOfTheConnection(), item);

  const withoutAConnection = device.pages.vault("a vault without a connection");
  await giveAServerToTheConnection(withoutAConnection, another);
  assert.equal(
    device.pages.storage.data.has(
      `account-connection/${withoutAConnection.vault}`,
    ),
    false,
  );
});

test("each signed request of a vault goes to the server that its person connected it to, after a restore of another vault and of the first one again", async () => {
  const vault = device.file();
  await requestsAfter(openTheVault);
  const deviceOfTheFirst = await identifierOfTheDevice();

  device.restore({ ...vault, id: randomUUID() });
  await device.hold([entryOf("of the second company", "a")]);
  await connectTo(second);
  await requestsAfter(openTheVault);
  const deviceOfTheSecond = await identifierOfTheDevice();
  assert.equal(accountOf(second).size, 1);

  const askedOfTheSecond = second.asked.length;
  device.restore(vault);
  await requestsAfter(openTheVault);

  assert.deepEqual(await serverOfThisDevice(), first);
  assert.equal(second.asked.length, askedOfTheSecond);
  assert.deepEqual(signersAt(second), new Set([deviceOfTheSecond]));
  assert.equal(signersAt(fake).has(deviceOfTheFirst), true);
  assert.equal(signersAt(fake).has(deviceOfTheSecond), false);
});

test("a device that matches, leaves a passkey and is ended takes no value of a second server that the storages and the build hold", async () => {
  const values = serverOfAConnection.parse(second.settings);
  for (const area of [device.pages.storage, device.session])
    await area.set({ "server.json": values, server: values, ...values });
  build.address = second.settings.address;
  const askedBefore = second.asked.length;

  await requestsAfter(openTheVault);
  await new PasskeysOfTheAccount({
    way: wayToAServer,
    storage: device.pages.storage,
    keyOfTheFile: async () => device.dek,
  }).leave(device.file().id, {
    credential: "Y3JlZGVudGlhbA==",
    rpId: first.passkeyDomain,
    accountSalt: "c2FsdA==",
    output: randomBytes(countOfBytes.of(32)),
  });
  assert.equal(fake.askedOf("POST /api/keys/passkeys").length, 1);
  endEachDeviceOn(fake, addressOfTheTests);
  await requestsAfter(openTheVault);

  assert.equal((await device.pages.held()).state.kind, "ended");
  assert.deepEqual(await serverOfThisDevice(), first);
  assert.equal(second.asked.length, askedBefore);
  build.address = null;
});

test("an earlier connection of the same vault that is put back signs to the server that it names alone, whose 401 marks it as ended", async () => {
  await connectedAgain(device);
  const earlier = itemOfTheConnection();
  const page = device.pages.page();
  const list = listOfDevices(await page.load());
  const [row] = list.rows;
  assert.ok(row?.isThisDevice);
  await page.endADevice(list, row);
  assert.equal(await device.pages.connection(), null);
  const third = serverAtThisTime({
    address: "https://vault-3.company.example",
  });
  network.servers.push(third);
  await connectTo(third);
  network.asked.length = 0;

  putTheItemOfTheConnection(earlier);
  await requestsAfter(openTheVault);

  assert.deepEqual(network.asked.toSorted(), [
    `${first.address}/api/approvals`,
    `${first.address}/api/entries`,
  ]);
  assert.equal((await device.pages.held()).state.kind, "ended");
});

test("two devices that connected at two addresses of one server ask it at their own address each, and both match", async () => {
  const both = serverOfTheTests();
  const ofTheFirst = entryOf("of the first", "a");
  const ofTheSecond = entryOf("of the second", "b");
  const { device: one, key } = await firstDevice(both, [ofTheFirst]);
  const connection = new Map(one.pages.storage.data);
  both.addresses.push(secondAddressOfTheTests);
  const two = new MatchingDevice(both);
  await two.hold([ofTheSecond]);
  two.pages.addressOfTheServer = secondAddressOfTheTests;
  const asked = await two.asksIn(async () => {
    await connectedBy(two, key);
    await two.match();
  });
  const askedByTheFirst = await one.asksIn(() => one.match());

  assert.deepEqual(
    new Set(asked.map(({ address }) => address)),
    new Set([secondAddressOfTheTests]),
  );
  assert.deepEqual(
    new Set(askedByTheFirst.map(({ address }) => address)),
    new Set([both.settings.address]),
  );
  assert.deepEqual(
    identifiersOf(await one.entries()),
    identifiersOf([ofTheFirst, ofTheSecond]),
  );
  for (const [name, item] of connection)
    assert.equal(one.pages.storage.data.get(name), item);
});
