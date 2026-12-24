import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { serverOfAConnection } from "chrome-vault/src/server-settings";
import { nameOfTheCompaniesOf } from "chrome-vault/src/store";
import {
  answeredWith,
  addressOfTheTests,
  lost,
} from "chrome-vault/test/account-pages";
import {
  MATCH_ALARM,
  build,
  device,
  everyWayToStartAMatch,
  fake,
  itemOfTheConnection,
  linesAfter,
  nameOfTheConnection,
  network,
  openTheVault,
  putTheItemOfTheConnection,
  requestsAfter,
  ring,
  serverAtThisTime,
  unlock,
} from "chrome-vault/test/background-of-a-device";
import {
  sealAConnectionByNode,
  statesOfAConnection,
  takeTheServerOutOfTheConnection,
} from "chrome-vault/test/connections-of-an-earlier-version";
import { secondAddressOfTheTests } from "chrome-vault/test/fake-server";
import { accountOf, entryOf } from "chrome-vault/test/match-devices";

const lineOfTheSettings = "GET /api/settings";
const server = serverOfAConnection.parse(fake.settings);
const connectedItem = itemOfTheConnection();
const second = serverAtThisTime({ address: secondAddressOfTheTests });
network.servers.push(second);

beforeEach(() => {
  putTheItemOfTheConnection(connectedItem);
  build.address = fake.settings.address;
  network.asked.length = 0;
});

test("a device that the version 1.0.45 connected takes the server of the build as its vault is opened, keeps each other value of its connection and matches", async () => {
  const earlier = await takeTheServerOutOfTheConnection(device.holder());
  const added = entryOf("added before the update", "a");
  await device.add(added);

  const lines = await linesAfter(openTheVault);

  assert.equal(lines[0], lineOfTheSettings);
  assert.deepEqual(await device.pages.held(), { ...earlier, server });
  assert.ok(accountOf(fake).has(added.id));
});

for (const [kind, screen] of [
  ["waits", { kind: "address", fixed: addressOfTheTests }],
  ["ended", { kind: "ended" }],
] as const)
  test(`a connection of the version 1.0.45 that is in the state "${kind}" takes the server of the build and stays in that state`, async () => {
    const earlier = await takeTheServerOutOfTheConnection(
      device.holder(),
      statesOfAConnection[kind],
    );

    assert.deepEqual(await linesAfter(openTheVault), [lineOfTheSettings]);

    assert.deepEqual(await device.pages.held(), { ...earlier, server });
    assert.partialDeepStrictEqual(await device.pages.page().load(), screen);
  });

test("a connection without a server keeps its bytes while the server is away, redirects or names another address, and takes the server at the alarm at which it answers", async () => {
  await takeTheServerOutOfTheConnection(device.holder());
  const item = itemOfTheConnection();
  const steps = [
    [answeredWith(503), openTheVault],
    [lost, ring(MATCH_ALARM)],
    [answeredWith(302, fake.settings), ring(MATCH_ALARM)],
    [
      answeredWith(200, { ...fake.settings, address: second.settings.address }),
      ring(MATCH_ALARM),
    ],
  ] as const;

  for (const [plan, start] of steps) {
    fake.next(lineOfTheSettings, plan);
    assert.deepEqual(await linesAfter(start), [lineOfTheSettings]);
    assert.deepEqual(itemOfTheConnection(), item);
  }
  await linesAfter(ring(MATCH_ALARM));

  assert.deepEqual((await device.pages.held()).server, server);
});

test("a connection that holds a server keeps its bytes in a build with another address, which gets no request", async () => {
  build.address = second.settings.address;

  await requestsAfter(openTheVault);
  await requestsAfter(ring(MATCH_ALARM));

  assert.deepEqual(second.asked, []);
  assert.deepEqual(itemOfTheConnection(), connectedItem);
});

test("the request that the background script sends for the settings names neither the person, the device nor the vault", async () => {
  await takeTheServerOutOfTheConnection(device.holder());

  await linesAfter(openTheVault);

  const [asked] = fake.askedOf(lineOfTheSettings).slice(-1);
  assert.ok(asked);
  assert.deepEqual([...asked.headers.keys()], []);
  assert.equal(asked.text, "");
});

test("a connection without a server that its person ended stays as it is, with what stands beside it, in a build without an address", async () => {
  build.address = null;
  const { vault, storage } = device.holder();
  await storage.set({ [nameOfTheCompaniesOf(vault)]: { box: "of a company" } });
  await sealAConnectionByNode(device.holder(), {
    ...(await takeTheServerOutOfTheConnection(
      device.holder(),
      statesOfAConnection.ended,
    )),
    endedByItsPerson: true,
  });
  const kept = structuredClone([...device.pages.storage.data]);

  await requestsAfter(everyWayToStartAMatch);

  assert.deepEqual([...device.pages.storage.data], kept);
  assert.deepEqual(network.asked, []);
});

test("a locked vault asks for no settings at the alarm of a match", async () => {
  await takeTheServerOutOfTheConnection(device.holder());
  device.session.data.delete("dek");

  await requestsAfter(ring(MATCH_ALARM));

  assert.deepEqual(network.asked, []);
});

test("a device without a connection sends no request in a build with an address and in one without", async () => {
  unlock();
  device.pages.storage.data.delete(nameOfTheConnection());

  for (const address of [fake.settings.address, null]) {
    build.address = address;
    await requestsAfter(everyWayToStartAMatch);
  }

  assert.deepEqual(network.asked, []);
});
