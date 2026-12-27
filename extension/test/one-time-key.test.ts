import assert from "node:assert/strict";
import { mock, test } from "node:test";

import { hasEnded } from "chrome-vault/src/account";
import type { Account, DevicesScreen } from "chrome-vault/src/account";
import { bytesOfAOneTimeKey } from "chrome-vault/src/account-keys";
import { messages } from "chrome-vault/src/account-words";
import { base64UrlOf } from "chrome-vault/src/base64url";
import {
  bytesToB64,
  decodeBase32,
  parseRecoveryKey,
} from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import {
  DeviceOfTheTests,
  additionIn,
  addressOfTheTests,
  answeredWith,
  codeGivenOn,
  furtherDeviceOf,
  keptFirstDeviceOf,
  linesOf,
  listOfDevices,
  lost,
  oneTimeKey,
  oneTimeWrappingIn,
  stepOfTheConnectionKey,
} from "chrome-vault/test/account-pages";
import { bytesAskedAs, serverOfTheTests } from "chrome-vault/test/fake-server";
import type {
  AskedOfTheFake,
  ServerOfTheTests,
} from "chrome-vault/test/fake-server";
import { wrappingOpenedByNode } from "chrome-vault/test/opened-by-node";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

const minutes = 60 * 1000;

const puts = (fake: ServerOfTheTests) =>
  fake.askedOf("PUT /api/keys/admission");

const takenBack = (fake: ServerOfTheTests) =>
  fake.askedOf("DELETE /api/keys/admission");

const additions = (fake: ServerOfTheTests) => fake.askedOf("POST /api/devices");

function bytesOf(key: string) {
  const bytes = parseRecoveryKey(key, bytesOfAOneTimeKey);
  assert.ok(bytes);
  return bytes;
}

const withFirstByte2 = (wrappedKey: string) =>
  base64UrlOf(Uint8Array.of(2, ...bytesAskedAs(wrappedKey).slice(1)));

async function shownOn(device: { page: Account; list: DevicesScreen }) {
  return oneTimeKey(await device.page.makeAOneTimeKey(device.list));
}

async function deviceAtTheStep(fake: ServerOfTheTests) {
  const device = new DeviceOfTheTests(fake);
  const { page, screen } = await codeGivenOn(device);
  return { device, page, step: stepOfTheConnectionKey(screen) };
}

async function assertThatItOpensNothing(fake: ServerOfTheTests, key: string) {
  const { device, page, step } = await deviceAtTheStep(fake);
  const added = additions(fake).length;

  assert.deepEqual(await page.giveTheConnectionKey(step, key), {
    ...step,
    typed: key,
    message: { at: "field", text: messages.wrongOneTimeKey },
  });
  assert.equal(additions(fake).length, added);
  assert.equal(await device.connection(), null);
}

async function whileTheNextOneTimeKeyIs(key: Bytes, run: () => Promise<void>) {
  const random = globalThis.crypto.getRandomValues.bind(globalThis.crypto);
  const drawn = mock.method(
    globalThis.crypto,
    "getRandomValues",
    (bytes: Bytes) => {
      if (bytes.length !== key.length) return random(bytes);
      bytes.set(key);
      return bytes;
    },
  );
  try {
    await run();
  } finally {
    drawn.mock.restore();
  }
}

test("a press makes a one-time key of 10 bytes with one signed request, whose wrapping opens, by Node, to the key of the account", async () => {
  const fake = serverOfTheTests();
  const first = await keptFirstDeviceOf(fake);
  const from = fake.asked.length;
  const shown = await shownOn(first);
  const wrapping = oneTimeWrappingIn(puts(fake)[0]);

  assert.deepEqual(linesOf(fake.asked.slice(from)), [
    "PUT /api/keys/admission",
  ]);
  assert.equal(fake.asked[from]?.headers.has("vault-signature"), true);
  assert.match(
    shown.key,
    /^([0-9A-HJKMNP-TV-Z]{4}-){3}[0-9A-HJKMNP-TV-Z]{4}$/u,
  );
  assert.equal(bytesOf(shown.key).length, 10);
  assert.equal(wrapping.salt.length, 16);
  assert.equal(wrapping.wrappedKey[0], 1);
  assert.equal(wrapping.wrappedKey.length, 1 + 12 + 32 + 16);
  assert.deepEqual(
    wrappingOpenedByNode(
      wrapping,
      "pleand-vault/account/one-time-key/v1",
      bytesOf(shown.key),
    ),
    await first.device.keyOfTheAccount(),
  );
});

test("two one-time keys of a device differ in the key, in the salt and in the initialization vector", async () => {
  const fake = serverOfTheTests();
  const first = await keptFirstDeviceOf(fake);
  const one = await shownOn(first);
  await first.page.closeTheOneTimeKey();
  const other = await shownOn(first);
  const [wrapping, second] = puts(fake).map((asked) =>
    oneTimeWrappingIn(asked),
  );

  assert.ok(wrapping && second);
  assert.notEqual(one.key, other.key);
  assert.notDeepEqual(wrapping.salt, second.salt);
  assert.notDeepEqual(
    wrapping.wrappedKey.slice(1, 13),
    second.wrappedKey.slice(1, 13),
  );
});

test("a one-time key is in no storage of the device that showed it", async () => {
  const fake = serverOfTheTests();
  const first = await keptFirstDeviceOf(fake);
  const { key } = await shownOn(first);
  const held = JSON.stringify(await first.device.held());

  for (const text of [first.device.textOfTheStorage(), held])
    for (const secret of [
      key,
      key.replaceAll("-", ""),
      base64UrlOf(bytesOf(key)),
      bytesToB64(bytesOf(key)),
    ])
      assert.equal(text.includes(secret), false);
});

for (const [name, plan, text] of [
  ["is answered 503", answeredWith(503), messages.away],
  ["gets no answer", lost, messages.away],
  ["is answered 400", answeredWith(400), messages.fault],
  ["is answered 404", answeredWith(404), messages.fault],
  ["is answered 409", answeredWith(409), messages.fault],
  ["is answered 429", answeredWith(429), messages.fault],
] as const)
  test(`a one-time wrapping whose request ${name} shows no key, keeps the list with its sentence and is not sent again`, async () => {
    const fake = serverOfTheTests();
    const { page, list } = await keptFirstDeviceOf(fake);
    fake.next("PUT /api/keys/admission", plan);
    const from = fake.asked.length;

    assert.deepEqual(await page.makeAOneTimeKey(list), {
      ...list,
      message: { at: "step", text },
    });
    assert.deepEqual(linesOf(fake.asked.slice(from)), [
      "PUT /api/keys/admission",
    ]);
  });

test("a one-time key ends ten minutes after the answer of the server, and the list that follows is read then, without taking the wrapping back", async () => {
  const fake = serverOfTheTests();
  const first = await keptFirstDeviceOf(fake);
  const held = first.device.holdAt("PUT /api/keys/admission");
  const making = first.page.makeAOneTimeKey(first.list);
  await held.arrived;
  fake.advance(milliseconds.of(4000));
  held.release();
  const shown = oneTimeKey(await making);

  fake.advance(milliseconds.of(10 * minutes - 1000));
  assert.equal(hasEnded(shown, fake.now()), false);
  await furtherDeviceOf(fake, first.key);
  fake.advance(milliseconds.of(1000));
  assert.equal(hasEnded(shown, fake.now()), true);
  assert.equal(
    listOfDevices(await first.page.leaveTheOneTimeKeyThatEnded()).rows.length,
    2,
  );
  assert.equal(takenBack(fake).length, 0);
});

test("a further device that is connected with the one-time key changes nothing on the page that shows it, and is on the list after the page is closed", async () => {
  const fake = serverOfTheTests();
  const first = await keptFirstDeviceOf(fake);
  const shown = await shownOn(first);
  await furtherDeviceOf(fake, shown.key);

  assert.equal(await first.page.storageChanged(), null);
  assert.equal(hasEnded(shown, fake.now()), false);
  assert.equal(
    listOfDevices(await first.page.closeTheOneTimeKey()).rows.length,
    2,
  );
});

test("a one-time key that was closed is taken from the server once and connects no device", async () => {
  const fake = serverOfTheTests();
  const first = await keptFirstDeviceOf(fake);
  const { key } = await shownOn(first);

  assert.deepEqual(await first.page.closeTheOneTimeKey(), first.list);
  assert.equal(takenBack(fake).length, 1);
  assert.equal(takenBack(fake)[0]?.headers.has("vault-signature"), true);
  await assertThatItOpensNothing(fake, key);
});

const timesOfTheAdmissionsIn = (asked: AskedOfTheFake[]) =>
  asked
    .filter(({ path }) => path === "/api/keys/admission")
    .map(({ headers }) => Number(headers.get("vault-time")));

test("each request for the one-time key is signed a second after the last one while the clock stands still, and at the time of the clock after that", async () => {
  const fake = serverOfTheTests();
  const first = await keptFirstDeviceOf(fake);
  const start = Math.floor(plain(fake.now()) / 1000);
  await shownOn(first);
  await first.page.closeTheOneTimeKey();
  assert.equal(fake.personOf(addressOfTheTests).oneTimeWrappings.size, 0);

  await shownOn(first);
  assert.equal(fake.personOf(addressOfTheTests).oneTimeWrappings.size, 1);
  fake.advance(milliseconds.of(60 * 1000));
  await first.page.closeTheOneTimeKey();

  assert.deepEqual(timesOfTheAdmissionsIn(fake.asked), [
    start,
    start + 1,
    start + 2,
    start + 60,
  ]);
});

test("a page that is loaded again signs its requests for the one-time key after those of the page before it", async () => {
  const fake = serverOfTheTests();
  const first = await keptFirstDeviceOf(fake);
  const start = Math.floor(plain(fake.now()) / 1000);
  await shownOn(first);
  const page = first.device.page();
  await shownOn({ page, list: listOfDevices(await page.load()) });
  await page.closeTheOneTimeKey();

  assert.deepEqual(timesOfTheAdmissionsIn(fake.asked), [
    start,
    start + 1,
    start + 2,
  ]);
  assert.equal(fake.personOf(addressOfTheTests).oneTimeWrappings.size, 0);
});

for (const [name, millisecondsAhead] of [
  ["in the second of the press on 닫기", 0],
  ["after its clock, which was four minutes ahead, was set right", 4 * minutes],
] as const)
  test(`a one-time key that a page makes after 닫기 and a reload, ${name}, stands on the server and connects a device`, async () => {
    const fake = serverOfTheTests();
    const { device, page, list } = await keptFirstDeviceOf(fake);
    const start = Math.floor(plain(fake.now()) / 1000);
    device.millisecondsAhead = millisecondsAhead;
    await shownOn({ page, list });
    await page.closeTheOneTimeKey();
    device.millisecondsAhead = 0;

    const loaded = device.page();
    const { key } = await shownOn({
      page: loaded,
      list: listOfDevices(await loaded.load()),
    });

    const first = start + millisecondsAhead / 1000;
    assert.deepEqual(timesOfTheAdmissionsIn(fake.asked), [
      first,
      first + 1,
      first + 2,
    ]);
    assert.equal(fake.personOf(addressOfTheTests).oneTimeWrappings.size, 1);
    assert.equal((await furtherDeviceOf(fake, key)).list.rows.length, 2);
  });

test("the server of the tests answers 200 to a one-time wrapping that is signed no later than the last request for one, and drops it", async () => {
  const fake = serverOfTheTests();
  const first = await keptFirstDeviceOf(fake);
  await shownOn(first);
  await first.page.closeTheOneTimeKey();
  const [device] = fake.personOf(addressOfTheTests).devices;
  await first.device.session.set({
    [`last-second-signed/${device?.id}`]: 0,
  });

  await shownOn(first);

  const [made, takenAway, late] = timesOfTheAdmissionsIn(fake.asked);
  assert.equal(late, made);
  assert.ok(Number(late) < Number(takenAway));
  assert.equal(fake.personOf(addressOfTheTests).oneTimeWrappings.size, 0);
});

test("a page signs at the time of the clock when the request before it was signed by a clock that was ahead", async () => {
  const fake = serverOfTheTests();
  const { device, list } = await keptFirstDeviceOf(fake);
  const start = Math.floor(plain(fake.now()) / 1000);
  device.millisecondsAhead = 10 * minutes;
  fake.next("PUT /api/keys/admission", lost);
  await device.page().makeAOneTimeKey(list);
  device.millisecondsAhead = 0;
  await shownOn({ page: device.page(), list });

  assert.deepEqual(timesOfTheAdmissionsIn(fake.asked), [start + 600, start]);
});

for (const minutesAhead of [-10, 10])
  test(`a one-time key of a device whose clock is ${minutesAhead} minutes ahead is taken back in the second in which it was made`, async () => {
    const fake = serverOfTheTests();
    const { key } = await keptFirstDeviceOf(fake);
    const further = await furtherDeviceOf(fake, key);
    further.device.millisecondsAhead = minutesAhead * minutes;
    const page = further.device.page();
    const start = Math.floor(plain(fake.now()) / 1000);
    oneTimeKey(await page.makeAOneTimeKey(further.list));
    await page.closeTheOneTimeKey();

    assert.deepEqual(timesOfTheAdmissionsIn(fake.asked), [
      start + minutesAhead * 60,
      start,
      start + 1,
    ]);
    assert.equal(fake.personOf(addressOfTheTests).oneTimeWrappings.size, 0);
  });

for (const [name, plan] of [
  ["is answered 404", answeredWith(404)],
  ["is answered 503", answeredWith(503)],
  ["gets no answer", lost],
] as const)
  test(`a one-time key leaves the page also when the request that takes it back ${name}`, async () => {
    const fake = serverOfTheTests();
    const first = await keptFirstDeviceOf(fake);
    await shownOn(first);
    fake.next("DELETE /api/keys/admission", plan);
    const from = fake.asked.length;

    assert.deepEqual(await first.page.closeTheOneTimeKey(), first.list);
    assert.deepEqual(linesOf(fake.asked.slice(from)), [
      "DELETE /api/keys/admission",
      "GET /api/devices",
      "GET /api/keys",
      "GET /api/asking-devices",
    ]);
  });

test("a page that is loaded again while it shows a one-time key shows the list and takes nothing back", async () => {
  const fake = serverOfTheTests();
  const first = await keptFirstDeviceOf(fake);
  await shownOn(first);

  assert.deepEqual(await first.device.page().load(), first.list);
  assert.equal(takenBack(fake).length, 0);
});

test("a vault that locks lets no request for a one-time key out and shows no key", async () => {
  const fake = serverOfTheTests();
  const first = await keptFirstDeviceOf(fake);
  await shownOn(first);
  const asked = fake.asked.length;
  first.device.holder = { kind: "locked" };

  for (const act of [
    () => first.page.makeAOneTimeKey(first.list),
    () => first.page.closeTheOneTimeKey(),
    () => first.page.leaveTheOneTimeKeyThatEnded(),
  ])
    assert.deepEqual(await act(), { kind: "locked" });
  assert.equal(fake.asked.length, asked);
});

test("the one-time key of a device still connects a further one after another device made one and closed it", async () => {
  const fake = serverOfTheTests();
  const first = await keptFirstDeviceOf(fake);
  const second = await furtherDeviceOf(fake, first.key);
  const { key } = await shownOn(first);
  await shownOn(second);
  await second.page.closeTheOneTimeKey();

  assert.equal((await furtherDeviceOf(fake, key)).list.rows.length, 3);
});

test("a one-time key typed in lower case, with spaces, and with O, I and L for 0 and 1 connects a further device, and the connection key goes on connecting devices", async () => {
  await whileTheNextOneTimeKeyIs(decodeBase32("0011ABCD2345WXYZ"), async () => {
    const fake = serverOfTheTests();
    const first = await keptFirstDeviceOf(fake);
    const { key } = await shownOn(first);
    const further = await furtherDeviceOf(fake, "ooil abcd 2345 wxyz");
    const [one, other] = additions(fake).map((asked) => additionIn(asked));

    assert.equal(key, "0011-ABCD-2345-WXYZ");
    assert.equal(other?.proof, one?.proof);
    assert.deepEqual(
      await further.device.keyOfTheAccount(),
      await first.device.keyOfTheAccount(),
    );
    assert.equal(further.list.rows.length, 2);
    assert.equal((await furtherDeviceOf(fake, first.key)).list.rows.length, 3);
  });
});

test("a one-time key opens the second of two one-time wrappings", async () => {
  const fake = serverOfTheTests();
  const first = await keptFirstDeviceOf(fake);
  const second = await furtherDeviceOf(fake, first.key);
  await shownOn(first);
  const { key } = await shownOn(second);

  assert.equal((await furtherDeviceOf(fake, key)).list.rows.length, 3);
});

test("a one-time key of another account opens nothing", async () => {
  const fake = serverOfTheTests();
  const first = await keptFirstDeviceOf(fake);
  await shownOn(first);
  const stranger = new DeviceOfTheTests(fake);
  stranger.address = "other@company.example";
  const { page } = await codeGivenOn(stranger);
  const { key } = await shownOn({
    page,
    list: listOfDevices(await stranger.page().load()),
  });

  await assertThatItOpensNothing(fake, key);
});

test("a one-time key opens nothing after a device was connected with it", async () => {
  const fake = serverOfTheTests();
  const { key } = await shownOn(await keptFirstDeviceOf(fake));
  await furtherDeviceOf(fake, key);

  await assertThatItOpensNothing(fake, key);
});

test("a one-time key opens nothing for an account without a one-time wrapping", async () => {
  const fake = serverOfTheTests();
  await keptFirstDeviceOf(fake);

  await assertThatItOpensNothing(fake, "0011-ABCD-2345-WXYZ");
});

test("the right one-time key opens nothing when its wrapping is of another layout", async () => {
  const fake = serverOfTheTests();
  const { key } = await shownOn(await keptFirstDeviceOf(fake));
  for (const wrapping of fake
    .personOf(addressOfTheTests)
    .oneTimeWrappings.values())
    wrapping.wrappedKey = withFirstByte2(wrapping.wrappedKey);

  await assertThatItOpensNothing(fake, key);
});

test("the right one-time key is not tried on a wrapping of another kind", async () => {
  const fake = serverOfTheTests();
  const { key } = await shownOn(await keptFirstDeviceOf(fake));
  const { wrappings, oneTimeWrappings } = fake.personOf(addressOfTheTests);
  for (const [id, { salt, wrappedKey }] of oneTimeWrappings)
    wrappings.push({ id, kind: "passkey", salt, wrappedKey });
  oneTimeWrappings.clear();

  await assertThatItOpensNothing(fake, key);
});

test("two further devices that read the one-time wrapping before either was added are both connected with its key", async () => {
  const fake = serverOfTheTests();
  const { key } = await shownOn(await keptFirstDeviceOf(fake));
  const one = await deviceAtTheStep(fake);
  const other = await deviceAtTheStep(fake);
  const heldOne = one.device.holdAt("POST /api/devices");
  const heldOther = other.device.holdAt("POST /api/devices");
  const adding = [
    one.page.giveTheConnectionKey(one.step, key),
    other.page.giveTheConnectionKey(other.step, key),
  ];
  await Promise.all([heldOne.arrived, heldOther.arrived]);
  heldOne.release();
  heldOther.release();
  for (const screen of await Promise.all(adding)) listOfDevices(screen);

  assert.equal(fake.personOf(addressOfTheTests).devices.length, 3);
});

test("the step of the connection key says how to get a one-time key when the account has no wrapping that a typed key opens, and only then", async () => {
  const fake = serverOfTheTests();
  await keptFirstDeviceOf(fake);
  const { wrappings } = fake.personOf(addressOfTheTests);
  const [recovery] = wrappings;
  assert.ok(recovery);
  const ofAnotherLayout = {
    ...recovery,
    wrappedKey: withFirstByte2(recovery.wrappedKey),
  };

  for (const [needsAOneTimeKey, kept] of [
    [true, []],
    [true, [{ ...recovery, kind: "passkey" }]],
    [true, [ofAnotherLayout]],
    [true, [{ ...ofAnotherLayout, kind: "admission" }]],
    [false, [recovery]],
    [false, [{ ...recovery, kind: "admission" }]],
  ] as const) {
    wrappings.splice(0, wrappings.length, ...kept);
    assert.deepEqual((await deviceAtTheStep(fake)).step, {
      kind: "connection-key",
      typed: "",
      needsAOneTimeKey,
      offersAPasskey: false,
      message: null,
    });
  }
});

test("a one-time key that was made after the step said how to get one connects the further device", async () => {
  const fake = serverOfTheTests();
  const first = await keptFirstDeviceOf(fake);
  fake.personOf(addressOfTheTests).wrappings.length = 0;
  const { page, step } = await deviceAtTheStep(fake);
  const { key } = await shownOn(first);

  assert.equal(step.needsAOneTimeKey, true);
  assert.equal(
    listOfDevices(await page.giveTheConnectionKey(step, key)).rows.length,
    2,
  );
});
