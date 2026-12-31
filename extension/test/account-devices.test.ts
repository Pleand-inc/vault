import assert from "node:assert/strict";
import { test } from "node:test";

import type { DevicesScreen, Row } from "chrome-vault/src/account";
import { keyOfAWrapping } from "chrome-vault/src/account-keys";
import {
  messages,
  questionOfTheEndOfTheLastDevice,
  questionOfTheEndOfThisDevice,
} from "chrome-vault/src/account-words";
import { base64UrlOf } from "chrome-vault/src/base64url";
import {
  connectionOf,
  nameOfTheConnectionOf,
} from "chrome-vault/src/connection";
import {
  bytesToB64,
  parseRecoveryKey,
  randomBytes,
} from "chrome-vault/src/crypto";
import { bytesStoredAs } from "chrome-vault/src/device-keys";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import {
  changePassword,
  createVault,
  unlockWithPassword,
} from "chrome-vault/src/vault";
import { nameOfTheWordsOfTheShopsOf } from "chrome-vault/src/words-of-the-shops";
import {
  DeviceOfTheTests,
  addressOfTheTests,
  addressStep,
  answeredAfterActingWith,
  answeredWith,
  atTheCode,
  codeGivenOn,
  codeStep,
  emptyStepOfTheServer,
  endEachDeviceOn,
  firstDeviceOf,
  furtherDeviceOf,
  keptFirstDeviceOf,
  keyToKeep,
  linesOf,
  listOfDevices,
  lost,
  lostAfterActing,
  stepOfTheConnectionKey,
  withTheMailedCode,
  wrappingIn,
} from "chrome-vault/test/account-pages";
import { bytesAskedAs, serverOfTheTests } from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

const puts = (fake: ServerOfTheTests) => fake.askedOf("PUT /api/keys/recovery");

const wrappingOn = (fake: ServerOfTheTests) => {
  const wrapping = fake.personOf(addressOfTheTests).wrappings[0];
  assert.ok(wrapping);
  return wrapping;
};

async function opensTheWrappingOn(fake: ServerOfTheTests, key: string) {
  const connectionKey = parseRecoveryKey(key);
  assert.ok(connectionKey);
  const wrapping = wrappingOn(fake);
  return keyOfAWrapping(
    {
      salt: bytesAskedAs(wrapping.salt),
      wrappedKey: bytesAskedAs(wrapping.wrappedKey),
    },
    "recovery",
    connectionKey,
  );
}

const rowOf = (rows: Row[], isThisDevice: boolean) => {
  const row = rows.find((each) => each.isThisDevice === isThisDevice);
  assert.ok(row);
  return row;
};

test("a first device draws its connection key, signed, as soon as the server took it, and the wrapping opens to the key of the account", async () => {
  const fake = serverOfTheTests();
  const { device, shown } = await firstDeviceOf(fake);
  const put = wrappingIn(puts(fake)[0]);

  assert.deepEqual(linesOf(fake.asked).slice(3), [
    "POST /api/devices",
    "GET /api/keys",
    "PUT /api/keys/recovery",
  ]);
  assert.equal(fake.asked[4]?.headers.has("vault-signature"), true);
  assert.equal(fake.asked[5]?.headers.has("vault-signature"), true);
  assert.match(shown.key, /^([0-9A-Z]{4}-){7}[0-9A-Z]{4}$/u);
  assert.equal(put.replaces, null);
  assert.equal(bytesAskedAs(put.salt).length, 16);
  assert.equal(bytesAskedAs(put.wrappedKey)[0], 1);
  assert.deepEqual(
    await opensTheWrappingOn(fake, shown.key),
    await device.keyOfTheAccount(),
  );
});

test("a new connection key replaces the wrapping that the device read, with another salt, and the old key opens nothing", async () => {
  const fake = serverOfTheTests();
  const { device, page, key } = await keptFirstDeviceOf(fake);
  const before = wrappingOn(fake);
  const shown = keyToKeep(await page.drawANewConnectionKey());
  const put = wrappingIn(puts(fake)[1]);

  assert.equal(put.replaces, before.id);
  assert.notEqual(put.salt, before.salt);
  assert.equal(await opensTheWrappingOn(fake, key), null);
  assert.deepEqual(
    await opensTheWrappingOn(fake, shown.key),
    await device.keyOfTheAccount(),
  );
  listOfDevices((await furtherDeviceOf(fake, shown.key)).list);
});

test("a new connection key of an account that had no wrapping replaces nothing and connects a further device", async () => {
  const fake = serverOfTheTests();
  const { page } = await keptFirstDeviceOf(fake);
  fake.personOf(addressOfTheTests).wrappings.length = 0;
  const shown = keyToKeep(await page.drawANewConnectionKey());

  assert.equal(wrappingIn(puts(fake)[1]).replaces, null);
  assert.equal((await furtherDeviceOf(fake, shown.key)).list.rows.length, 2);
});

test("the connection key is in no storage of a device that showed it and kept it", async () => {
  const fake = serverOfTheTests();
  const { device, key } = await keptFirstDeviceOf(fake);
  const connectionKey = parseRecoveryKey(key);
  assert.ok(connectionKey);
  const held = JSON.stringify(await device.held());

  for (const text of [device.textOfTheStorage(), held])
    for (const secret of [
      key,
      base64UrlOf(connectionKey),
      bytesToB64(connectionKey),
    ])
      assert.equal(text.includes(secret), false);
});

for (const [name, plan] of [
  ["gets no answer", lostAfterActing],
  ["is answered 503", answeredAfterActingWith(503)],
] as const)
  test(`a wrapping whose request ${name} is not shown, and the device draws once more from the reading of the keys on`, async () => {
    const fake = serverOfTheTests();
    fake.next("PUT /api/keys/recovery", plan);
    const { device, shown } = await firstDeviceOf(fake);
    const [first, second] = puts(fake).map((asked) => wrappingIn(asked));

    assert.ok(first && second);
    assert.equal(puts(fake).length, 2);
    assert.equal(fake.askedOf("GET /api/keys").length, 3);
    assert.equal(first.replaces, null);
    assert.equal(second.replaces !== null, true);
    assert.notEqual(second.salt, first.salt);
    assert.deepEqual(
      await opensTheWrappingOn(fake, shown.key),
      await device.keyOfTheAccount(),
    );
  });

test("of two devices that draw at once, the one that the server refuses shows no key, and the key of the other opens the wrapping", async () => {
  const fake = serverOfTheTests();
  const one = await keptFirstDeviceOf(fake);
  const other = await furtherDeviceOf(fake, one.key);
  const heldOne = one.device.holdAt("PUT /api/keys/recovery");
  const first = one.page.drawANewConnectionKey();
  await heldOne.arrived;
  const heldOther = other.device.holdAt("PUT /api/keys/recovery");
  const second = other.page.drawANewConnectionKey();
  await heldOther.arrived;
  heldOne.release();
  const shown = keyToKeep(await first);
  heldOther.release();
  const refused = listOfDevices(await second);

  assert.deepEqual(refused.message, {
    at: "step",
    text: messages.anotherDeviceDrewAKey,
  });
  assert.equal(puts(fake).length, 3);
  assert.deepEqual(
    await opensTheWrappingOn(fake, shown.key),
    await one.device.keyOfTheAccount(),
  );
});

test("a second wrapping that the server does not answer either is told as a moment to wait, with no key and no third request", async () => {
  const fake = serverOfTheTests();
  const { page } = await keptFirstDeviceOf(fake);
  fake.next("PUT /api/keys/recovery", answeredWith(503));
  fake.next("PUT /api/keys/recovery", answeredWith(503));
  const list = listOfDevices(await page.drawANewConnectionKey());

  assert.deepEqual(list.message, { at: "step", text: messages.away });
  assert.equal(puts(fake).length, 3);
  assert.equal(list.keyIsNotKept, true);
});

test("a reading of the keys that fails draws nothing and is not tried again", async () => {
  const fake = serverOfTheTests();
  const { page } = await keptFirstDeviceOf(fake);
  const read = fake.askedOf("GET /api/keys").length;
  fake.next("GET /api/keys", lost);
  const list = listOfDevices(await page.drawANewConnectionKey());

  assert.deepEqual(list.message, { at: "step", text: messages.away });
  assert.equal(puts(fake).length, 1);
  assert.equal(fake.askedOf("GET /api/keys").length, read + 2);
});

test("the press that ends the screen of a connection key does nothing before the person says that the key is kept", async () => {
  const fake = serverOfTheTests();
  const { device, page, shown } = await firstDeviceOf(fake);
  const asked = fake.asked.length;

  assert.deepEqual(await page.confirmKept(shown, false), {
    ...shown,
    message: { at: "field", text: messages.keepTheKeyFirst },
  });
  assert.equal(fake.asked.length, asked);
  assert.deepEqual((await device.held()).keyNotKept, {
    wrapping: wrappingOn(fake).id,
  });

  const list = listOfDevices(await page.confirmKept(shown, true));
  assert.equal(list.keyIsNotKept, false);
  assert.equal(JSON.stringify(list).includes(shown.key), false);
  assert.equal((await device.held()).keyNotKept, null);
  assert.equal(listOfDevices(await device.page().load()).keyIsNotKept, false);
});

test("a page that was closed while it showed a connection key says that the key is not kept, and shows no key", async () => {
  const fake = serverOfTheTests();
  const { device, shown } = await firstDeviceOf(fake);
  const list = listOfDevices(await device.page().load());

  assert.equal(list.keyIsNotKept, true);
  assert.equal(JSON.stringify(list).includes(shown.key), false);
});

test("a first device that the server took and that put no wrapping says that the key is not kept", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  fake.next("GET /api/keys", answeredWith(200, { keys: [], hasProof: false }));
  fake.next("GET /api/keys", lost);
  listOfDevices((await codeGivenOn(device)).screen);

  assert.equal(puts(fake).length, 0);
  assert.equal(listOfDevices(await device.page().load()).keyIsNotKept, true);
});

test("a device whose two wrappings got no answer says that the key is not kept, although the server holds one", async () => {
  const fake = serverOfTheTests();
  fake.next("PUT /api/keys/recovery", lost);
  fake.next("PUT /api/keys/recovery", lostAfterActing);
  const device = new DeviceOfTheTests(fake);
  const screen = listOfDevices((await codeGivenOn(device)).screen);

  assert.equal(fake.personOf(addressOfTheTests).wrappings.length, 1);
  assert.deepEqual((await device.held()).keyNotKept, { wrapping: null });
  assert.equal(screen.keyIsNotKept, true);
  assert.equal(listOfDevices(await device.page().load()).keyIsNotKept, true);
});

test("a device takes its record of a key that is not kept away when another device drew a key since", async () => {
  const fake = serverOfTheTests();
  const one = await firstDeviceOf(fake);
  const other = await furtherDeviceOf(fake, one.shown.key);
  keyToKeep(await other.page.drawANewConnectionKey());
  const list = listOfDevices(await one.device.page().load());

  assert.equal(list.keyIsNotKept, false);
  assert.equal((await one.device.held()).keyNotKept, null);
});

test("a further device is connected by the connection key in lower case with spaces, with the proof that the first device set", async () => {
  const fake = serverOfTheTests();
  const { device, key } = await keptFirstDeviceOf(fake);
  const further = await furtherDeviceOf(
    fake,
    key.toLowerCase().replaceAll("-", " "),
  );

  assert.deepEqual(
    await further.device.keyOfTheAccount(),
    await device.keyOfTheAccount(),
  );
  assert.equal((await further.device.held()).gotTheKeyBy, "opening");
  assert.equal(further.list.rows.length, 2);
});

test("a typed key that is no connection key sends nothing and is told at the field", async () => {
  const fake = serverOfTheTests();
  const { key } = await keptFirstDeviceOf(fake);
  const { page, screen } = await codeGivenOn(new DeviceOfTheTests(fake));
  const step = stepOfTheConnectionKey(screen);
  const asked = fake.asked.length;

  for (const typed of [key.slice(0, 34), ""])
    assert.deepEqual(await page.giveTheConnectionKey(step, typed), {
      ...step,
      typed,
      message: { at: "field", text: messages.wrongConnectionKey },
    });
  assert.equal(fake.asked.length, asked);
});

test("the connection key of another account adds no device and is told at the field", async () => {
  const fake = serverOfTheTests();
  await keptFirstDeviceOf(fake);
  const stranger = new DeviceOfTheTests(fake);
  stranger.address = "other@company.example";
  const keyOfAnother = keyToKeep((await codeGivenOn(stranger)).screen).key;
  const further = new DeviceOfTheTests(fake);
  const { page, screen } = await codeGivenOn(further);
  const added = fake.askedOf("POST /api/devices").length;

  assert.deepEqual(
    stepOfTheConnectionKey(
      await page.giveTheConnectionKey(
        stepOfTheConnectionKey(screen),
        keyOfAnother,
      ),
    ).message,
    { at: "field", text: messages.wrongConnectionKey },
  );
  assert.equal(fake.askedOf("POST /api/devices").length, added);
  assert.equal(await further.connection(), null);
});

test("a connection key that was replaced while the step was open adds no device, since the keys are read again at the press", async () => {
  const fake = serverOfTheTests();
  const one = await keptFirstDeviceOf(fake);
  const further = new DeviceOfTheTests(fake);
  const { page, screen } = await codeGivenOn(further);
  keyToKeep(await one.page.drawANewConnectionKey());
  const added = fake.askedOf("POST /api/devices").length;
  const read = fake.askedOf("GET /api/keys").length;

  assert.deepEqual(
    stepOfTheConnectionKey(
      await page.giveTheConnectionKey(stepOfTheConnectionKey(screen), one.key),
    ).message,
    { at: "field", text: messages.wrongConnectionKey },
  );
  assert.equal(fake.askedOf("GET /api/keys").length, read + 1);
  assert.equal(fake.askedOf("POST /api/devices").length, added);
});

test("a device that another device ended keeps its connection, says that it ended, and signs nothing more", async () => {
  const fake = serverOfTheTests();
  const one = await keptFirstDeviceOf(fake);
  const other = await furtherDeviceOf(fake, one.key);
  const keyOfTheAccount = await one.device.keyOfTheAccount();
  const ended = listOfDevices(
    await other.page.endADevice(other.list, rowOf(other.list.rows, false)),
  );

  assert.equal(ended.rows.length, 1);
  assert.deepEqual(await one.device.page().load(), { kind: "ended" });
  assert.equal((await one.device.held()).state.kind, "ended");
  assert.deepEqual(await one.device.keyOfTheAccount(), keyOfTheAccount);
  const asked = fake.asked.length;
  const page = one.device.page();
  assert.deepEqual(await page.load(), { kind: "ended" });
  assert.equal(addressStep(await page.reconnect()).fixed, addressOfTheTests);
  assert.equal(fake.asked.length, asked);
});

test("the connection is one ciphertext under the name of its vault, and the storage holds neither the key of the account nor a private key nor a value of its server", async () => {
  const fake = serverOfTheTests();
  const { device } = await keptFirstDeviceOf(fake);
  const held = await device.held();
  const secrets = [
    held.keyOfTheAccount,
    held.keyPairs.signature.privateKey,
    held.keyPairs.encryption.privateKey,
  ].flatMap((secret) => [secret, bytesToB64(bytesStoredAs(secret))]);
  const { address, name, passkeyDomain } = fake.settings;
  assert.deepEqual(held.server, { address, name, passkeyDomain });

  assert.deepEqual(
    [...device.storage.data.keys()],
    [nameOfTheConnectionOf("vault-1")],
  );
  assert.deepEqual(
    [...secrets, address, name, passkeyDomain].filter((value) =>
      device.textOfTheStorage().includes(value),
    ),
    [],
  );
});

test("a stored connection opens neither with the identifier of another vault nor with another key of a file", async () => {
  const fake = serverOfTheTests();
  const { device } = await keptFirstDeviceOf(fake);
  const holder = device.holder;
  assert.ok(holder.kind === "open");
  const stored = device.storage.data.get(nameOfTheConnectionOf("vault-1"));
  device.storage.data.set(nameOfTheConnectionOf("vault-2"), stored);

  assert.equal(await connectionOf({ ...holder, vault: "vault-2" }), null);
  assert.equal(
    await connectionOf({
      ...holder,
      keyOfTheFile: randomBytes(countOfBytes.of(32)),
    }),
    null,
  );
  assert.equal((await connectionOf(holder))?.address, addressOfTheTests);
});

test("a stored value that is no connection counts as none", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  device.storage.data.set(nameOfTheConnectionOf("vault-1"), { box: 7 });

  assert.deepEqual(await device.page().load(), emptyStepOfTheServer);
});

test("a device is connected as before after the master password of its vault changed", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  const made = await createVault("a long master password");
  device.holder = {
    kind: "open",
    keyOfTheFile: made.dek,
    vault: made.vault.id,
    storage: device.storage,
  };
  keyToKeep((await codeGivenOn(device)).screen);
  const changed = await changePassword(
    made.vault,
    made.dek,
    "another master password",
  );
  device.holder = {
    kind: "open",
    keyOfTheFile: await unlockWithPassword(changed, "another master password"),
    vault: changed.id,
    storage: device.storage,
  };

  assert.equal(listOfDevices(await device.page().load()).rows.length, 1);
});

test("each vault of a device has a connection of its own", async () => {
  const fake = serverOfTheTests();
  const { device } = await keptFirstDeviceOf(fake);
  const first = device.holder;
  const firstDevice = await device.held();
  device.holder = device.vault("vault-2");
  device.address = "other@company.example";

  assert.deepEqual(await device.page().load(), emptyStepOfTheServer);
  keyToKeep((await codeGivenOn(device)).screen);
  device.holder = first;
  const list = listOfDevices(await device.page().load());

  assert.ok(firstDevice.state.kind === "connected");
  assert.deepEqual(
    list.rows.map((row) => row.id),
    [firstDevice.state.device],
  );
  assert.equal(device.storage.data.size, 2);
});

test("the page asks for nothing while the vault is locked or missing", async () => {
  const fake = serverOfTheTests();
  const { device } = await keptFirstDeviceOf(fake);
  const asked = fake.asked.length;
  device.holder = { kind: "locked" };

  assert.deepEqual(await device.page().load(), { kind: "locked" });
  device.holder = { kind: "none" };
  assert.deepEqual(await device.page().load(), { kind: "no-vault" });
  assert.equal(fake.asked.length, asked);
});

test("a vault that locks while the page is open stops each press before its request", async () => {
  const fake = serverOfTheTests();
  const connected = await firstDeviceOf(fake);
  const fresh = new DeviceOfTheTests(fake);
  const page = fresh.page();
  const start = await page.atTheAddress();
  const step = await atTheCode(page, "other@company.example");
  const further = new DeviceOfTheTests(fake);
  const atTheKey = await codeGivenOn(further);
  const other = await furtherDeviceOf(fake, connected.shown.key);
  const asked = fake.asked.length;
  fresh.holder = { kind: "locked" };
  further.holder = { kind: "locked" };
  other.device.holder = { kind: "locked" };
  connected.device.holder = { kind: "locked" };

  assert.deepEqual(await page.askForACode(start, "other@company.example"), {
    kind: "locked",
  });
  assert.deepEqual(await page.giveTheCode(step, "123456"), { kind: "locked" });
  assert.deepEqual(
    await atTheKey.page.giveTheConnectionKey(
      stepOfTheConnectionKey(atTheKey.screen),
      connected.shown.key,
    ),
    { kind: "locked" },
  );
  assert.deepEqual(
    await other.page.endADevice(other.list, rowOf(other.list.rows, false)),
    { kind: "locked" },
  );
  assert.deepEqual(await connected.page.confirmKept(connected.shown, true), {
    kind: "locked",
  });
  assert.deepEqual(await connected.page.drawANewConnectionKey(), {
    kind: "locked",
  });
  assert.deepEqual(await connected.page.load(), { kind: "locked" });
  assert.equal(fake.asked.length, asked);
});

test("a vault that locks in the middle of a press lets no further request out", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  const held = device.holdAt("POST /api/tickets");
  const connecting = codeGivenOn(device);
  await held.arrived;
  device.holder = { kind: "locked" };
  held.release();

  assert.deepEqual((await connecting).screen, { kind: "locked" });
  assert.deepEqual(linesOf(fake.asked), [
    "POST /api/codes",
    "POST /api/tickets",
  ]);
});

test("a page follows a connection that another page made, and does not add the device", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  const idle = device.page();
  await atTheCode(idle);
  keyToKeep((await codeGivenOn(device)).screen);
  const added = fake.askedOf("POST /api/devices").length;

  assert.equal(listOfDevices(await idle.storageChanged()).rows.length, 1);
  assert.equal(fake.askedOf("POST /api/devices").length, added);
});

test("a page does not follow what it wrote itself, and keeps the connection key that it shows", async () => {
  const fake = serverOfTheTests();
  const { page, shown } = await firstDeviceOf(fake);

  assert.equal(await page.storageChanged(), null);
  assert.equal((await page.confirmKept(shown, false)) !== null, true);
  listOfDevices(await page.confirmKept(shown, true));
  assert.equal(await page.storageChanged(), null);
});

test("a page that is asked to load in the middle of a press shows the state of the device when the press ends", async () => {
  const fake = serverOfTheTests();
  const { device, page } = await keptFirstDeviceOf(fake);
  const held = device.holdAt("GET /api/keys");
  const drawing = page.drawANewConnectionKey();
  await held.arrived;
  assert.equal(await page.load(), null);
  held.release();

  assert.equal(listOfDevices(await drawing).keyIsNotKept, true);
  assert.equal(puts(fake).length, 2);
});

test("a press on the list after the connection left the storage shows the state of the storage", async () => {
  const fake = serverOfTheTests();
  const { device, page } = await keptFirstDeviceOf(fake);
  device.storage.data.clear();
  const asked = fake.asked.length;

  assert.deepEqual(await page.drawANewConnectionKey(), emptyStepOfTheServer);
  assert.equal(fake.asked.length, asked);
});

for (const [name, secondsAhead] of [
  ["ahead", 600],
  ["behind", -600],
] as const)
  test(`a device whose clock is ten minutes ${name} signs once more with the time of the server, and its later requests with the moved clock`, async () => {
    const fake = serverOfTheTests();
    const { device } = await keptFirstDeviceOf(fake);
    device.millisecondsAhead = secondsAhead * 1000;
    const from = fake.asked.length;
    const list = listOfDevices(await device.page().load());
    const seconds = String(Math.floor(plain(fake.now()) / 1000));

    assert.equal(list.rows.length, 1);
    assert.deepEqual(linesOf(fake.asked.slice(from)), [
      "GET /api/devices",
      "GET /api/devices",
      "GET /api/keys",
      "GET /api/asking-devices",
    ]);
    assert.deepEqual(
      fake.asked.slice(from).map((asked) => asked.headers.get("vault-time")),
      [String(Number(seconds) + secondsAhead), seconds, seconds, seconds],
    );
  });

test("a refusal with a time 61 seconds from the clock is followed by a second request under that time", async () => {
  const fake = serverOfTheTests();
  const { device } = await keptFirstDeviceOf(fake);
  const from = fake.asked.length;
  const time = Math.floor(plain(fake.now()) / 1000) + 61;
  fake.next("GET /api/devices", answeredWith(401, { time }));
  listOfDevices(await device.page().load());

  assert.deepEqual(
    fake.asked
      .slice(from, from + 2)
      .map((asked) => asked.headers.get("vault-time")),
    [String(time - 61), String(time)],
  );
});

test("after the clock was moved, a refusal with the time of the server sends no second request, and the connection ended", async () => {
  const fake = serverOfTheTests();
  const { device } = await keptFirstDeviceOf(fake);
  device.millisecondsAhead = 600_000;
  const page = device.page();
  listOfDevices(await page.load());
  const from = fake.asked.length;
  fake.next(
    "GET /api/devices",
    answeredWith(401, { time: Math.floor(plain(fake.now()) / 1000) }),
  );

  assert.deepEqual(await page.load(), { kind: "ended" });
  assert.equal(fake.asked.length, from + 1);
});

test("a refusal with a time within a minute of the clock sends no second request, and the connection ended", async () => {
  const fake = serverOfTheTests();
  const { device } = await keptFirstDeviceOf(fake);
  const from = fake.asked.length;
  fake.next(
    "GET /api/devices",
    answeredWith(401, { time: Math.floor(plain(fake.now()) / 1000) + 60 }),
  );

  assert.deepEqual(await device.page().load(), { kind: "ended" });
  assert.equal(fake.asked.length, from + 1);
  assert.equal((await device.held()).state.kind, "ended");
});

test("a refusal without a time counts as a device that the server does not recognize", async () => {
  const fake = serverOfTheTests();
  const { device } = await keptFirstDeviceOf(fake);
  const from = fake.asked.length;
  fake.next("GET /api/devices", answeredWith(401));

  assert.deepEqual(await device.page().load(), { kind: "ended" });
  assert.equal(fake.asked.length, from + 1);
});

test("a second refusal after the time of the server sends no third request, and the connection ended", async () => {
  const fake = serverOfTheTests();
  const { device } = await keptFirstDeviceOf(fake);
  device.millisecondsAhead = -600_000;
  endEachDeviceOn(fake, addressOfTheTests);
  const from = fake.asked.length;

  assert.deepEqual(await device.page().load(), { kind: "ended" });
  assert.deepEqual(linesOf(fake.asked.slice(from)), [
    "GET /api/devices",
    "GET /api/devices",
  ]);
});

test("the list shows the devices that have not ended, this device first, with the time at which each was added", async () => {
  const fake = serverOfTheTests();
  const one = await keptFirstDeviceOf(fake);
  const [first] = fake.personOf(addressOfTheTests).devices;
  assert.ok(first);
  first.createdAt = new Date("2026-10-07T12:00:00Z");
  const gone = await furtherDeviceOf(fake, one.key);
  await gone.page.endADevice(gone.list, rowOf(gone.list.rows, true));
  const other = new DeviceOfTheTests(fake);
  other.name = "사무실 PC";
  const { page, screen } = await codeGivenOn(other);
  await page.giveTheConnectionKey(stepOfTheConnectionKey(screen), one.key);
  fake.advance(milliseconds.of(3 * 60 * 1000));
  const ofOne = listOfDevices(await one.device.page().load());
  const ofOther = listOfDevices(await other.page().load());

  assert.equal(fake.personOf(addressOfTheTests).devices.length, 3);
  assert.deepEqual(
    ofOne.rows.map((row) => [row.name, row.isThisDevice, row.added]),
    [
      ["PC", true, "10월 7일"],
      ["사무실 PC", false, "3분 전"],
    ],
  );
  assert.deepEqual(
    ofOther.rows.map((row) => [row.name, row.isThisDevice]),
    [
      ["사무실 PC", true],
      ["PC", false],
    ],
  );
});

test("a device whose seal another key made, and one whose description is no ciphertext, are shown as not sealed, without what the server sent", async () => {
  const fake = serverOfTheTests();
  const one = await keptFirstDeviceOf(fake);
  await furtherDeviceOf(fake, one.key);
  await furtherDeviceOf(fake, one.key);
  const [, second, third] = fake.personOf(addressOfTheTests).devices;
  assert.ok(second && third);
  second.seal = base64UrlOf(randomBytes(countOfBytes.of(32)));
  third.description = base64UrlOf(new TextEncoder().encode("the name"));
  const list = listOfDevices(await one.device.page().load());

  assert.deepEqual(
    list.rows.map((row) => row.name),
    ["PC", "확인되지 않은 기기", "확인되지 않은 기기"],
  );
  assert.equal(JSON.stringify(list).includes("the name"), false);
  const [, notSealed] = list.rows;
  assert.ok(notSealed);
  assert.deepEqual(await one.page.askForTheEndOf(list, notSealed), {
    kind: "question",
    text: "확인되지 않은 기기의 연결을 끊을까요? 끊으면 되돌릴 수 없어요",
    further: [],
  });
});

test("the end of another device sends one request with its identifier, and the list comes again without it and with the sentence", async () => {
  const fake = serverOfTheTests();
  const one = await keptFirstDeviceOf(fake);
  const other = new DeviceOfTheTests(fake);
  other.name = "사무실 PC";
  const { page, screen } = await codeGivenOn(other);
  await page.giveTheConnectionKey(stepOfTheConnectionKey(screen), one.key);
  const list = listOfDevices(await one.device.page().load());
  const row = rowOf(list.rows, false);
  const from = fake.asked.length;
  assert.deepEqual(await one.page.askForTheEndOf(list, row), {
    kind: "question",
    text: "사무실 PC의 연결을 끊을까요? 끊으면 되돌릴 수 없어요",
    further: [],
  });
  assert.deepEqual(linesOf(fake.asked.slice(from)), ["GET /api/companies"]);
  const ended = listOfDevices(await one.page.endADevice(list, row));

  assert.deepEqual(
    linesOf(fake.asked).filter((line) => line.endsWith("end")),
    [`POST /api/devices/${row.id}:end`],
  );
  assert.equal(ended.sentence, "사무실 PC의 연결을 끊었어요");
  assert.equal(ended.message, null);
  assert.deepEqual(
    ended.rows.map((each) => each.name),
    ["PC"],
  );
});

test("the end of a device that is gone reads the list again and shows no sentence of an end", async () => {
  const fake = serverOfTheTests();
  const one = await keptFirstDeviceOf(fake);
  const other = await furtherDeviceOf(fake, one.key);
  const list = listOfDevices(await one.device.page().load());
  fake.next("POST /api/devices/gone:end", answeredWith(404));
  const from = fake.asked.length;
  const ended = listOfDevices(
    await one.page.endADevice(list, { ...rowOf(list.rows, false), id: "gone" }),
  );

  assert.deepEqual(linesOf(fake.asked.slice(from)), [
    "POST /api/devices/gone:end",
    "GET /api/devices",
    "GET /api/keys",
    "GET /api/asking-devices",
  ]);
  assert.equal(ended.sentence, null);
  assert.equal(ended.message, null);
  assert.equal(other.list.rows.length, ended.rows.length);
});

test("an end that the server does not answer keeps the list with the sentence of a moment to wait", async () => {
  const fake = serverOfTheTests();
  const one = await keptFirstDeviceOf(fake);
  await furtherDeviceOf(fake, one.key);
  const list = listOfDevices(await one.device.page().load());
  const row = rowOf(list.rows, false);
  fake.next(`POST /api/devices/${row.id}:end`, lost);

  assert.deepEqual(await one.page.endADevice(list, row), {
    ...list,
    message: { at: "step", text: messages.away },
  });
});

test("a device that ends itself forgets the account after the answer of the server", async () => {
  const fake = serverOfTheTests();
  const { device, page, list } = await keptFirstDeviceOf(fake);
  const row = rowOf(list.rows, true);
  device.storage.data.set(nameOfTheWordsOfTheShopsOf("vault-1"), "words");

  assert.deepEqual(await page.endADevice(list, row), emptyStepOfTheServer);
  assert.deepEqual(
    linesOf(fake.asked).filter((line) => line.endsWith("end")),
    [`POST /api/devices/${row.id}:end`],
  );
  assert.equal(await device.connection(), null);
  assert.equal(device.storage.data.size, 0);
});

test("an end of this device that the server did not take keeps the connection, and the page that is loaded again sends it once more", async () => {
  const fake = serverOfTheTests();
  const { device, page, list } = await keptFirstDeviceOf(fake);
  const row = rowOf(list.rows, true);
  fake.next(`POST /api/devices/${row.id}:end`, answeredWith(503));
  const waiting = listOfDevices(await page.endADevice(list, row));

  assert.deepEqual(waiting, {
    ...list,
    message: { at: "step", text: messages.away },
  });
  assert.equal((await device.held()).endedByItsPerson, true);
  const from = fake.asked.length;
  assert.deepEqual(await device.page().load(), emptyStepOfTheServer);
  assert.deepEqual(linesOf(fake.asked.slice(from)), [
    `POST /api/devices/${row.id}:end`,
  ]);
  assert.equal(await device.connection(), null);
});

test("a page that is loaded while the server still does not take the end shows the list with the sentence, and keeps the connection", async () => {
  const fake = serverOfTheTests();
  const { device, page, list } = await keptFirstDeviceOf(fake);
  const row = rowOf(list.rows, true);
  fake.next(`POST /api/devices/${row.id}:end`, answeredWith(503));
  fake.next(`POST /api/devices/${row.id}:end`, answeredWith(503));
  await page.endADevice(list, row);

  assert.deepEqual(await device.page().load(), {
    kind: "devices",
    device: row.id,
    rows: [],
    macs: { kind: "unread" },
    keyIsNotKept: false,
    sentence: null,
    message: { at: "step", text: messages.away },
  });
  assert.equal((await device.held()).state.kind, "connected");
});

test("an end of this device whose answer was lost is answered 401 the next time, and the device forgets the account without saying that its connection ended", async () => {
  const fake = serverOfTheTests();
  const { device, page, list } = await keptFirstDeviceOf(fake);
  const row = rowOf(list.rows, true);
  fake.next(`POST /api/devices/${row.id}:end`, lostAfterActing);
  listOfDevices(await page.endADevice(list, row));

  assert.deepEqual(await device.page().load(), emptyStepOfTheServer);
  assert.equal(await device.connection(), null);
});

test("the last device of an account without a kept connection key is warned before it ends itself", async () => {
  const fake = serverOfTheTests();
  const one = await firstDeviceOf(fake);
  const questionOn = (list: DevicesScreen) =>
    one.page.askForTheEndOf(list, rowOf(list.rows, true));
  const alone = listOfDevices(await one.device.page().load());
  const other = await furtherDeviceOf(fake, one.shown.key);
  const ofTwo = listOfDevices(await one.device.page().load());
  await other.page.endADevice(other.list, rowOf(other.list.rows, true));
  const kept = listOfDevices(await one.page.confirmKept(one.shown, true));

  assert.equal(alone.keyIsNotKept, true);
  assert.deepEqual(await questionOn(alone), {
    kind: "question",
    text: questionOfTheEndOfTheLastDevice,
    further: [],
  });
  const from = fake.asked.length;
  assert.equal(ofTwo.keyIsNotKept, true);
  assert.equal(kept.rows.length, 1);
  for (const list of [ofTwo, kept])
    assert.deepEqual(await questionOn(list), {
      kind: "question",
      text: questionOfTheEndOfThisDevice,
      further: [],
    });
  assert.deepEqual(linesOf(fake.asked.slice(from)), [
    "GET /api/companies",
    "GET /api/companies",
  ]);
});

test("a refusal that is not of the person's doing keeps the step and what was typed", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  const page = device.page();
  const start = await page.atTheAddress();
  fake.next("POST /api/codes", answeredWith(429));

  assert.deepEqual(await page.askForACode(start, addressOfTheTests), {
    ...start,
    typed: addressOfTheTests,
    message: { at: "step", text: messages.askedTooOften },
  });
  const step = codeStep(await page.askForACode(start, addressOfTheTests));
  fake.next("POST /api/tickets", answeredWith(503));
  assert.deepEqual(await page.giveTheCode(step, "123456"), {
    ...step,
    typed: "123456",
    message: { at: "step", text: messages.away },
  });
  fake.next("POST /api/codes", lost);
  assert.deepEqual(await page.askForANewCode(step, "12"), {
    ...step,
    typed: "12",
    message: { at: "step", text: messages.away },
  });
});

test("a list that the server does not answer is shown as it was, with the sentence of a moment to wait", async () => {
  const fake = serverOfTheTests();
  const { device, page, list } = await keptFirstDeviceOf(fake);
  const shown = { kind: "key-to-keep", key: "", message: null } as const;
  fake.next("GET /api/devices", lost);
  fake.next("GET /api/keys", lost);

  assert.deepEqual(await page.confirmKept(shown, true), {
    ...list,
    message: { at: "step", text: messages.away },
  });
  assert.deepEqual(await page.confirmKept(shown, true), {
    ...list,
    message: { at: "step", text: messages.away },
  });
  fake.next("GET /api/devices", lost);
  assert.deepEqual(await device.page().load(), {
    kind: "devices",
    device: list.device,
    rows: [],
    macs: { kind: "unread" },
    keyIsNotKept: false,
    sentence: null,
    message: { at: "step", text: messages.away },
  });
});

test("an answer that does not fit changes neither the step nor the connection", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  const page = device.page();
  const step = await atTheCode(page);
  const fault = { at: "step", text: messages.fault };

  fake.next("POST /api/tickets", answeredWith(201, {}));
  assert.deepEqual(codeStep(await page.giveTheCode(step, "1")).message, fault);
  fake.next(
    "GET /api/keys",
    answeredWith(200, {
      keys: [{ id: "w", kind: "recovery", salt: "AQ", wrappedKey: 7 }],
      hasProof: true,
    }),
  );
  assert.deepEqual(
    codeStep(await withTheMailedCode(device, page, step)).message,
    fault,
  );
  assert.equal(await device.connection(), null);
  fake.next("POST /api/devices", answeredWith(201, { person: "p" }));
  assert.deepEqual(codeStep(await page.giveTheCode(step, "1")).message, fault);
  assert.equal((await device.held()).state.kind, "waits");
  fake.next("POST /api/devices", answeredWith(400));
  assert.deepEqual(codeStep(await page.giveTheCode(step, "1")).message, fault);
  assert.equal((await device.held()).state.kind, "waits");
});

test("a list that does not fit, and a status without a behavior, show the sentence and keep the connection", async () => {
  const fake = serverOfTheTests();
  const { device, list } = await keptFirstDeviceOf(fake);
  const [stored] = fake.personOf(addressOfTheTests).devices;
  assert.ok(stored);
  const fault = { at: "step", text: messages.fault };

  fake.next(
    "GET /api/devices",
    answeredWith(200, {
      devices: [
        { ...stored, signaturePublicKey: base64UrlOf(new Uint8Array(64)) },
      ],
    }),
  );
  assert.deepEqual(listOfDevices(await device.page().load()).message, fault);
  fake.next("GET /api/devices", answeredWith(418));
  assert.deepEqual(listOfDevices(await device.page().load()).message, fault);
  fake.next("GET /api/keys", answeredWith(418));
  assert.deepEqual(await device.page().load(), { ...list, message: fault });
  assert.equal((await device.held()).state.kind, "connected");

  const fresh = new DeviceOfTheTests(fake).page();
  fake.next("POST /api/codes", answeredWith(400));
  assert.deepEqual(
    addressStep(
      await fresh.askForACode(await fresh.atTheAddress(), "a@company.example"),
    ).message,
    fault,
  );
});
