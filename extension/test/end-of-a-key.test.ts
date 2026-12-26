import assert from "node:assert/strict";
import { test } from "node:test";

import { keysAtTheIssuerIn } from "chrome-vault/src/keys-at-the-issuer";
import type { Entry } from "chrome-vault/src/vault";
import { answeredWith } from "chrome-vault/test/account-pages";
import {
  agoFromTheStart,
  oneDay,
  oneHour,
  startOfTheTests,
  timeAgo,
} from "chrome-vault/test/changing-devices";
import {
  keyThatIsDue,
  makerOfTheTests,
  oneDeviceWithKeys,
} from "chrome-vault/test/changing-keys";
import type { KeyChangesOfADevice } from "chrome-vault/test/changing-keys";
import { lineOfThePutOf } from "chrome-vault/test/match-devices";
import { anotherAccount, statusAlone } from "chrome-vault/test/test-issuer";
import { milliseconds } from "code-checks/values/time";

const oneMinute = 60_000;
const sevenDays = timeAgo.of(7 * oneDay);
const threeDays = timeAgo.of(3 * oneDay);
const fourDays = timeAgo.of(4 * oneDay);

const replacedKey = {
  issuer: "test-issuer",
  password: "old-key-1",
  until: agoFromTheStart(timeAgo.of(oneMinute)),
};

const presentKey = {
  issuer: "test-issuer",
  password: "present-key",
  id: "id-of-present-key",
};

const changedKey = (fields: Partial<Entry> = {}) =>
  keyThatIsDue({
    password: "present-key",
    passwordChangedAt: agoFromTheStart(sevenDays),
    keysAtTheIssuer: [presentKey, replacedKey],
    ...fields,
  });

async function deviceWithAReplacedKey(fields: Partial<Entry> = {}) {
  const k = changedKey(fields);
  const m = makerOfTheTests();
  const devices = await oneDeviceWithKeys(k, m);
  devices.issuer.takes("present-key");
  devices.issuer.tellsTheIdentifier = true;
  return { ...devices, k, m };
}

const triedAtIn = async (changes: KeyChangesOfADevice, id: string) =>
  keysAtTheIssuerIn(await changes.device.entryOf(id)).find(
    ({ password }) => password === "old-key-1",
  )?.triedAt;

test("a replaced key is taken until seven days after the change and refused after the alarm that follows, and the present one is taken", async () => {
  const k = keyThatIsDue();
  const { changes, issuer } = await oneDeviceWithKeys(k, makerOfTheTests());
  issuer.tellsTheIdentifier = true;
  await changes.alarm();

  await changes.alarmAfter(timeAgo.of(7 * oneDay - oneHour));
  const isTakenBefore = issuer.doesItTake("old-key-1");
  await changes.alarmAfter(timeAgo.of(oneHour + oneMinute));

  assert.equal(isTakenBefore, true);
  assert.equal(issuer.doesItTake("old-key-1"), false);
  assert.equal(issuer.doesItTake("new-key-1"), true);
  assert.deepEqual((await changes.stands(k.id)).listed, ["new-key-1"]);
});

test("a key that the vault made is ended by the identifier that the vault kept", async () => {
  const k = keyThatIsDue();
  const { changes, issuer } = await oneDeviceWithKeys(k, makerOfTheTests());
  await changes.alarm();
  await changes.alarmAfter(timeAgo.of(30 * oneDay));

  await changes.alarmAfter(timeAgo.of(7 * oneDay + oneMinute));

  assert.equal((await changes.stands(k.id)).password, "new-key-2");
  assert.equal(issuer.doesItTake("new-key-1"), false);
  assert.equal(issuer.doesItTake("new-key-2"), true);
});

test("a key whose change was turned off still has its replaced key ended", async () => {
  const { changes, issuer, k } = await deviceWithAReplacedKey({
    change: undefined,
  });

  await changes.alarm();

  assert.equal(issuer.doesItTake("old-key-1"), false);
  assert.deepEqual((await changes.stands(k.id)).listed, ["present-key"]);
});

test("a match that does not go to its end ends no key and is no try", async () => {
  const { changes, fake, issuer, k } = await deviceWithAReplacedKey();
  fake.next("GET /api/entries", answeredWith(503));

  await changes.alarm();

  assert.deepEqual(issuer.asked, []);
  assert.equal(await triedAtIn(changes, k.id), undefined);
});

test("an entry that the account did not take ends no key and is no try", async () => {
  const { changes, device, fake, issuer, k } = await deviceWithAReplacedKey();
  await device.change(k.id, { notes: "another note" });
  fake.next(lineOfThePutOf(k.id), answeredWith(400));

  await changes.alarm();

  assert.deepEqual(issuer.linesOf("DELETE /keys"), []);
  assert.equal(await triedAtIn(changes, k.id), undefined);
});

test("the replaced key is ended with the maker of its account, and none is asked for with another", async () => {
  const { changes, device, issuer, k, m } = await deviceWithAReplacedKey();
  issuer.takes("maker-of-another", anotherAccount);
  await device.takeOut(m.id);
  await device.add(makerOfTheTests({ password: "maker-of-another" }), m);

  await changes.alarm();

  assert.deepEqual(
    issuer.linesOf("DELETE /keys").map(({ value }) => value),
    ["maker-key-1"],
  );
  assert.deepEqual((await changes.stands(k.id)).listed, ["present-key"]);
});

test("the keys of an entry that a person deleted are not ended", async () => {
  const { changes, device, issuer, k } = await deviceWithAReplacedKey();
  await device.takeOut(k.id);

  await changes.alarm();

  assert.deepEqual(issuer.asked, []);
  assert.equal(issuer.doesItTake("old-key-1"), true);
  assert.equal(issuer.doesItTake("present-key"), true);
});

test("a replaced key that is put back loses its end, and the key that the change had made gets one of its own", async () => {
  const k = keyThatIsDue();
  const { changes, device, issuer } = await oneDeviceWithKeys(
    k,
    makerOfTheTests(),
  );
  await changes.alarm();
  device.fake.advance(milliseconds.of(3 * oneDay));
  await device.change(k.id, {
    password: "old-key-1",
    passwordChangedAt: new Date(startOfTheTests + 3 * oneDay).toISOString(),
  });

  await changes.alarm();
  const listed = keysAtTheIssuerIn(await device.entryOf(k.id));
  await changes.alarmAfter(timeAgo.of(7 * oneDay + oneMinute));

  assert.deepEqual(
    listed.map(({ password, until }) => [password, until !== undefined]),
    [
      ["new-key-1", true],
      ["old-key-1", false],
    ],
  );
  assert.equal(issuer.doesItTake("old-key-1"), true);
  assert.equal(issuer.doesItTake("new-key-1"), false);
});

test("a key that the vault had made and a person replaced ends seven days after the alarm that finds it so", async () => {
  const k = keyThatIsDue({
    password: "key-of-the-person",
    passwordChangedAt: agoFromTheStart(timeAgo.of(oneDay)),
    keysAtTheIssuer: [presentKey],
  });
  const { changes, device, fake, issuer } = await oneDeviceWithKeys(
    k,
    makerOfTheTests(),
  );
  issuer.takes("present-key");
  const time = new Date(Number(fake.now())).toISOString();

  await changes.alarm();
  const [found] = keysAtTheIssuerIn(await device.entryOf(k.id));
  await changes.alarmAfter(sevenDays);

  assert.equal(
    found?.until,
    new Date(Date.parse(time) + 7 * oneDay).toISOString(),
  );
  assert.equal(issuer.doesItTake("present-key"), false);
});

test("a replaced key whose value a second entry uses is ended only after that entry was deleted, and has no try before", async () => {
  const { changes, device, issuer, k } = await deviceWithAReplacedKey();
  const second = keyThatIsDue({ change: undefined });
  await device.add(second);

  await changes.alarm();
  const isTakenAtFirst = issuer.doesItTake("old-key-1");
  const triedAt = await triedAtIn(changes, k.id);
  await device.takeOut(second.id);
  await changes.alarm();

  assert.equal(isTakenAtFirst, true);
  assert.equal(triedAt, undefined);
  assert.equal(issuer.doesItTake("old-key-1"), false);
});

test("a key that the issuer still takes for 30 seconds after its end is asked about every five seconds and leaves the list without a try", async () => {
  const { changes, fake, issuer, k } = await deviceWithAReplacedKey();
  const times = new Array<string>();
  issuer.at("DELETE /keys", async () => new Response(null, { status: 204 }));
  issuer.at(
    "GET /about",
    async () => {
      const passed = Number(fake.now()) - startOfTheTests;
      times.push(`${Math.floor(passed / 1_000)}`);
      return passed < 30_000 ? undefined : new Response(null, { status: 401 });
    },
    "old-key-1",
  );

  await changes.alarm();

  assert.deepEqual(times, ["0", "0", "5", "10", "15", "20", "25", "30"]);
  assert.deepEqual((await changes.stands(k.id)).listed, ["present-key"]);
});

test("a replaced key that a person ended leaves the list without a request that ends one", async () => {
  const { changes, issuer, k } = await deviceWithAReplacedKey();
  issuer.refuses("old-key-1");

  await changes.alarm();

  assert.deepEqual(issuer.linesOf("DELETE /keys"), []);
  assert.deepEqual((await changes.stands(k.id)).listed, ["present-key"]);
});

test("a key whose identifier nobody knows is tried once a day and stays", async () => {
  const { changes, fake, issuer, k } = await deviceWithAReplacedKey();
  issuer.tellsTheIdentifier = false;
  const times = new Array<string | undefined>();

  const first = new Date(Number(fake.now())).toISOString();
  await changes.alarm();
  times.push(await triedAtIn(changes, k.id));
  await changes.alarmAfter(timeAgo.of(23 * oneHour));
  times.push(await triedAtIn(changes, k.id));
  await changes.alarmAfter(timeAgo.of(oneHour));
  times.push(await triedAtIn(changes, k.id));

  const third = new Date(Date.parse(first) + oneDay).toISOString();
  assert.deepEqual(times, [first, first, third]);
  assert.equal(issuer.doesItTake("old-key-1"), true);
});

test("a key without a maker has a try, and is ended a day later when a maker of its account is there again", async () => {
  const { changes, device, issuer, k, m } = await deviceWithAReplacedKey();
  await device.takeOut(m.id);
  await changes.alarm();
  const triedAt = await triedAtIn(changes, k.id);
  await device.add(m);

  await changes.alarmAfter(timeAgo.of(oneDay));

  assert.notEqual(triedAt, undefined);
  assert.equal(issuer.doesItTake("old-key-1"), false);
  assert.deepEqual((await changes.stands(k.id)).listed, ["present-key"]);
});

test("a key that the issuer said it ended and still takes is asked about for two minutes, has a try, and leaves the list a day later", async () => {
  const { changes, fake, issuer, k } = await deviceWithAReplacedKey();
  issuer.at("DELETE /keys", async () => new Response(null, { status: 204 }));

  await changes.alarm();
  const passed = Number(fake.now()) - startOfTheTests;
  const triedAt = await triedAtIn(changes, k.id);
  issuer.refuses("old-key-1");
  await changes.alarmAfter(timeAgo.of(oneDay));

  assert.equal(Math.floor(passed / 1_000), 120);
  assert.notEqual(triedAt, undefined);
  assert.deepEqual((await changes.stands(k.id)).listed, ["present-key"]);
});

test("a key at an issuer that is away has a try, and is ended a day later and not before", async () => {
  const { changes, issuer, k } = await deviceWithAReplacedKey();
  issuer.at("GET /about", statusAlone(503));
  await changes.alarm();
  const atFirst = await triedAtIn(changes, k.id);
  issuer.at("GET /about", null);

  await changes.alarmAfter(timeAgo.of(10 * oneMinute));
  const atTheSecond = await triedAtIn(changes, k.id);
  await changes.alarmAfter(timeAgo.of(oneDay - 10 * oneMinute));

  assert.notEqual(atFirst, undefined);
  assert.equal(atTheSecond, atFirst);
  assert.equal(issuer.doesItTake("old-key-1"), false);
});

test("the replaced key of a key that became one of a shop has a try without a request", async () => {
  const { changes, issuer, k } = await deviceWithAReplacedKey({
    notes: "smplst",
  });

  await changes.alarm();

  assert.deepEqual(issuer.asked, []);
  assert.notEqual(await triedAtIn(changes, k.id), undefined);
});

test("two replaced keys of one entry are ended at one alarm", async () => {
  const { changes, issuer, k } = await deviceWithAReplacedKey({
    keysAtTheIssuer: [
      presentKey,
      replacedKey,
      { ...replacedKey, password: "older-key" },
    ],
  });
  issuer.takes("older-key");

  await changes.alarm();

  assert.equal(issuer.doesItTake("older-key"), false);
  assert.deepEqual((await changes.stands(k.id)).listed, ["present-key"]);
});

test("a key that becomes the present one while its end is prepared is not ended", async () => {
  const { changes, device, issuer, k } = await deviceWithAReplacedKey();
  issuer.at(
    "GET /about",
    async () => {
      await device.change(k.id, { password: "old-key-1" });
      return undefined;
    },
    "maker-key-1",
  );

  await changes.alarm();

  assert.deepEqual(issuer.linesOf("DELETE /keys"), []);
  assert.equal(await triedAtIn(changes, k.id), undefined);
});

test("three days after a change its replaced key is there still, and four days later it is not", async () => {
  const k = keyThatIsDue();
  const { changes, issuer } = await oneDeviceWithKeys(k, makerOfTheTests());
  issuer.tellsTheIdentifier = true;
  await changes.alarm();
  await changes.alarmAfter(threeDays);
  const isTaken = issuer.doesItTake("old-key-1");
  await changes.alarmAfter(fourDays);
  await changes.alarmAfter(timeAgo.of(10 * oneMinute));

  assert.equal(isTaken, true);
  assert.equal(issuer.doesItTake("old-key-1"), false);
});
