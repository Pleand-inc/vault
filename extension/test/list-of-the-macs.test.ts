import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import {
  nameUnderASeal,
  sealsOfAskingDevices,
  sealsOfDevices,
} from "chrome-vault/src/account-keys";
import { base64UrlOf } from "chrome-vault/src/base64url";
import { randomBytes } from "chrome-vault/src/crypto";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import {
  answeredWith,
  listOfDevices,
  lost,
  lostAfterActing,
} from "chrome-vault/test/account-pages";
import type { DeviceOfTheTests } from "chrome-vault/test/account-pages";
import {
  companyWithItsPeople,
  firstDeviceAt,
  furtherDeviceBeside,
  addresses,
} from "chrome-vault/test/company-devices";
import {
  askingDevicesOn,
  connectedMac,
  connectedMacAndAnotherDevice,
  deviceOnAMac,
  endsOf,
  lineOfTheEndOf,
  macsIn,
  nameOfTheDevice,
  namesOf,
  onlyOneOf,
  openedPageOf,
  pressToConnect,
  rowOfAMacOn,
} from "chrome-vault/test/connected-macs";
import { bytesAskedAs } from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import { MacOfTheTests } from "chrome-vault/test/mac-of-the-tests";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

const listOfAskingDevices = "GET /api/asking-devices";
const threeMinutes = milliseconds.of(3 * 60 * 1000);
const threeDays = milliseconds.of(3 * 24 * 60 * 60 * 1000);

const failure = {
  at: "step",
  text: "지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요",
};

async function idOf(device: DeviceOfTheTests) {
  const { state } = await device.held();
  assert.ok(state.kind === "connected");
  return state.device;
}

async function questionAt(page: DeviceOfTheTests, ended: DeviceOfTheTests) {
  const { page: opened, list } = await openedPageOf(page);
  const id = await idOf(ended);
  const row = list.rows.find((each) => each.id === id);
  assert.ok(row, "the page lists no such device");
  const question = await opened.askForTheEndOf(list, row);
  assert.ok(question?.kind === "question", "the page asks no question");
  return [question.text, ...question.further];
}

const questionAtThisDevice =
  "이 기기의 연결을 끊을까요? 다시 쓰려면 연결 키로 새로 연결해야 해요";
const questionAtTheDeviceOfTheMac =
  "작업실 맥의 연결을 끊을까요? 끊으면 되돌릴 수 없어요";

test("two Macs are listed with their names and the times at which they were added, one that ended is not, and `이 Mac` stands at the one of this device", async () => {
  const { fake, device, other, askingDevice } =
    await connectedMacAndAnotherDevice();
  other.mac = new MacOfTheTests();
  other.name = "거실 맥";
  await pressToConnect(other);
  const second = askingDevicesOn(fake).at(-1);
  assert.ok(second);
  second.addedBy = randomUUID();
  second.addedAt = new Date("2026-10-07T12:00:00Z");
  other.mac = null;
  askingDevicesOn(fake).push({
    ...askingDevice,
    id: randomUUID(),
    endedAt: new Date(),
  });
  fake.advance(threeDays);
  askingDevice.addedAt = new Date(plain(fake.now()));
  fake.advance(threeMinutes);

  const onD1 = macsIn((await openedPageOf(device)).list);
  const onD2 = macsIn((await openedPageOf(other)).list);

  const shown = [
    [nameOfTheDevice, "3분 전"],
    ["거실 맥", "10월 7일"],
  ];
  for (const { rows } of [onD1, onD2])
    assert.deepEqual(
      rows.map(({ name, added }) => [name, added]),
      shown,
    );
  assert.deepEqual(
    onD1.rows.map(({ isThisMac }) => isThisMac),
    [true, false],
  );
  assert.deepEqual(
    onD2.rows.map(({ isThisMac }) => isThisMac),
    [false, false],
  );
});

test("a server that answers the list of the asking devices with 404 leaves the page as it was", async () => {
  const { fake, device, mac } = await connectedMac();
  fake.next(listOfAskingDevices, answeredWith(404));

  const { list } = await openedPageOf(device);

  assert.deepEqual(list.macs, { kind: "none" });
  assert.equal(list.rows.length, 1);
  assert.equal(list.message, null);
  assert.equal(mac.askedFor("asking-device-forget").length, 0);
});

for (const [name, plan] of [
  ["is answered with 503", answeredWith(503)],
  [
    "holds an element without a seal",
    answeredWith(200, {
      devices: [
        {
          id: randomUUID(),
          encryptionPublicKey: "",
          signaturePublicKey: "",
          description: "",
          addedBy: randomUUID(),
          addedAt: new Date(),
          endedAt: null,
        },
      ],
    }),
  ],
  ["gets no answer", lost],
] as const)
  test(`a list of the asking devices that ${name} leaves the list of the devices, ends nothing and forgets nothing`, async () => {
    const { fake, device, mac } = await connectedMac();
    fake.next(listOfAskingDevices, plan);

    const { list } = await openedPageOf(device);

    assert.deepEqual(list.macs, { kind: "unread" });
    assert.equal(list.rows.length, 1);
    assert.equal(list.message, null);
    assert.deepEqual(endsOf(fake), []);
    assert.equal(mac.askedFor("asking-device-forget").length, 0);
  });

test("an asking device whose seal is of another key, one with the seal of a device and one whose description does not open are shown as not confirmed", async () => {
  const { fake, device, askingDevice } = await connectedMac();
  const publicKeys = {
    encryption: bytesAskedAs(askingDevice.encryptionPublicKey),
    signature: bytesAskedAs(askingDevice.signaturePublicKey),
  };
  const keyOfTheAccount = await device.keyOfTheAccount();
  const anotherKey = randomBytes(countOfBytes.of(32));
  const heldByAnotherDevice = { ...askingDevice, addedBy: randomUUID() };
  const unsealed = [
    {
      ...heldByAnotherDevice,
      id: randomUUID(),
      seal: base64UrlOf(
        await sealsOfAskingDevices.sealOf(anotherKey, publicKeys),
      ),
    },
    {
      ...heldByAnotherDevice,
      id: randomUUID(),
      seal: base64UrlOf(
        await sealsOfDevices.sealOf(keyOfTheAccount, publicKeys),
      ),
    },
    {
      ...heldByAnotherDevice,
      id: randomUUID(),
      description: base64UrlOf(new TextEncoder().encode("작업실 맥")),
    },
  ];
  askingDevicesOn(fake).push(...unsealed);

  const { list } = await openedPageOf(device);

  assert.deepEqual(namesOf(macsIn(list).rows), [
    nameOfTheDevice,
    "확인되지 않은 Mac",
    "확인되지 않은 Mac",
    "확인되지 않은 Mac",
  ]);
  assert.deepEqual(
    macsIn(list).rows.map(({ id }) => id),
    [askingDevice.id, ...unsealed.map(({ id }) => id)],
  );
  assert.equal(
    await nameUnderASeal(
      keyOfTheAccount,
      {
        ...askingDevice,
        encryptionPublicKey: publicKeys.encryption,
        signaturePublicKey: publicKeys.signature,
        description: bytesAskedAs(askingDevice.description),
        seal: await sealsOfDevices.sealOf(keyOfTheAccount, publicKeys),
      },
      sealsOfDevices,
    ),
    nameOfTheDevice,
  );
});

test("an end of a Mac from another device sends one end and says so, and its row is gone", async () => {
  const { fake, other, askingDevice } = await connectedMacAndAnotherDevice();
  const { page, row } = await rowOfAMacOn(other, askingDevice.id);

  const after = listOfDevices(await page.endTheCommandsOf(row));

  assert.deepEqual(endsOf(fake), [lineOfTheEndOf(askingDevice.id)]);
  assert.equal(after.sentence, "작업실 맥의 명령 연결을 끊었어요");
  assert.equal(after.message, null);
  assert.deepEqual(macsIn(after).rows, []);
});

for (const [name, plan] of [
  ["is gone", answeredWith(404)],
  ["was ended by an end whose answer was lost", lostAfterActing],
] as const)
  test(`the end of a Mac that ${name} shows the list without it and no failure`, async () => {
    const { fake, other, askingDevice } = await connectedMacAndAnotherDevice();
    const { page, row } = await rowOfAMacOn(other, askingDevice.id);
    fake.next("POST /api/asking-devices/*", plan);
    if (plan.kind !== "lost") askingDevicesOn(fake).length = 0;

    const after = listOfDevices(await page.endTheCommandsOf(row));

    assert.deepEqual(endsOf(fake), [lineOfTheEndOf(askingDevice.id)]);
    assert.deepEqual(macsIn(after).rows, []);
    assert.equal(after.message, null);
    assert.equal(after.sentence, null);
  });

test("an end of a Mac that did not happen shows the sentence, with the Mac where the list was read", async () => {
  const { fake, other, askingDevice } = await connectedMacAndAnotherDevice();
  const { page, row } = await rowOfAMacOn(other, askingDevice.id);
  fake.next("POST /api/asking-devices/*", answeredWith(503));
  const listed = listOfDevices(await page.endTheCommandsOf(row));
  fake.next("POST /api/asking-devices/*", answeredWith(503));
  fake.next(listOfAskingDevices, answeredWith(503));
  const unread = listOfDevices(await page.endTheCommandsOf(row));

  assert.deepEqual(listed.message, failure);
  assert.equal(onlyOneOf(macsIn(listed).rows).id, askingDevice.id);
  assert.deepEqual(unread.message, failure);
  assert.deepEqual(unread.macs, { kind: "unread" });
});

test("a Mac forgets its connection when it is ended on its own page", async () => {
  const { device, mac, askingDevice } = await connectedMac();
  const { page, row } = await rowOfAMacOn(device, askingDevice.id);

  const after = listOfDevices(await page.endTheCommandsOf(row));

  assert.equal(mac.held, null);
  assert.equal(macsIn(after).offersToConnect, true);
});

test("a Mac forgets its connection when the device that added it ends on its own page, and keeps it until the server took the end", async () => {
  const { fake, device, mac } = await connectedMac();
  const { page, list } = await openedPageOf(device);
  const line = `POST /api/devices/${await idOf(device)}:end` as const;
  fake.next(line, answeredWith(503));
  await page.endADevice(list, onlyOneOf(list.rows));
  const heldAfterTheRefusal = mac.held;

  await page.endADevice(list, onlyOneOf(list.rows));

  assert.notEqual(heldAfterTheRefusal, null);
  assert.equal(mac.held, null);
});

test("a Mac whose asking device was ended elsewhere forgets it when its page is opened", async () => {
  const { device, mac, askingDevice } = await connectedMac();
  askingDevice.endedAt = new Date();

  const { list } = await openedPageOf(device);

  assert.equal(mac.held, null);
  assert.deepEqual(macsIn(list), {
    kind: "listed",
    rows: [],
    offersToConnect: true,
  });
});

test("a page that is opened has its Mac forget neither a connection that lasts, nor one while the list cannot be read, nor one of another account", async () => {
  const { fake, device, mac } = await connectedMac();
  await openedPageOf(device);
  fake.next(listOfAskingDevices, answeredWith(503));
  await openedPageOf(device);
  mac.holdsTheConnectionOf(fake.settings.address, randomUUID());
  await openedPageOf(device);

  assert.equal(mac.askedFor("asking-device-forget").length, 0);
  assert.notEqual(mac.held, null);
});

test("a host that did not forget the connection is asked again when the page is opened again", async () => {
  const { device, mac, askingDevice } = await connectedMac();
  const { page, row } = await rowOfAMacOn(device, askingDevice.id);
  mac.answersEach("asking-device-forget", "none");
  await page.endTheCommandsOf(row);
  mac.answersAsItIs();
  const from = mac.askedFor("asking-device-forget").length;

  await openedPageOf(device);

  assert.deepEqual(mac.askedFor("asking-device-forget").slice(from), [
    { type: "asking-device-forget", device: askingDevice.id },
  ]);
  assert.equal(mac.held, null);
});

test("the question at a device that connected a Mac ends with the sentence on its commands, on its own page and on that of another", async () => {
  const { device, other } = await connectedMacAndAnotherDevice();

  assert.deepEqual(await questionAt(other, device), [
    questionAtTheDeviceOfTheMac,
    "작업실 맥에서 연결한 Mac의 명령도 함께 끊겨요",
  ]);
  assert.deepEqual(await questionAt(device, device), [
    questionAtThisDevice,
    "이 기기에서 연결한 Mac의 명령도 함께 끊겨요",
  ]);
});

test("the question at a device that connected no commands, whose Mac ended or whose server knows no asking devices holds no sentence on commands", async () => {
  const { fake, device, other, askingDevice } =
    await connectedMacAndAnotherDevice();
  const atAnother = await questionAt(other, other);
  fake.next(listOfAskingDevices, answeredWith(404));
  const withAnOldServer = await questionAt(device, device);
  askingDevice.endedAt = new Date();
  const afterTheEnd = await questionAt(device, device);

  assert.deepEqual(
    [atAnother, withAnOldServer, afterTheEnd],
    [[questionAtThisDevice], [questionAtThisDevice], [questionAtThisDevice]],
  );
});

for (const [name, plan] of [
  ["is answered with 503", answeredWith(503)],
  ["gets no answer", lost],
] as const)
  test(`the question before the end of a device while the list of the asking devices ${name} says that commands may end too`, async () => {
    const { fake, device, other } = await connectedMacAndAnotherDevice();
    fake.next(listOfAskingDevices, plan);
    const onAnother = await questionAt(other, device);
    fake.next(listOfAskingDevices, plan);
    const onItself = await questionAt(device, device);

    assert.deepEqual(onAnother, [
      questionAtTheDeviceOfTheMac,
      "작업실 맥에서 연결한 Mac이 있으면 그 명령도 함께 끊겨요",
    ]);
    assert.deepEqual(onItself, [
      questionAtThisDevice,
      "이 기기에서 연결한 Mac이 있으면 그 명령도 함께 끊겨요",
    ]);
  });

test("the list after the end of a device shows neither the device nor the Mac that it connected", async () => {
  const { device, other } = await connectedMacAndAnotherDevice();
  const { page, list } = await openedPageOf(other);
  const id = await idOf(device);
  const row = list.rows.find((each) => each.id === id);
  assert.ok(row);

  const after = listOfDevices(await page.endADevice(list, row));

  assert.deepEqual(
    after.rows.map((each) => each.id),
    [await idOf(other)],
  );
  assert.deepEqual(macsIn(after).rows, []);
});

async function onlyDeviceOfACompanyWithAMac(fake: ServerOfTheTests) {
  const d1 = await firstDeviceAt(fake, addresses.p, "사무실 PC");
  d1.pages.mac = new MacOfTheTests();
  await d1.match();
  await pressToConnect(d1.pages);
  return d1;
}

test("the question at the only device of a company that connected a Mac ends with the sentence on its commands after those of the company", async () => {
  const { fake } = companyWithItsPeople();
  const d1 = await onlyDeviceOfACompanyWithAMac(fake);
  const d2 = await furtherDeviceBeside(d1);

  assert.deepEqual((await d1.questionBeforeTheEndOf(d1)).slice(1), [
    "플리앤드에서 승인하는 기기가 이 기기뿐이에요. 끊으면 새 기기를 정하고 모두 다시 승인을 받아야 해요",
    "플리앤드의 항목을 여는 키가 이 기기에만 있어요. 끊으면 이 회사의 항목을 아무도 열 수 없어요",
    "이 기기에서 연결한 Mac의 명령도 함께 끊겨요",
  ]);
  assert.deepEqual(await d2.questionBeforeTheEndOf(d1), [
    "사무실 PC의 연결을 끊을까요? 끊으면 되돌릴 수 없어요",
    "플리앤드에서 승인하는 기기가 사무실 PC뿐이에요. 끊으면 새 기기를 정하고 모두 다시 승인을 받아야 해요",
    "플리앤드의 항목을 여는 키가 사무실 PC에만 있어요. 끊으면 이 회사의 항목을 아무도 열 수 없어요",
    "사무실 PC에서 연결한 Mac의 명령도 함께 끊겨요",
  ]);
});

test("a page without a host and without an asking device lists no Mac and offers nothing", async () => {
  const { device } = await deviceOnAMac();
  device.mac = null;

  assert.deepEqual(macsIn((await openedPageOf(device)).list), {
    kind: "listed",
    rows: [],
    offersToConnect: false,
  });
});
