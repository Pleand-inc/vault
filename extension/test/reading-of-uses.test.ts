import assert from "node:assert/strict";
import { test } from "node:test";

import type { Entry } from "chrome-vault/src/vault";
import { lost } from "chrome-vault/test/account-pages";
import { timeAgo } from "chrome-vault/test/changing-devices";
import { entryOf } from "chrome-vault/test/match-devices";
import {
  addressOfTheVault,
  lineOfOrgOne,
  lineOfTheKeysOfAPerson,
  lineOfTheOrganizations,
  lineOfTheQuestion,
  ofTheWholeOfOrgOne,
  ofU,
  ofW,
  orgOne,
  orgTwo,
} from "chrome-vault/test/neon-of-the-tests";
import {
  aServer,
  addressOfNeon,
  anotherServer,
  companyWithNeon,
  deviceWithNeon,
  deviceWithoutAnAccount,
  keyOfNeon,
  makerOfNeon,
  oneDay,
  oneHour,
  oneMinute,
  timeOn,
  twoDevicesWithNeon,
  whileTheTimersRun,
} from "chrome-vault/test/uses-of-devices";
import type { UsesOfADevice } from "chrome-vault/test/uses-of-devices";

const anHour = timeAgo.of(oneHour);
const statusesOfARefusal = [401, 403, 404];
const interfaceOfNeon = "https://console.neon.tech/api/v2/";

const fromWhereItWasUsed = async (uses: UsesOfADevice, { id }: Entry) =>
  (await uses.lines(id)).map(({ from }) => from);

async function eachHourOfADay(uses: UsesOfADevice) {
  await uses.alarm();
  for (let hour = 1; hour <= 25; hour += 1) await uses.alarmAfter(anHour);
}

for (const [name, deviceWith] of [
  ["a connected device", deviceWithNeon],
  ["a device without an account", deviceWithoutAnAccount],
] as const)
  test(`${name} holds the line of a use of ten minutes before the alarm`, async () => {
    const n = keyOfNeon();
    const { neon, uses, fake } = await deviceWith(n, makerOfNeon());
    const used = new Date(timeOn(fake).getTime() - 10 * oneMinute);
    neon.wasUsed("key-1", { from: aServer, at: used });

    await uses.alarm();

    assert.deepEqual(await uses.lines(n.id), [
      {
        key: "org-one/101",
        name: "chat-1",
        from: aServer,
        day: "2026-12-26",
        first: used.toISOString(),
        last: used.toISOString(),
      },
    ]);
  });

test("no request goes to Neon for a key of another host, a key with the scheme sigv4, a login and an entry that was moved", async () => {
  const kept = keyOfNeon({ title: "kept" });
  const { neon, uses } = await deviceWithNeon(
    makerOfNeon(),
    keyOfNeon({ url: "https://api.example.com/" }),
    keyOfNeon({ scheme: "sigv4" }),
    { ...entryOf("login", "key-1"), url: addressOfNeon },
    keyOfNeon({ movedTo: kept.id }),
    { ...kept, url: "https://api.example.com/" },
  );

  await uses.alarm();

  assert.deepEqual(neon.asked, []);
});

test("no request goes to Neon for a key without a maker in its place and at its host", async () => {
  const alone = await deviceWithNeon(keyOfNeon());
  const ofACompany = await companyWithNeon(makerOfNeon());
  await ofACompany.d1.add(keyOfNeon());
  const elsewhere = await deviceWithNeon(
    keyOfNeon(),
    makerOfNeon({ url: "https://api.example.com/" }),
  );

  for (const { neon, uses } of [alone, ofACompany, elsewhere]) {
    await uses.alarm();

    assert.deepEqual(neon.asked, []);
  }
});

test("a key of a project, one of the whole organization and one of the person each hold the line of their use, and each list is asked for once", async () => {
  const n = keyOfNeon();
  const ofTheOrganization = keyOfNeon({ password: "key-2" });
  const ofThePerson = keyOfNeon({ password: "key-3" });
  const { neon, uses } = await deviceWithNeon(
    n,
    ofTheOrganization,
    ofThePerson,
    makerOfNeon(),
  );
  neon.takes("key-2", ofTheWholeOfOrgOne, "whole");
  neon.takes("key-3", ofU, "own");
  for (const value of ["key-1", "key-2", "key-3"])
    neon.isUsedFrom(value, aServer);

  await uses.alarmAfter(anHour);

  for (const key of [n, ofTheOrganization, ofThePerson])
    assert.deepEqual(await fromWhereItWasUsed(uses, key), [aServer]);
  assert.deepEqual(neon.linesWith("maker-key-1"), [
    lineOfTheKeysOfAPerson,
    lineOfTheOrganizations,
    lineOfOrgOne,
  ]);
});

test("a maker of another person before the maker that sees the key leaves the line of the use to be written", async () => {
  const n = keyOfNeon();
  const { neon, uses } = await deviceWithNeon(
    makerOfNeon({ password: "maker-key-w" }),
    n,
    makerOfNeon(),
  );
  neon.takes("maker-key-w", ofW);
  neon.isUsedFrom("key-1", aServer);

  await uses.alarmAfter(anHour);

  assert.deepEqual(await fromWhereItWasUsed(uses, n), [aServer]);
});

for (const status of statusesOfARefusal)
  test(`a maker whose requests Neon refuses with ${status} sees nothing, and the next maker reads the use`, async () => {
    const n = keyOfNeon();
    const { neon, uses } = await deviceWithNeon(
      makerOfNeon({ password: "maker-key-refused" }),
      n,
      makerOfNeon(),
    );
    neon.takes("maker-key-refused", ofU);
    neon.at(lineOfTheKeysOfAPerson, async ({ value }) =>
      value === "maker-key-refused"
        ? new Response("{}", { status })
        : undefined,
    );
    neon.isUsedFrom("key-1", aServer);

    await uses.alarmAfter(anHour);

    assert.deepEqual(await fromWhereItWasUsed(uses, n), [aServer]);
    assert.deepEqual(neon.linesWith("maker-key-refused"), [
      lineOfTheKeysOfAPerson,
    ]);
  });

test("two makers of one person each ask once for the list of the organization, and the use is one line", async () => {
  const n = keyOfNeon();
  const { neon, uses } = await deviceWithNeon(
    n,
    makerOfNeon(),
    makerOfNeon({ password: "maker-key-2" }),
  );
  neon.takes("maker-key-2", ofU);
  neon.isUsedFrom("key-1", aServer);

  await uses.alarmAfter(anHour);

  assert.deepEqual(await fromWhereItWasUsed(uses, n), [aServer]);
  for (const maker of ["maker-key-1", "maker-key-2"])
    assert.deepEqual(
      neon.linesWith(maker).filter((line) => line === lineOfOrgOne),
      [lineOfOrgOne],
    );
});

test("a key of the person is read with the maker of the person and one of a company with the maker of the company, and with no other", async () => {
  const n = keyOfNeon();
  const maker = makerOfNeon();
  const ofTheCompany = keyOfNeon({ password: "key-w" });
  const { neon, uses, d1 } = await companyWithNeon(
    ofTheCompany,
    makerOfNeon({ password: "maker-key-w" }),
  );
  await d1.add(n, maker);
  neon.takes("key-w", ofW);
  neon.takes("maker-key-w", ofW);
  neon.isUsedFrom("key-1", aServer);
  neon.isUsedFrom("key-w", anotherServer);

  await uses.alarmAfter(anHour);

  assert.deepEqual(await fromWhereItWasUsed(uses, n), [aServer]);
  assert.deepEqual(await fromWhereItWasUsed(uses, ofTheCompany), [
    anotherServer,
  ]);

  const withoutTheMakerOfThePerson = await companyWithNeon(
    makerOfNeon({ password: "maker-key-1" }),
  );
  await withoutTheMakerOfThePerson.d1.add(n);
  withoutTheMakerOfThePerson.neon.isUsedFrom("key-1", aServer);

  await withoutTheMakerOfThePerson.uses.alarmAfter(anHour);

  assert.deepEqual(
    await fromWhereItWasUsed(withoutTheMakerOfThePerson.uses, n),
    [],
  );
  assert.deepEqual(withoutTheMakerOfThePerson.neon.asked, []);
});

for (const status of statusesOfARefusal)
  test(`an organization whose list Neon answers with ${status} is passed over, and the key of the next one holds the line of its use`, async () => {
    const n = keyOfNeon();
    const { neon, uses } = await deviceWithNeon(n, makerOfNeon());
    neon.organizationsOfU.unshift(orgTwo);
    neon.answersWith("GET /organizations/org-two/api_keys", status);
    neon.isUsedFrom("key-1", aServer);

    await uses.alarmAfter(anHour);

    assert.deepEqual(await fromWhereItWasUsed(uses, n), [aServer]);
  });

for (const [name, ago] of [
  ["weeks before the first alarm", 53 * oneDay + 6 * oneHour],
  ["five minutes before the first alarm", 5 * oneMinute],
] as const)
  test(`a use ${name} is one line with its time and its address, and the key is known by its identifier, its name and the time at which it was made`, async () => {
    const n = keyOfNeon();
    const { neon, uses, fake } = await deviceWithNeon(n, makerOfNeon());
    const at = new Date(timeOn(fake).getTime() - ago);
    const used = at.toISOString();
    neon.wasUsed("key-1", { from: aServer, at });

    await uses.alarm();

    assert.deepEqual(
      (await uses.lines(n.id)).map(({ from, first, last }) => ({
        from,
        first,
        last,
      })),
      [{ from: aServer, first: used, last: used }],
    );
    assert.deepEqual(
      (await uses.seen(n.id)).map(({ id, name: told, madeAt }) => ({
        id,
        name: told,
        madeAt,
      })),
      [
        {
          id: "org-one/101",
          name: "chat-1",
          madeAt: neon.keyOf("key-1").madeAt,
        },
      ],
    );
  });

test("a value is asked about once by two devices, and the question becomes a line on neither", async () => {
  const n = keyOfNeon();
  const { neon, uses, usesOfD2, d1 } = await twoDevicesWithNeon(
    n,
    makerOfNeon(),
  );

  await uses.alarm();
  await d1.match();
  await uses.alarmAfter(anHour);
  await usesOfD2.alarm();

  assert.deepEqual(neon.linesWith("key-1"), [lineOfTheQuestion]);
  assert.deepEqual(await usesOfD2.lines(n.id), []);
  assert.deepEqual(await uses.lines(n.id), []);
  assert.equal(neon.keyOf("key-1").lastUsedFrom, addressOfTheVault);
});

test("a connected device asks about no value while its server is away, and asks at the alarm after the server answers", async () => {
  const n = keyOfNeon();
  const { neon, usesOfD2, fake } = await twoDevicesWithNeon(n, makerOfNeon());
  fake.next("GET /api/entries*", lost);

  await usesOfD2.alarm();
  const askedWhileAway = neon.linesWith("key-1");
  await usesOfD2.alarmAfter(anHour);

  assert.deepEqual(askedWhileAway, []);
  assert.deepEqual(neon.linesWith("key-1"), [lineOfTheQuestion]);
});

test("a value that Neon refuses is asked about again a day later and not before, and holds no line", async () => {
  const n = keyOfNeon({ password: "key-refused" });
  const { neon, uses, fake } = await deviceWithNeon(n, makerOfNeon());
  const times = new Array<string>();
  neon.at(lineOfTheQuestion, async () => {
    times.push(timeOn(fake).toISOString());
    return undefined;
  });

  await eachHourOfADay(uses);

  assert.deepEqual(neon.linesWith("key-refused"), [
    lineOfTheQuestion,
    lineOfTheQuestion,
  ]);
  assert.deepEqual(times, [
    "2026-12-26T06:00:00.000Z",
    "2026-12-27T06:00:00.000Z",
  ]);
  assert.deepEqual(await uses.lines(n.id), []);
  assert.deepEqual(
    (await uses.seen(n.id)).map(({ id }) => id),
    [undefined],
  );
});

test("a value whose number no list holds is asked about again a day later and not before, and holds no line", async () => {
  const n = keyOfNeon();
  const { neon, uses } = await deviceWithNeon(n, makerOfNeon());
  neon.keyOf("key-1").toldAtTheQuestion = { auth_data: "999" };

  await eachHourOfADay(uses);

  assert.deepEqual(neon.linesWith("key-1"), [
    lineOfTheQuestion,
    lineOfTheQuestion,
  ]);
  assert.deepEqual(await uses.lines(n.id), []);
  assert.deepEqual(
    (await uses.seen(n.id)).map(({ id }) => id),
    [undefined],
  );
});

test("a value whose answer comes too late is asked about again a day later and not before, and holds no line", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const n = keyOfNeon();
  const { neon, uses } = await deviceWithNeon(n, makerOfNeon());
  neon.at(lineOfTheQuestion, () => new Promise(() => undefined));

  await whileTheTimersRun(t, eachHourOfADay(uses));

  assert.deepEqual(neon.linesWith("key-1"), [
    lineOfTheQuestion,
    lineOfTheQuestion,
  ]);
  assert.deepEqual(await uses.lines(n.id), []);
});

test("a value about which the vault asked before it locked is known by its identifier a day later, and no request of the vault is a line", async () => {
  const n = keyOfNeon();
  const { neon, uses, device } = await deviceWithNeon(n, makerOfNeon());
  neon.at(lineOfTheQuestion, async () => {
    device.isLocked = true;
    return undefined;
  });

  await uses.alarm();
  const seenAfterTheLock = await uses.seen(n.id);
  device.isLocked = false;
  neon.at(lineOfTheQuestion, null);
  for (let hour = 1; hour <= 25; hour += 1) await uses.alarmAfter(anHour);

  assert.deepEqual(
    seenAfterTheLock.map(({ id }) => id),
    [undefined],
  );
  assert.deepEqual(
    (await uses.seen(n.id)).map(({ id }) => id),
    ["org-one/101"],
  );
  assert.deepEqual(await uses.lines(n.id), []);
});

test("each request of a reading is a GET below the interface of Neon, a value of a key asks for its number alone and that of a maker for the lists alone", async () => {
  const n = keyOfNeon();
  const { neon, uses, device, fake } = await deviceWithNeon(n, makerOfNeon());
  neon.takes("key-2", ofTheWholeOfOrgOne, "chat-2");

  await uses.alarm();
  await device.change(n.id, {
    password: "key-2",
    passwordChangedAt: timeOn(fake).toISOString(),
  });
  await uses.alarmAfter(anHour);
  await uses.alarmAfter(timeAgo.of(40 * oneDay));

  for (const { request } of neon.asked) {
    assert.equal(request.method, "GET");
    assert.ok(request.url.startsWith(interfaceOfNeon));
    assert.deepEqual(
      [request.credentials, request.redirect],
      ["omit", "error"],
    );
  }
  for (const value of ["key-1", "key-2"])
    assert.deepEqual(
      new Set(neon.linesWith(value)),
      new Set([lineOfTheQuestion]),
    );
  assert.deepEqual(
    new Set(neon.linesWith("maker-key-1")),
    new Set([lineOfTheKeysOfAPerson, lineOfTheOrganizations, lineOfOrgOne]),
  );
  assert.deepEqual(
    neon.keys.map(({ value }) => value),
    ["key-1", "maker-key-1", "key-2"],
  );
});

for (const line of [lineOfOrgOne, lineOfTheOrganizations, lineOfTheQuestion])
  test(`a redirect in the answer to ${line} sends nothing to the address that it names, and the key holds no line`, async () => {
    const n = keyOfNeon();
    const { neon, uses } = await deviceWithNeon(n, makerOfNeon());
    neon.isUsedFrom("key-1", aServer);
    neon.at(line, async () =>
      Response.redirect("https://elsewhere.example/api/v2/auth", 307),
    );

    await uses.alarmAfter(anHour);

    assert.deepEqual(await uses.lines(n.id), []);
    assert.deepEqual(
      neon.asked.filter(({ request }) => request.url.includes("elsewhere")),
      [],
    );
  });

test("an organization and a number whose text would lead to another address are put into no address", async () => {
  const n = keyOfNeon();
  const named = await deviceWithNeon(n, makerOfNeon());
  named.neon.organizationsOfU.unshift("../users/me");
  const numbered = await deviceWithNeon(n, makerOfNeon());
  numbered.neon.keyOf("key-1").toldAtTheQuestion = { auth_data: "../101" };

  for (const { neon, uses } of [named, numbered]) {
    await uses.alarm();
    await uses.alarmAfter(anHour);

    assert.deepEqual(
      neon.asked
        .map(({ request }) => request.url)
        .filter((address) => /\.\.|%2e/iu.test(address)),
      [],
    );
    assert.deepEqual(
      neon.linesWith("maker-key-1").filter((line) => line.includes(orgOne))
        .length > 0,
      true,
    );
  }
});
