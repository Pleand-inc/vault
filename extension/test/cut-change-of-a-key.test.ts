import assert from "node:assert/strict";
import { test } from "node:test";

import type { Entry } from "chrome-vault/src/vault";
import { answeredWith } from "chrome-vault/test/account-pages";
import {
  agoFromTheStart,
  oneDay,
  startOfTheTests,
  timeAgo,
} from "chrome-vault/test/changing-devices";
import {
  keyThatIsDue,
  makerOfTheTests,
  oneDeviceWithKeys,
  twoDevicesWithKeys,
} from "chrome-vault/test/changing-keys";
import { anotherAccount, statusAlone } from "chrome-vault/test/test-issuer";
import type { TestIssuer } from "chrome-vault/test/test-issuer";

const oneMinute = 60_000;
const name = "vault-20261222-0123456789abcdef";

const cutAfterTheName = {
  issuer: "test-issuer",
  name,
  since: agoFromTheStart(timeAgo.of(15 * oneMinute)),
};

const cutAfterTheValue = {
  ...cutAfterTheName,
  id: "id-of-made-key",
  password: "made-key",
};

function hasMadeTheKey(issuer: TestIssuer) {
  issuer.takes("made-key");
  for (const key of issuer.keys) if (key.value === "made-key") key.name = name;
}

async function deviceWithACutChange(
  keyBeingMade: typeof cutAfterTheName,
  ...makers: Entry[]
) {
  const k = keyThatIsDue({ keyBeingMade });
  const devices = await oneDeviceWithKeys(...makers, k);
  hasMadeTheKey(devices.issuer);
  return { ...devices, k };
}

test("a change that was cut after its value was written goes on at 15 minutes on another device, and not before", async () => {
  const k = keyThatIsDue();
  const { changes, changesOfD2, d1, issuer } = await twoDevicesWithKeys(
    k,
    makerOfTheTests(),
  );
  issuer.at(
    "GET /about",
    async () => {
      d1.isLocked = true;
      return new Response(null, { status: 401 });
    },
    "new-key-1",
  );
  await changes.alarm();
  issuer.at("GET /about", null, "new-key-1");

  await changesOfD2.alarmAfter(timeAgo.of(14 * oneMinute - 5_000));
  const before = await changesOfD2.stands(k.id);
  await changesOfD2.alarmAfter(timeAgo.of(oneMinute));

  assert.deepEqual(
    [before.password, before.failure, before.listed],
    ["old-key-1", null, []],
  );
  const { password, being } = await changesOfD2.stands(k.id);
  assert.deepEqual({ password, being }, { password: "new-key-1", being: null });
  assert.equal(issuer.linesOf("POST /keys").length, 1);
});

for (const [what, being] of Object.entries({
  "with its value": cutAfterTheValue,
  "with its name alone": cutAfterTheName,
}))
  test(`a change that was cut ${what} stays while a match does not go to its end`, async () => {
    const { changes, fake, issuer, device } = await deviceWithACutChange(
      being,
      makerOfTheTests(),
    );
    fake.next("GET /api/entries", answeredWith(503));
    const before = JSON.stringify(device.file());

    await changes.alarm();

    assert.deepEqual(issuer.asked, []);
    assert.equal(JSON.stringify(device.file()), before);
  });

test("a key whose answer was lost is found by its name with the maker of its account and ended, and a day later another one is made", async () => {
  const { changes, issuer, k } = await deviceWithACutChange(
    cutAfterTheName,
    makerOfTheTests({ password: "maker-of-another" }),
    makerOfTheTests(),
  );
  issuer.takes("maker-of-another", anotherAccount);

  await changes.alarm();
  const { failure, ...stands } = await changes.stands(k.id);
  const isTaken = issuer.doesItTake("made-key");
  await changes.alarmAfter(timeAgo.of(oneDay));

  assert.equal(isTaken, false);
  assert.deepEqual(stands, { password: "old-key-1", being: null, listed: [] });
  assert.equal(failure?.count, 1);
  assert.equal(failure?.why, undefined);
  assert.equal((await changes.stands(k.id)).password, "new-key-1");
});

test("a change that was cut before the issuer was asked ends no key and counts a failure", async () => {
  const k = keyThatIsDue({ keyBeingMade: cutAfterTheName });
  const { changes, issuer } = await oneDeviceWithKeys(k, makerOfTheTests());

  await changes.alarm();

  assert.deepEqual(issuer.linesOf("DELETE /keys"), []);
  const { being, failure } = await changes.stands(k.id);
  assert.deepEqual([being, failure?.count], [null, 1]);
});

test("a search that the issuer does not answer leaves the name for the next alarm", async () => {
  const { changes, issuer, k } = await deviceWithACutChange(
    cutAfterTheName,
    makerOfTheTests(),
  );
  issuer.at("GET /keys", statusAlone(503));
  await changes.alarm();
  const { being } = await changes.stands(k.id);
  issuer.at("GET /keys", null);

  await changes.alarm();

  assert.equal(being?.name, name);
  assert.equal(issuer.doesItTake("made-key"), false);
  assert.equal((await changes.stands(k.id)).being, null);
});

test("a cut change without a maker keeps its name until a maker is there again", async () => {
  const { changes, device, issuer, k } =
    await deviceWithACutChange(cutAfterTheName);
  await changes.alarm();
  const { being } = await changes.stands(k.id);
  await device.add(makerOfTheTests());

  await changes.alarm();

  assert.equal(being?.name, name);
  assert.equal(issuer.doesItTake("made-key"), false);
  assert.equal((await changes.stands(k.id)).being, null);
});

const withAValueOfAPerson = {
  password: "key-of-the-person",
  passwordChangedAt: agoFromTheStart(timeAgo.of(oneMinute)),
};

const calledOff = {
  "with its value and turned off": {
    being: cutAfterTheValue,
    fields: { change: undefined },
    password: "old-key-1",
  },
  "with its name alone and turned off": {
    being: cutAfterTheName,
    fields: { change: undefined },
    password: "old-key-1",
  },
  "with its value and made one of a shop": {
    being: cutAfterTheValue,
    fields: { notes: "of smplst" },
    password: "old-key-1",
  },
  "with its value and given another by a person": {
    being: cutAfterTheValue,
    fields: withAValueOfAPerson,
    password: "key-of-the-person",
  },
};

for (const [what, { being, fields, password }] of Object.entries(calledOff))
  test(`a change that was cut ${what} leaves the present value and counts no failure`, async () => {
    const { changes, device, issuer, k } = await deviceWithACutChange(
      being,
      makerOfTheTests(),
    );
    issuer.takes("key-of-the-person");
    await device.change(k.id, fields);

    await changes.alarm();

    const { listed: _listed, ...stands } = await changes.stands(k.id);
    assert.deepEqual(stands, { password, being: null, failure: null });
  });

test("the key of a cut change that a person gave another value is ended", async () => {
  const { changes, device, issuer, k } = await deviceWithACutChange(
    cutAfterTheValue,
    makerOfTheTests(),
  );
  issuer.takes("key-of-the-person");
  await device.change(k.id, withAValueOfAPerson);

  await changes.alarm();
  await changes.alarmAfter(timeAgo.of(10 * oneMinute));

  assert.equal(issuer.doesItTake("made-key"), false);
  assert.equal(issuer.doesItTake("key-of-the-person"), true);
});

test("a cut change of a key that the issuer refuses fails with its reason and has the new key ended", async () => {
  const { changes, issuer, k } = await deviceWithACutChange(
    cutAfterTheValue,
    makerOfTheTests(),
  );
  issuer.refuses("old-key-1");

  await changes.alarm();

  const { failure, listed, password } = await changes.stands(k.id);
  assert.deepEqual(failure, {
    at: new Date(startOfTheTests).toISOString(),
    count: 1,
    why: "key-refused",
  });
  assert.deepEqual([password, listed], ["old-key-1", ["made-key"]]);
});
