import assert from "node:assert/strict";
import { test } from "node:test";

import { messages } from "chrome-vault/src/account-words";
import { base64UrlOf } from "chrome-vault/src/base64url";
import { passkeyDomainOfThisDevice } from "chrome-vault/src/passkey-domain";
import {
  thePasskeyHasToStay,
  thePasskeyIsAdded,
  thePasskeyIsRemoved,
  thePasskeyIsRemovedHereAlone,
} from "chrome-vault/src/passkey-words";
import { cardOfThePasskeysOf } from "chrome-vault/src/passkeys";
import { z } from "chrome-vault/src/schemas";
import { nameOfTheLeftPasskeysOf } from "chrome-vault/src/store";
import {
  withoutPasskey,
  withoutTheMasterPassword,
} from "chrome-vault/src/vault";
import type { PasskeySlot } from "chrome-vault/src/vault";
import {
  DeviceOfTheTests,
  addressOfTheTests,
  addressStep,
  answeredAfterActingWith,
  answeredWith,
  bodyOf,
  codeGivenOn,
  codeStep,
  endEachDeviceOn,
  keyToKeep,
  linesOf,
  listOfDevices,
  lost,
  lostAfterActing,
  serverStep,
  stepOfTheConnectionKey,
  withTheMailedCode,
} from "chrome-vault/test/account-pages";
import {
  CredentialOfTheTests,
  bytesOf,
  domainOfTheTests,
} from "chrome-vault/test/authenticators";
import {
  statesOfAConnection,
  takeTheServerOutOfTheConnection,
} from "chrome-vault/test/connections-of-an-earlier-version";
import {
  bytesAskedAs,
  secondAddressOfTheTests,
  serverOfTheTests,
} from "chrome-vault/test/fake-server";
import type { AskedOfTheFake, Plan } from "chrome-vault/test/fake-server";
import { wrappingOpenedByNode } from "chrome-vault/test/opened-by-node";
import {
  assertAnAskFor,
  openDevice,
  slotsOf,
} from "chrome-vault/test/passkey-pages";
import type { DeviceWithPasskeys } from "chrome-vault/test/passkey-pages";
import { kindOf } from "code-checks/values/kind";
import type { Kind } from "code-checks/values/kind";
import { count } from "code-checks/values/sets";

const leaving = "POST /api/keys/passkeys";
const reading = "GET /api/keys";
const takingAway = "DELETE /api/keys/passkeys/*";
const domainOfAnotherServer = "passkeys.other.example";
const nameOfTheWrapping = "pleand-vault/account/passkey/v1";

const leftIn = z.strictObject({
  credential: z.string(),
  rpId: z.string(),
  salt: z.string(),
  wrappedKey: z.string(),
});

const wrappingLeftBy = (asked: AskedOfTheFake | undefined) =>
  leftIn.parse(JSON.parse(bodyOf(asked)));

const countOfRequests = kindOf(["countOfRequests"], count);

type CountOfRequests = Kind<typeof countOfRequests>;

const countOfPasskeys = kindOf(["countOfPasskeys"], count);

type CountOfPasskeys = Kind<typeof countOfPasskeys>;

const timesLeft = ({ fake }: DeviceWithPasskeys) =>
  fake.askedOf(leaving).length;

const timesTakenAway = ({ fake }: DeviceWithPasskeys) =>
  linesOf(fake.asked).filter((line) => line.startsWith(takingAway.slice(0, -1)))
    .length;

const credentialsOnTheAccountOf = ({ fake }: DeviceWithPasskeys) =>
  fake
    .personOf(addressOfTheTests)
    .wrappings.filter(({ kind }) => kind === "passkey")
    .map(({ credential }) => credential);

const urlFormOf = ({ credential }: PasskeySlot) =>
  base64UrlOf(bytesOf(credential));

const storedAsLeftOn = (device: DeviceWithPasskeys) =>
  device.local.data.get(nameOfTheLeftPasskeysOf(device.file.id));

function holderOf({ pages }: DeviceWithPasskeys) {
  assert.ok(pages.holder.kind === "open");
  return pages.holder;
}

async function connect(device: DeviceWithPasskeys) {
  const { page, screen } = await codeGivenOn(device.pages);
  const shown = keyToKeep(screen);
  listOfDevices(await page.confirmKept(shown, true));
  return shown.key;
}

async function connectedDevice() {
  const device = await openDevice();
  const key = await connect(device);
  return { device, key };
}

async function addedOn(device: DeviceWithPasskeys) {
  assert.deepEqual(await device.add(), {
    isAdded: true,
    sentences: [thePasskeyIsAdded],
  });
  const slot = slotsOf(device).at(-1);
  assert.ok(slot);
  return slot;
}

async function openedOn(device: DeviceWithPasskeys) {
  await device.lock();
  assert.deepEqual(await device.openByAPasskey(), { isOpen: true });
  assert.equal(device.isOpen(), true);
}

async function deviceWithAPasskeyFromBefore() {
  const device = await openDevice();
  const slot = await device.hold(new CredentialOfTheTests());
  const key = await connect(device);
  return { device, slot, key };
}

async function endTheConnectionOf(device: DeviceWithPasskeys) {
  endEachDeviceOn(device.fake, addressOfTheTests);
  assert.deepEqual(await device.pages.page().load(), { kind: "ended" });
}

test("a passkey that is added leaves one signed wrapping of the key of the account, which opens, by Node, with the output for the account salt and not with that for the slot", async () => {
  const { device } = await connectedDevice();
  const from = device.fake.asked.length;
  const slot = await addedOn(device);
  const asked = device.fake.asked.slice(from);
  const left = wrappingLeftBy(asked[0]);
  const credential = device.authenticator.last();
  const wrapping = {
    salt: bytesAskedAs(left.salt),
    wrappedKey: bytesAskedAs(left.wrappedKey),
  };
  const openedWith = (salt: string) =>
    wrappingOpenedByNode(
      wrapping,
      nameOfTheWrapping,
      credential.output(bytesOf(salt)),
    );

  assert.deepEqual(linesOf(asked), [leaving]);
  assert.equal(asked[0]?.headers.has("vault-signature"), true);
  assert.equal(left.credential, urlFormOf(slot));
  assert.equal(left.rpId, slot.rpId);
  assert.deepEqual(wrapping.salt, bytesOf(slot.accountSalt));
  assert.equal(wrapping.wrappedKey[0], 1);
  assert.equal(wrapping.wrappedKey.length, 1 + 12 + 32 + 16);
  assert.deepEqual(
    openedWith(slot.accountSalt),
    await device.pages.keyOfTheAccount(),
  );
  assert.throws(() => openedWith(slot.salt));
});

test("a slot that could not be written leaves no wrapping", async () => {
  const { device } = await connectedDevice();
  device.refusesWrites = true;

  assert.equal((await device.add()).isAdded, false);
  assert.equal(timesLeft(device), 0);
});

test("the outputs of the one ask after a creation without outputs open both the slot and the wrapping", async () => {
  const { device } = await connectedDevice();
  device.authenticator.outputsAtTheCreation = "none";
  const slot = await addedOn(device);
  const left = wrappingLeftBy(device.fake.askedOf(leaving)[0]);
  const credential = device.authenticator.last();

  assert.equal(device.authenticator.asks.length, 1);
  assert.deepEqual(await credential.opens(device.file), device.dek);
  assert.deepEqual(
    wrappingOpenedByNode(
      {
        salt: bytesAskedAs(left.salt),
        wrappedKey: bytesAskedAs(left.wrappedKey),
      },
      nameOfTheWrapping,
      credential.output(bytesOf(slot.accountSalt)),
    ),
    await device.pages.keyOfTheAccount(),
  );
});

test("a passkey that is added is asked once when the authenticator gives the output of the slot alone, and leaves nothing", async () => {
  const { device } = await connectedDevice();
  device.authenticator.outputsAtTheCreation = "none";
  device.authenticator.outputsAtTheAsk = "first";
  await addedOn(device);

  assert.equal(device.authenticator.asks.length, 1);
  assert.equal(timesLeft(device), 0);
});

for (const status of [201, 200] as const)
  test(`a wrapping that was answered with ${status} at the addition is not sent at an opening`, async () => {
    const { device } = await connectedDevice();
    device.fake.next(leaving, answeredAfterActingWith(status));
    await addedOn(device);
    await openedOn(device);

    assert.equal(timesLeft(device), 1);
  });

test("a passkey from before the connection leaves its wrapping at the first opening with the one ask of it, and nothing at the next", async () => {
  const { device, slot } = await deviceWithAPasskeyFromBefore();
  await openedOn(device);

  assert.equal(device.authenticator.asks.length, 1);
  assert.equal(timesLeft(device), 1);
  assert.equal(
    wrappingLeftBy(device.fake.askedOf(leaving)[0]).credential,
    urlFormOf(slot),
  );
  assert.deepEqual(credentialsOnTheAccountOf(device), [urlFormOf(slot)]);

  await openedOn(device);
  assert.equal(timesLeft(device), 1);
});

test("the vault is open while the request of an opening waits", async () => {
  const { device } = await deviceWithAPasskeyFromBefore();
  await device.lock();
  const held = device.pages.holdAt(leaving);
  const opening = await device.startToOpenByAPasskey();
  await held.arrived;

  assert.ok(opening.isOpen);
  assert.equal(device.isOpen(), true);
  assert.equal(storedAsLeftOn(device), undefined);
  held.release();
  await opening.leaving;
});

test("the passkey is added while the request of the addition waits", async () => {
  const { device } = await connectedDevice();
  const held = device.pages.holdAt(leaving);
  const adding = device.add();
  await held.arrived;

  assert.equal(slotsOf(device).length, 1);
  held.release();
  assert.equal((await adding).isAdded, true);
});

test("a passkey whose output does not open its slot leaves nothing", async () => {
  const { device, slot } = await deviceWithAPasskeyFromBefore();
  const other = await new CredentialOfTheTests().slotIn(
    device.file,
    device.dek,
  );
  device.put({
    ...device.file,
    passkeys: [{ ...slot, wrapped: other.wrapped }],
  });
  await device.lock();

  assert.equal((await device.openByAPasskey()).isOpen, false);
  assert.equal(timesLeft(device), 0);
});

test("a wrapping that the account had stays as it was, and is not sent again", async () => {
  const { device, slot } = await deviceWithAPasskeyFromBefore();
  const { wrappings } = device.fake.personOf(addressOfTheTests);
  const known = {
    id: "5d8f3a52-8f4e-4b1c-9d0c-0f6f4e1f7a11",
    kind: "passkey",
    credential: urlFormOf(slot),
    rpId: domainOfTheTests,
    salt: "AAAA",
    wrappedKey: "AQAA",
  };
  wrappings.push(known);
  await openedOn(device);
  await openedOn(device);

  assert.equal(timesLeft(device), 1);
  assert.deepEqual(
    wrappings.filter(({ kind }) => kind === "passkey"),
    [known],
  );
});

test("the storage keeps the identifier of a passkey that was left, and neither its salt nor its wrapped key", async () => {
  const { device } = await connectedDevice();
  const slot = await addedOn(device);
  const left = wrappingLeftBy(device.fake.askedOf(leaving)[0]);
  const stored = device.pages.textOfTheStorage();

  assert.deepEqual(storedAsLeftOn(device), [slot.credential]);
  for (const secret of [
    slot.salt,
    slot.accountSalt,
    left.salt,
    left.wrappedKey,
  ])
    assert.equal(stored.includes(secret), false);
});

test("a passkey that was taken out is no longer kept as left, and one that a backup brings back is sent at its next opening", async () => {
  const { device } = await connectedDevice();
  const slot = await addedOn(device);
  const backup = device.file;
  assert.equal((await device.remove(slot)).isDone, true);
  assert.deepEqual(storedAsLeftOn(device), []);
  device.put(backup);
  await openedOn(device);

  assert.equal(timesLeft(device), 2);
});

for (const [name, change] of Object.entries({
  "another page that takes the other passkey out": async (
    device: DeviceWithPasskeys,
    other: PasskeySlot,
  ) => device.put(withoutPasskey(device.file, other.credential)),
  "a vault that locks": (device: DeviceWithPasskeys) => device.lock(),
}))
  test(`a slot that stays because of ${name} after its wrapping was taken away is no longer kept as left, and is sent at its next opening`, async () => {
    const { device } = await connectedDevice();
    const other = await addedOn(device);
    const slot = await addedOn(device);
    device.put(withoutTheMasterPassword(device.file));
    device.pages.afterARequest = async ({ method }) => {
      if (method === "DELETE") await change(device, other);
    };
    assert.equal((await device.remove(slot)).isDone, false);

    assert.equal(timesTakenAway(device), 1);
    assert.equal(
      slotsOf(device).some(({ credential }) => credential === slot.credential),
      true,
    );
    assert.deepEqual(storedAsLeftOn(device), [other.credential]);

    device.put(withoutPasskey(device.file, other.credential));
    await openedOn(device);
    assert.equal(timesLeft(device), 3);
  });

for (const [name, end] of Object.entries({
  "ended itself": async ({ pages }: DeviceWithPasskeys) => {
    const page = pages.page();
    const list = listOfDevices(await page.load());
    const [row] = list.rows;
    assert.ok(row);
    return { page, screen: await page.endADevice(list, row) };
  },
  "was ended by another device": async (device: DeviceWithPasskeys) => {
    await endTheConnectionOf(device);
    const page = device.pages.page();
    return { page, screen: await page.reconnect() };
  },
}))
  test(`a device that ${name} keeps no passkey as left, and sends it again after it was connected again`, async () => {
    const { device, key } = await connectedDevice();
    await addedOn(device);
    const { page, screen } = await end(device);
    assert.equal(storedAsLeftOn(device), undefined);

    const address = addressStep(
      screen?.kind === "server" ? await page.findTheServer() : screen,
    );
    const step = await withTheMailedCode(
      device.pages,
      page,
      codeStep(await page.askForACode(address, addressOfTheTests)),
    );
    if (step?.kind === "connection-key")
      await page.giveTheConnectionKey(step, key);
    assert.equal((await device.pages.held()).state.kind, "connected");
    await openedOn(device);
    assert.equal(timesLeft(device), 2);
  });

async function letTheConnectionWait(device: DeviceWithPasskeys) {
  device.fake.next("POST /api/devices", lost);
  device.fake.next("POST /api/devices", lost);
  await codeGivenOn(device.pages);
  assert.equal((await device.pages.held()).state.kind, "waits");
}

async function connectAndEnd(device: DeviceWithPasskeys) {
  await connect(device);
  await endTheConnectionOf(device);
}

for (const [name, prepare] of Object.entries({
  waits: letTheConnectionWait,
  "is connected": connect,
  ended: connectAndEnd,
}))
  test(`a passkey that is added on a device whose connection ${name} is made for the domain of the server of that connection`, async () => {
    const device = await openDevice(
      serverOfTheTests({ passkeyDomain: domainOfAnotherServer }),
    );
    await prepare(device);

    assert.equal((await device.addForTheDomainOfTheConnection()).isAdded, true);
    assert.equal(
      device.authenticator.creations[0]?.rp.id,
      domainOfAnotherServer,
    );
    assert.deepEqual(
      slotsOf(device).map(({ rpId }) => rpId),
      [domainOfAnotherServer],
    );
  });

test("a device without a connection, one whose connection holds no server and one whose vault is locked have no passkey domain", async () => {
  const device = await openDevice();
  assert.equal(await passkeyDomainOfThisDevice(), null);

  await connect(device);
  assert.equal(await passkeyDomainOfThisDevice(), domainOfTheTests);
  await device.lock();
  assert.equal(await passkeyDomainOfThisDevice(), null);

  await device.open();
  await takeTheServerOutOfTheConnection(holderOf(device));
  assert.equal(await passkeyDomainOfThisDevice(), null);
});

test("a passkey opens the vault with the domain of its slot after its device ended itself and connected to a server with another domain", async () => {
  const { device } = await connectedDevice();
  const slot = await addedOn(device);
  const page = device.pages.page();
  const list = listOfDevices(await page.load());
  const [row] = list.rows;
  assert.ok(row);
  await page.endADevice(list, row);
  const atTheNextServer = new DeviceOfTheTests(
    serverOfTheTests({
      address: secondAddressOfTheTests,
      passkeyDomain: domainOfAnotherServer,
    }),
  );
  atTheNextServer.holder = holderOf(device);
  const next = await codeGivenOn(atTheNextServer);
  await next.page.confirmKept(keyToKeep(next.screen), true);
  assert.equal(await passkeyDomainOfThisDevice(), domainOfAnotherServer);

  await openedOn(device);
  assertAnAskFor(device.authenticator.asks[0], [slot]);
});

test("a passkey is asked for with the domain of its slot, and a new one is made for that of the connection, while the storages name another domain in clear", async () => {
  const { device } = await connectedDevice();
  const slot = await addedOn(device);
  const values = {
    "server.json": domainOfAnotherServer,
    passkeyDomain: domainOfAnotherServer,
  };
  await device.local.set(values);
  await device.session.set(values);

  assert.equal(await passkeyDomainOfThisDevice(), domainOfTheTests);
  await openedOn(device);
  assertAnAskFor(device.authenticator.asks[0], [slot]);
});

test("a vault that a passkey made shows its passkey as one that can be used after it was connected to the server that gave the domain, and the next passkey has that domain too", async () => {
  const device = await openDevice(
    serverOfTheTests({ passkeyDomain: domainOfAnotherServer }),
  );
  await device.hold(new CredentialOfTheTests(), domainOfAnotherServer);
  device.put(withoutTheMasterPassword(device.file));
  await connect(device);

  const card = cardOfThePasskeysOf(
    device.file,
    await passkeyDomainOfThisDevice(),
    new Date(),
  );
  assert.deepEqual(
    card?.rows.map(({ note }) => note),
    [null],
  );
  assert.equal(card?.offersANewOne, true);
  await device.addForTheDomainOfTheConnection();
  assert.deepEqual(
    slotsOf(device).map(({ rpId }) => rpId),
    [domainOfAnotherServer, domainOfAnotherServer],
  );
});

test("a passkey stays in the file and on the account while the connection names no server, and goes from both after its person gave the address", async () => {
  const { device } = await connectedDevice();
  const slot = await addedOn(device);
  await takeTheServerOutOfTheConnection(holderOf(device));
  const before = device.file;
  const from = device.fake.asked.length;

  assert.deepEqual(await device.remove(slot), {
    isDone: false,
    reason:
      "회사 서버 주소를 몰라서 지우지 못했어요. '회사 계정'에서 서버 주소를 넣은 뒤에 다시 지워 주세요",
  });
  assert.equal(device.questions, 1);
  assert.deepEqual(device.file, before);
  assert.deepEqual(device.fake.asked.slice(from), []);
  assert.deepEqual(credentialsOnTheAccountOf(device), [urlFormOf(slot)]);

  const page = device.pages.page();
  serverStep(await page.load());
  await page.findTheServer();
  listOfDevices(await page.connectToTheServer());
  assert.deepEqual(await device.remove(slot), {
    isDone: true,
    result: thePasskeyIsRemoved,
  });
  assert.deepEqual(slotsOf(device), []);
  assert.deepEqual(credentialsOnTheAccountOf(device), []);
});

for (const state of [statesOfAConnection.waits, statesOfAConnection.ended])
  test(`a passkey goes from the file without a request when the connection names no server and its state is ${state.kind}`, async () => {
    const { device } = await connectedDevice();
    const slot = await addedOn(device);
    await takeTheServerOutOfTheConnection(holderOf(device), state);
    const from = device.fake.asked.length;

    assert.equal((await device.remove(slot)).isDone, true);
    assert.deepEqual(slotsOf(device), []);
    assert.deepEqual(device.fake.asked.slice(from), []);
  });

test("a connected device asks for the keys of the account alone when a passkey is added, opens the vault and is taken out", async () => {
  const { device } = await connectedDevice();
  const from = device.fake.asked.length;
  const slot = await addedOn(device);
  await openedOn(device);
  assert.equal((await device.remove(slot)).isDone, true);

  const paths = device.fake.asked.slice(from).map(({ path }) => path);
  assert.ok(paths.length > 0);
  assert.deepEqual(
    paths.filter((path) => !/^\/api\/keys(?:\/|$)/u.test(path)),
    [],
  );
});

test("a device whose connection names no server sends nothing when a passkey opens its vault and takes the master password out", async () => {
  const { device } = await deviceWithAPasskeyFromBefore();
  await takeTheServerOutOfTheConnection(holderOf(device));
  const from = device.fake.asked.length;
  await openedOn(device);
  assert.equal((await device.removeTheMasterPassword()).isDone, true);

  assert.deepEqual(device.fake.asked.slice(from), []);
});

for (const [name, prepare] of Object.entries({
  "has no connection": async () => undefined,
  "has a connection that waits": letTheConnectionWait,
  "has a connection that ended": connectAndEnd,
}))
  test(`a device that ${name} asks the server nothing when a passkey is added, opens the vault, takes the master password out and is taken out`, async () => {
    const device = await openDevice();
    await prepare(device);
    const from = device.fake.asked.length;
    const first = await addedOn(device);
    await openedOn(device);
    assert.equal((await device.removeTheMasterPassword()).isDone, true);
    await addedOn(device);
    assert.deepEqual(await device.remove(first), {
      isDone: true,
      result: thePasskeyIsRemoved,
    });

    assert.deepEqual(linesOf(device.fake.asked.slice(from)), []);
  });

for (const [name, plan] of Object.entries({
  "is answered 503": answeredWith(503),
  "gets no answer": lost,
}))
  test(`a wrapping whose request ${name} at the addition leaves the slot in the file and is sent once`, async () => {
    const { device } = await connectedDevice();
    device.fake.next(leaving, plan);
    const slot = await addedOn(device);

    assert.deepEqual(slotsOf(device), [slot]);
    assert.equal(timesLeft(device), 1);
    assert.equal(storedAsLeftOn(device), undefined);
  });

test("a wrapping is sent at each opening until the server takes it", async () => {
  const { device } = await deviceWithAPasskeyFromBefore();
  const times = new Array<CountOfRequests>();
  for (const plan of [
    answeredWith(404),
    answeredWith(409),
    answeredWith(500),
    answeredAfterActingWith(201),
  ]) {
    device.fake.next(leaving, plan);
    await openedOn(device);
    times.push(countOfRequests.of(timesLeft(device)));
  }
  await openedOn(device);

  assert.deepEqual([...times, timesLeft(device)], [1, 2, 3, 4, 4]);
});

test("a wrapping whose answer was lost is sent once more, and the account holds it once", async () => {
  const { device, slot } = await deviceWithAPasskeyFromBefore();
  device.fake.next(leaving, lostAfterActing);
  await openedOn(device);
  await openedOn(device);
  await openedOn(device);

  assert.equal(timesLeft(device), 2);
  assert.deepEqual(credentialsOnTheAccountOf(device), [urlFormOf(slot)]);
});

test("a device that was ended elsewhere opens its vault with a passkey that it did not leave, and its page shows the end without a request", async () => {
  const { device } = await deviceWithAPasskeyFromBefore();
  endEachDeviceOn(device.fake, addressOfTheTests);
  await openedOn(device);
  const from = device.fake.asked.length;

  assert.deepEqual(await device.pages.page().load(), { kind: "ended" });
  assert.equal(device.fake.asked.length, from);
});

test("a passkey that is taken out takes its own wrapping from the account before the file is written", async () => {
  const { device } = await connectedDevice();
  const slot = await addedOn(device);
  const other = await addedOn(device);
  const from = device.fake.asked.length;
  const wrapping = device.fake
    .personOf(addressOfTheTests)
    .wrappings.find(({ credential }) => credential === urlFormOf(slot));
  const slotsAtTheDelete = new Array<CountOfPasskeys>();
  device.pages.afterARequest = async ({ method }) => {
    if (method === "DELETE")
      slotsAtTheDelete.push(countOfPasskeys.of(slotsOf(device).length));
  };

  assert.deepEqual(await device.remove(slot), {
    isDone: true,
    result: thePasskeyIsRemoved,
  });
  assert.deepEqual(linesOf(device.fake.asked.slice(from)), [
    reading,
    `DELETE /api/keys/passkeys/${wrapping?.id}`,
  ]);
  assert.deepEqual(slotsAtTheDelete, [2]);
  assert.deepEqual(credentialsOnTheAccountOf(device), [urlFormOf(other)]);
  assert.deepEqual(slotsOf(device), [other]);
});

test("a passkey that is taken out while the request of its addition waits leaves no wrapping on the account", async () => {
  const { device } = await connectedDevice();
  const held = device.pages.holdAt(leaving);
  const adding = device.add();
  await held.arrived;
  const [slot] = slotsOf(device);
  assert.ok(slot);

  const removing = device.remove(slot);
  await new Promise((resolve) => setTimeout(resolve, 50));
  held.release();

  assert.equal((await adding).isAdded, true);
  assert.equal((await removing).isDone, true);
  assert.deepEqual(credentialsOnTheAccountOf(device), []);
  assert.deepEqual(slotsOf(device), []);
});

test("a passkey without a wrapping is taken out of the file without a request to take one away", async () => {
  const { device, slot } = await deviceWithAPasskeyFromBefore();

  assert.equal((await device.remove(slot)).isDone, true);
  assert.equal(timesTakenAway(device), 0);
  assert.deepEqual(slotsOf(device), []);
});

const refusalsOfARemoval = [
  [reading, answeredWith(503), messages.away],
  [reading, lost, messages.away],
  [takingAway, answeredWith(503), messages.away],
  [takingAway, lost, messages.away],
  [reading, answeredWith(500), messages.fault],
  [takingAway, answeredWith(404), messages.fault],
  [takingAway, answeredWith(500), messages.fault],
] as const satisfies [string, Plan, string][];

for (const [line, plan, sentence] of refusalsOfARemoval)
  test(`a passkey stays when ${line} ${plan.kind === "lost" ? "gets no answer" : `is answered ${plan.status}`}`, async () => {
    const { device } = await connectedDevice();
    const slot = await addedOn(device);
    device.fake.next(line, plan);

    assert.deepEqual(await device.remove(slot), {
      isDone: false,
      reason: sentence,
    });
    assert.deepEqual(slotsOf(device), [slot]);
    assert.deepEqual(storedAsLeftOn(device), [slot.credential]);
  });

test("the second of two pages that each take one of the last two passkeys out keeps its passkey in the file and on the account", async () => {
  const { device } = await connectedDevice();
  const first = await addedOn(device);
  const second = await addedOn(device);
  device.put(withoutTheMasterPassword(device.file));
  device.answerToTheQuestion = async () => {
    device.answerToTheQuestion = async () => true;
    assert.equal((await device.remove(first)).isDone, true);
    return true;
  };

  assert.deepEqual(await device.remove(second), {
    isDone: false,
    reason: thePasskeyHasToStay,
  });
  assert.equal(timesTakenAway(device), 1);
  assert.deepEqual(slotsOf(device), [second]);
  assert.deepEqual(credentialsOnTheAccountOf(device), [urlFormOf(second)]);
});

test("a passkey that another page takes out during the read of the keys is not taken from the account when the other one has to stay", async () => {
  const { device } = await connectedDevice();
  const other = await addedOn(device);
  const slot = await addedOn(device);
  device.put(withoutTheMasterPassword(device.file));
  device.pages.afterARequest = async ({ method }) => {
    if (method === "GET")
      device.put(withoutPasskey(device.file, other.credential));
  };

  assert.deepEqual(await device.remove(slot), {
    isDone: false,
    reason: thePasskeyHasToStay,
  });
  assert.equal(timesTakenAway(device), 0);
  assert.deepEqual(slotsOf(device), [slot]);
});

test("a wrapping that another device took away meanwhile lets the passkey out of the file", async () => {
  const { device } = await connectedDevice();
  const slot = await addedOn(device);
  device.pages.afterARequest = async ({ method }) => {
    if (method === "GET")
      device.fake.personOf(addressOfTheTests).wrappings.length = 0;
  };

  assert.deepEqual(await device.remove(slot), {
    isDone: true,
    result: thePasskeyIsRemoved,
  });
  assert.equal(timesTakenAway(device), 1);
  assert.deepEqual(slotsOf(device), []);
});

for (const line of [reading, takingAway])
  test(`a device that learns at ${line} that it was ended takes the passkey out of its file alone`, async () => {
    const { device } = await connectedDevice();
    const slot = await addedOn(device);
    device.pages.beforeARequest = async ({ method }) => {
      if (line.startsWith(method))
        endEachDeviceOn(device.fake, addressOfTheTests);
    };

    assert.deepEqual(await device.remove(slot), {
      isDone: true,
      result: thePasskeyIsRemovedHereAlone,
    });
    assert.deepEqual(slotsOf(device), []);
    assert.deepEqual(credentialsOnTheAccountOf(device), [urlFormOf(slot)]);
    assert.equal(storedAsLeftOn(device), undefined);
    assert.equal((await device.pages.held()).state.kind, "ended");
  });

test("a passkey from before the connection connects a further device after its first opening", async () => {
  const { device } = await deviceWithAPasskeyFromBefore();
  await openedOn(device);
  const further = new DeviceOfTheTests(device.fake);
  further.authenticator.credentials.push(device.authenticator.last());
  const { page, screen } = await codeGivenOn(further);

  listOfDevices(
    await page.connectByAPasskey(stepOfTheConnectionKey(screen), ""),
  );
});
