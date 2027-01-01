import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import {
  nameOfADescription,
  sealsOfAskingDevices,
} from "chrome-vault/src/account-keys";
import { keyOfTheQuestionsOf } from "chrome-vault/src/asking-device-keys";
import { base64UrlOf } from "chrome-vault/src/base64url";
import { publicKeysOf } from "chrome-vault/src/device-keys";
import { nameOfTheDeviceFrom } from "chrome-vault/src/name-of-a-device";
import { z } from "chrome-vault/src/schemas";
import { answerWithTheSettings } from "chrome-vault/src/settings-of-the-keys";
import {
  DeviceOfTheTests,
  addressOfTheTests,
  answeredWith,
  lostAfterActing,
} from "chrome-vault/test/account-pages";
import { AskingMac } from "chrome-vault/test/asking-mac";
import {
  askingDevicesOn,
  connectedAgain,
  connectedMac,
  connectedMacAndAnotherDevice,
  deviceOnAMac,
  endsOf,
  firstDeviceAt,
  lastingOf,
  lineOfTheEndOf,
  listWithoutAQuestion,
  macsIn,
  nameOfTheDevice,
  onlyOneOf,
  openedPageOf,
  pressToConnect,
  rowOfAMacOn,
} from "chrome-vault/test/connected-macs";
import {
  copyOpened,
  hostsThatTakeNoCopy,
} from "chrome-vault/test/copies-for-a-mac";
import {
  bytesAskedAs,
  refusalsFor,
  serverOfTheTests,
} from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import { settingsWith } from "chrome-vault/test/fake-settings-of-the-keys";
import { readOn } from "chrome-vault/test/followed-settings";
import {
  MacOfTheTests,
  failureOfTheHost,
} from "chrome-vault/test/mac-of-the-tests";
import { firstDevice } from "chrome-vault/test/match-devices";
import {
  answersOfACard,
  keyOf,
  popupOn,
} from "chrome-vault/test/popup-of-a-device";
import { writingsOfBytes } from "chrome-vault/test/service-of-the-tests";

const tenAreConnected = {
  at: "step",
  text: "명령을 연결한 Mac이 이미 10대예요. 쓰지 않는 Mac의 연결을 끊고 다시 시도해 주세요",
};

const notConnected = {
  at: "step",
  text: "이 Mac의 명령을 연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요",
};

const additionsTo = (fake: ServerOfTheTests) =>
  fake.askedOf("POST /api/asking-devices");

test("the page offers to connect the commands before they are connected and after another device ended them, and not while they are", async () => {
  const { fake, device, mac, key } = await deviceOnAMac();
  const before = await openedPageOf(device);
  const connected = await pressToConnect(device);
  const whileConnected = await openedPageOf(device);
  const other = new DeviceOfTheTests(fake);
  await connectedAgain(other, key);
  const { page, row } = await rowOfAMacOn(
    other,
    onlyOneOf(askingDevicesOn(fake)).id,
  );
  await page.endTheCommandsOf(row);
  const after = await openedPageOf(device);

  assert.equal(macsIn(before.list).offersToConnect, true);
  assert.equal(macsIn(connected).offersToConnect, false);
  assert.equal(macsIn(whileConnected.list).offersToConnect, false);
  assert.equal(macsIn(after.list).offersToConnect, true);
  assert.equal(mac.held, null);
});

test("a device that ended, with what it had added, and connects again offers to connect the commands and does not list the Mac", async () => {
  const { fake, device, key } = await connectedMac();
  const { page, list } = await openedPageOf(device);
  const row = onlyOneOf(list.rows);
  await page.endADevice(list, row);
  const again = await connectedAgain(device, key);

  assert.equal(lastingOf(askingDevicesOn(fake)).length, 0);
  assert.deepEqual(macsIn(again), {
    kind: "listed",
    rows: [],
    offersToConnect: true,
  });
});

test("a computer whose commands cannot be connected, one with an older host and one without a host are offered nothing, and list the devices as before", async () => {
  const { device, mac } = await deviceOnAMac();
  mac.answersEach("asking-device-status", {
    ok: true,
    installed: false,
    server: null,
    person: null,
    device: null,
  });
  const withoutTheCommands = await openedPageOf(device);
  mac.answersEach("asking-device-status", { ok: false, error: "unknown-type" });
  const withAnOlderHost = await openedPageOf(device);
  device.mac = null;
  const withoutAHost = await openedPageOf(device);

  for (const { list } of [withoutTheCommands, withAnOlderHost, withoutAHost]) {
    assert.deepEqual(macsIn(list), {
      kind: "listed",
      rows: [],
      offersToConnect: false,
    });
    assert.equal(list.rows.length, 1);
    assert.equal(list.message, null);
  }
});

test("a press sends one signed addition with the keys of the Mac, which keeps a connection that opens to the key of the questions", async () => {
  const { fake, device, mac } = await deviceOnAMac();
  const list = await pressToConnect(device);
  const { keyPairs, state } = await device.held();
  assert.ok(state.kind === "connected");
  const added = onlyOneOf(askingDevicesOn(fake));
  const asked = onlyOneOf(additionsTo(fake));
  const { held } = mac;
  assert.ok(held);
  const publicKeys = publicKeysOf(held.keyPairs);
  const keyOfTheAccount = await device.keyOfTheAccount();

  assert.equal(asked.headers.get("vault-device"), state.device);
  assert.notEqual(asked.headers.get("vault-signature"), null);
  assert.equal(list.sentence, "이 Mac의 명령을 연결했어요");
  assert.equal(list.message, null);
  assert.deepEqual(macsIn(list), {
    kind: "listed",
    rows: [
      {
        id: added.id,
        name: nameOfTheDevice,
        isThisMac: true,
        isConfirmed: true,
        added: "방금",
        addedBy: state.device,
      },
    ],
    offersToConnect: false,
  });
  assert.deepEqual(
    [added.encryptionPublicKey, added.signaturePublicKey],
    [held.keyPairs.encryption.publicKey, held.keyPairs.signature.publicKey],
  );
  assert.equal(
    await sealsOfAskingDevices.sealHolds(
      keyOfTheAccount,
      publicKeys,
      bytesAskedAs(added.seal),
    ),
    true,
  );
  assert.deepEqual(
    [held.server, held.person, held.device],
    [fake.settings.address, state.person, added.id],
  );
  assert.equal(
    held.keyOfTheQuestions,
    base64UrlOf(await keyOfTheQuestionsOf(keyOfTheAccount, publicKeys)),
  );
  assert.notEqual(
    keyPairs.signature.publicKey,
    held.keyPairs.signature.publicKey,
  );
});

test("a Mac that was connected gets the settings that the device follows, for its new asking device", async () => {
  const { fake, device, mac } = await deviceOnAMac();
  const { holder } = device;
  assert.ok(holder.kind === "open");
  const anHour = settingsWith({ usual: [1, "hour"] });
  await readOn(
    holder,
    answerWithTheSettings.parse({ person: anHour, companies: [] }),
  );

  await pressToConnect(device);

  const [copy] = await mac.copiesOnceThereAre(1);
  assert.equal(copy?.device, onlyOneOf(askingDevicesOn(fake)).id);
  assert.deepEqual(copyOpened(holder, copy), { person: anHour, companies: [] });
  assert.deepEqual(
    mac.asked
      .map(({ type }) => type)
      .filter((type) =>
        ["asking-device-connect", "asking-device-settings"].includes(type),
      ),
    ["asking-device-connect", "asking-device-settings"],
  );
});

for (const [name, answer] of hostsThatTakeNoCopy)
  test(`a Mac whose host ${name} at the copy is shown as connected, and the page tells nothing of it`, async () => {
    const { device, mac } = await deviceOnAMac();
    mac.answersEach("asking-device-settings", answer);

    const list = await pressToConnect(device);

    await mac.copiesOnceThereAre(1);
    assert.equal(list.sentence, "이 Mac의 명령을 연결했어요");
    assert.equal(list.message, null);
    assert.equal(onlyOneOf(macsIn(list).rows).isThisMac, true);
  });

test("the description of the Mac opens to the name of the device under the key of the Mac for signatures, and not under that of the device", async () => {
  const { device, askingDevice } = await connectedMac();
  const keyOfTheAccount = await device.keyOfTheAccount();
  const { keyPairs } = await device.held();
  const nameUnder = (signaturePublicKey: string) =>
    nameOfADescription(
      keyOfTheAccount,
      bytesAskedAs(signaturePublicKey),
      bytesAskedAs(askingDevice.description),
    );

  assert.equal(
    await nameUnder(askingDevice.signaturePublicKey),
    nameOfTheDevice,
  );
  assert.equal(await nameUnder(keyPairs.signature.publicKey), null);
});

for (const [name, expected] of [
  [
    "가나다라마바사아자차".repeat(7),
    "가나다라마바사아자차".repeat(7).slice(0, 64),
  ],
  ["", "Mac"],
] as const)
  test(`a Mac that a device with a name of ${name.length} characters connects is named ${expected.length === 64 ? "by the first 64 of them" : "`Mac`"}`, async () => {
    const { device } = await deviceOnAMac();
    device.name = nameOfTheDeviceFrom(name, "mac");

    const list = await pressToConnect(device);

    assert.equal(onlyOneOf(macsIn(list).rows).name, expected);
  });

for (const [account, differing] of [
  ["another person", "person"],
  ["an account at another server", "server"],
] as const)
  test(`a press on a Mac that is connected to ${account} asks first, and \`연결하기\` connects it to this account`, async () => {
    const { fake, device, mac } = await deviceOnAMac();
    const { id: person } = fake.personOf(addressOfTheTests);
    mac.holdsTheConnectionOf(
      differing === "server"
        ? "https://another.company.example"
        : fake.settings.address,
      differing === "person" ? randomUUID() : person,
    );
    const { page, list } = await openedPageOf(device);
    const from = fake.asked.length;

    assert.deepEqual(await page.askToConnectTheCommands(list), {
      kind: "question",
      text: "이 Mac의 명령을 이 계정에 연결할까요? 지금 연결된 다른 계정에서는 끊겨요",
      further: [],
    });
    assert.equal(mac.askedFor("asking-device-keys").length, 0);
    assert.equal(fake.asked.length, from);
    await page.connectTheCommands(list);
    assert.deepEqual(
      [mac.held?.server, mac.held?.person, mac.held?.device],
      [fake.settings.address, person, onlyOneOf(askingDevicesOn(fake)).id],
    );
  });

test("a Mac that still holds a connection of the account that ended is connected again without a question", async () => {
  const { fake, device, mac, askingDevice } = await connectedMac();
  const { page, list } = await openedPageOf(device);
  askingDevice.endedAt = new Date();

  const connected = listWithoutAQuestion(
    await page.askToConnectTheCommands(list),
  );

  assert.equal(connected.sentence, "이 Mac의 명령을 연결했어요");
  assert.equal(
    mac.held?.device,
    onlyOneOf(lastingOf(askingDevicesOn(fake))).id,
  );
});

for (const [name, answer] of [
  ["fails", failureOfTheHost],
  ["ends without an answer", "none"],
  ["gives no public keys", { ok: true }],
] as const)
  test(`a press on a Mac whose host ${name} at the keys sends nothing and keeps the button with the sentence`, async () => {
    const { fake, device, mac } = await deviceOnAMac();
    mac.answersEach("asking-device-keys", answer);
    const { page, list } = await openedPageOf(device);
    const from = fake.asked.length;

    const after = listWithoutAQuestion(
      await page.askToConnectTheCommands(list),
    );

    assert.deepEqual(after.message, notConnected);
    assert.equal(macsIn(after).offersToConnect, true);
    assert.equal(fake.asked.length, from);
  });

for (const [name, answer] of [
  ["ends without an answer", "none"],
  ["answers `bad-request`", { ok: false, error: "bad-request" }],
] as const)
  test(`the asking device of a Mac whose host ${name} at the connection is ended, and the page keeps the button with the sentence`, async () => {
    const { fake, device, mac } = await deviceOnAMac();
    mac.answersEach("asking-device-connect", answer);

    const after = await pressToConnect(device);

    assert.deepEqual(endsOf(fake), [
      lineOfTheEndOf(onlyOneOf(askingDevicesOn(fake)).id),
    ]);
    assert.deepEqual(after.message, notConnected);
    assert.deepEqual(macsIn(after), {
      kind: "listed",
      rows: [],
      offersToConnect: true,
    });
  });

for (const [name, plan] of [
  ["is away", answeredWith(503)],
  ["was asked too often", answeredWith(429)],
  ...refusalsFor("keys-are-taken").map(
    (refusal) =>
      [
        `has the keys and says so in ${Object.keys(refusal).join(" and ")}`,
        answeredWith(409, refusal),
      ] as const,
  ),
] as const)
  test(`a press whose addition the server refuses because it ${name} connects nothing and says so`, async () => {
    const { fake, device, mac } = await deviceOnAMac();
    fake.next("POST /api/asking-devices", plan);

    const after = await pressToConnect(device);

    assert.deepEqual(after.message, notConnected);
    assert.equal(mac.askedFor("asking-device-connect").length, 0);
  });

for (const refusal of refusalsFor("another-state"))
  test(`a Mac that is one too many is told that ten are connected when the server says so in ${Object.keys(refusal).join(" and ")}`, async () => {
    const { fake, device } = await deviceOnAMac();
    fake.next("POST /api/asking-devices", answeredWith(409, refusal));

    const after = await pressToConnect(device);

    assert.deepEqual(after.message, tenAreConnected);
  });

test("an eleventh Mac is told that ten are connected, and its host hears of no connection", async () => {
  const { fake, device, mac } = await deviceOnAMac();
  for (let macs = 0; macs < 10; macs += 1) {
    device.mac = new MacOfTheTests();
    await pressToConnect(device);
    const added = askingDevicesOn(fake).at(-1);
    assert.ok(added);
    added.addedBy = randomUUID();
  }
  device.mac = mac;

  const after = await pressToConnect(device);

  assert.deepEqual(after.message, tenAreConnected);
  assert.equal(macsIn(after).offersToConnect, true);
  assert.equal(mac.askedFor("asking-device-connect").length, 0);
  assert.equal(mac.held, null);
});

test("an asking device whose answer was lost is ended when the page is opened again, and the Mac that was connected after it stays", async () => {
  const { fake, device } = await deviceOnAMac();
  fake.next("POST /api/asking-devices", lostAfterActing);
  const { page, list } = await openedPageOf(device);
  await page.askToConnectTheCommands(list);
  const connected = listWithoutAQuestion(
    await page.askToConnectTheCommands(list),
  );
  const [lostOne, kept] = askingDevicesOn(fake);
  assert.ok(lostOne && kept);
  const endsBefore = endsOf(fake);

  const opened = await openedPageOf(device);

  assert.equal(connected.message, null);
  assert.deepEqual(endsBefore, []);
  assert.deepEqual(endsOf(fake), [lineOfTheEndOf(lostOne.id)]);
  assert.deepEqual(
    macsIn(opened.list).rows.map(({ id }) => id),
    [kept.id],
  );
});

test("an end that the server did not take is sent at each opening of the page until it is taken", async () => {
  const { fake, device, mac } = await deviceOnAMac();
  const { page, list } = await openedPageOf(device);
  mac.answersEach("asking-device-connect", "none");
  fake.next("POST /api/asking-devices/*", answeredWith(503));
  await page.askToConnectTheCommands(list);
  mac.answersAsItIs();
  const line = lineOfTheEndOf(onlyOneOf(askingDevicesOn(fake)).id);
  fake.next("POST /api/asking-devices/*", { kind: "lost", acting: false });

  const second = await openedPageOf(device);
  const third = await openedPageOf(device);

  assert.deepEqual(endsOf(fake), [line, line, line]);
  assert.equal(macsIn(second.list).rows.length, 1);
  assert.deepEqual(macsIn(third.list).rows, []);
});

test("the asking device of a Mac that went to another account is ended by the page of the device that had added it", async () => {
  const { fake, device, mac, askingDevice } = await connectedMac();
  const { device: another } = await firstDeviceAt(
    fake,
    "another@company.example",
  );
  another.mac = mac;
  const { page, list } = await openedPageOf(another);
  await page.connectTheCommands(list);
  const holds = mac.held?.device;

  const opened = await openedPageOf(device);

  assert.notEqual(holds, askingDevice.id);
  assert.deepEqual(endsOf(fake), [lineOfTheEndOf(askingDevice.id)]);
  assert.deepEqual(macsIn(opened.list).rows, []);
  assert.equal(mac.held?.device, holds);
});

test("a page that is opened ends neither the asking device that its Mac holds, nor one of another device, nor one that ended", async () => {
  const { fake, device, mac, other, askingDevice } =
    await connectedMacAndAnotherDevice();
  other.mac = new MacOfTheTests();
  await pressToConnect(other);
  askingDevicesOn(fake).push({
    ...askingDevice,
    id: randomUUID(),
    endedAt: new Date(),
  });

  const opened = await openedPageOf(device);

  assert.deepEqual(endsOf(fake), []);
  assert.equal(macsIn(opened.list).rows.length, 2);
  assert.equal(mac.held?.device, askingDevice.id);
});

test("a page whose host says nothing of the connection ends no asking device and lists the Mac", async () => {
  const { fake, device, mac, askingDevice } = await connectedMac();
  const lists = new Array<string[]>();
  const listsTheMac = async () => {
    const { list } = await openedPageOf(device);
    lists.push(macsIn(list).rows.map(({ id }) => id));
  };
  mac.answersEach("asking-device-status", { ok: true, installed: false });
  await listsTheMac();
  mac.answersEach("asking-device-status", { ok: false, error: "unknown-type" });
  await listsTheMac();
  mac.answersEach("asking-device-status", "none");
  await listsTheMac();

  assert.deepEqual(lists, [
    [askingDevice.id],
    [askingDevice.id],
    [askingDevice.id],
  ]);
  assert.deepEqual(endsOf(fake), []);
});

const infoOfADerivation = z.object({
  info: z.instanceof(Uint8Array).default(new Uint8Array(0)),
});

const isForTheQuestions = (algorithm: unknown) =>
  Buffer.from(infoOfADerivation.parse(algorithm).info)
    .toString("latin1")
    .startsWith("pleand-vault/account/question/v1");

test("the key of the questions is derived once for the connection and once more for each opening of a question", async (t) => {
  const { device } = await firstDevice(serverOfTheTests(), [
    keyOf("first", "value of first"),
  ]);
  const mac = new MacOfTheTests();
  device.pages.mac = mac;
  const derivations = t.mock.method(crypto.subtle, "deriveBits");
  const derivationsOfTheKey = () =>
    derivations.mock.calls.filter(({ arguments: [algorithm] }) =>
      isForTheQuestions(algorithm),
    ).length;

  await pressToConnect(device.pages);
  assert.equal(derivationsOfTheKey(), 1);

  const { held } = mac;
  assert.ok(held);
  new AskingMac({
    fake: device.fake,
    address: device.pages.address,
    row: onlyOneOf(askingDevicesOn(device.fake)),
    reader: held.keyPairs.encryption,
    keyOfTheQuestions: bytesAskedAs(held.keyOfTheQuestions),
  }).asksFor("first");
  const { popup } = popupOn(device);
  for (const derived of [2, 3]) {
    await popup.open();

    assert.deepEqual(popup.card().buttons(), answersOfACard);
    assert.equal(derivationsOfTheKey(), derived);
    popup.close();
  }
});

test("no message between the extension and the host, and no storage of the extension, holds the key of the questions, and no message the key of the account", async () => {
  const { device, mac } = await connectedMac();
  const keyOfTheQuestions = bytesAskedAs(mac.held?.keyOfTheQuestions ?? "");
  const keyOfTheAccount = await device.keyOfTheAccount();
  const messages = JSON.stringify([...mac.asked, ...mac.answered]);
  const storages = JSON.stringify(
    [...device.storage.data.entries(), ...device.session.data.entries()],
    (_, kept: unknown) => (kept instanceof Uint8Array ? [...kept] : kept),
  );

  assert.equal(keyOfTheQuestions.length, 32);
  assert.equal(mac.askedFor("asking-device-connect").length, 1);
  for (const form of writingsOfBytes(keyOfTheQuestions)) {
    assert.equal(messages.includes(form), false);
    assert.equal(storages.includes(form), false);
  }
  for (const form of writingsOfBytes(keyOfTheAccount))
    assert.equal(messages.includes(form), false);
});
