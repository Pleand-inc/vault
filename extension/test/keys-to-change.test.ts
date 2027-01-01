import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";

import { issuersOfTheBuild } from "chrome-vault/src/issuers";
import type { Entry } from "chrome-vault/src/vault";
import { answeredWith } from "chrome-vault/test/account-pages";
import {
  agoFromTheStart,
  oneDay,
  oneHour,
  timeAgo,
} from "chrome-vault/test/changing-devices";
import type { TimeAgo } from "chrome-vault/test/changing-devices";
import {
  addressOfTheKeys,
  KeyChangesOfADevice,
  companyWithKeys,
  issuerOfKAndM,
  keyThatIsDue,
  makerOfTheTests,
  oneDeviceWithKeys,
  twoDevicesWithKeys,
} from "chrome-vault/test/changing-keys";
import {
  aThirdMemberIn,
  thirdLeaves,
} from "chrome-vault/test/entries-in-a-company";
import { MatchingDevice } from "chrome-vault/test/match-devices";

const yesterday = agoFromTheStart(timeAgo.of(oneDay));

test("a build knows the issuer of the tests and no other", () => {
  assert.deepEqual(Object.keys(issuersOfTheBuild({ fetch })), ["test-issuer"]);
});

const lastChanges = {
  "30 days and changed 29 days and 23 hours ago": {
    days: 30,
    ago: timeAgo.of(30 * oneDay - oneHour),
    made: 0,
  },
  "30 days and changed 30 days ago": {
    days: 30,
    ago: timeAgo.of(30 * oneDay),
    made: 1,
  },
  "90 days and changed 89 days ago": {
    days: 90,
    ago: timeAgo.of(89 * oneDay),
    made: 0,
  },
  "90 days and changed 90 days ago": {
    days: 90,
    ago: timeAgo.of(90 * oneDay),
    made: 1,
  },
} satisfies Record<string, { days: 30 | 90; ago: TimeAgo; made: 0 | 1 }>;

for (const [what, { days, ago, made }] of Object.entries(lastChanges))
  test(`the alarm makes ${made} new keys for a key with a period of ${what}`, async () => {
    const { changes, issuer } = await oneDeviceWithKeys(
      keyThatIsDue({
        change: { issuer: "test-issuer", days },
        passwordChangedAt: agoFromTheStart(ago),
      }),
      makerOfTheTests(),
    );

    await changes.alarm();

    assert.equal(issuer.linesOf("POST /keys").length, made);
  });

test("a key without a last change and one with the mark are due, and one of yesterday and one without a period are not", async () => {
  const keys = [
    keyThatIsDue({ password: "never", passwordChangedAt: undefined }),
    keyThatIsDue({
      password: "marked",
      passwordChangedAt: yesterday,
      passwordToChangeSince: yesterday,
    }),
    keyThatIsDue({ password: "of-yesterday", passwordChangedAt: yesterday }),
    keyThatIsDue({
      password: "without-a-period",
      change: undefined,
      passwordToChangeSince: yesterday,
    }),
  ];
  const { changes, device, issuer } = await oneDeviceWithKeys(
    ...keys,
    makerOfTheTests(),
  );
  for (const { password } of keys) issuer.takes(password);
  const before = await device.entries();

  await changes.alarm();

  const after = await device.entries();
  assert.deepEqual(
    after.slice(0, 2).map(({ password }) => password),
    ["new-key-1", "new-key-2"],
  );
  assert.deepEqual(after.slice(2), before.slice(2));
});

test("no question about the second key goes out while the issuer lets the one about the first wait", async () => {
  const k = keyThatIsDue();
  const second = keyThatIsDue({ password: "old-key-2" });
  const { changes, issuer } = await oneDeviceWithKeys(
    k,
    second,
    makerOfTheTests(),
  );
  issuer.takes("old-key-2");
  const askedMeanwhile = new Array<string>();
  issuer.at(
    "GET /about",
    async () => {
      for (let turn = 0; turn < 50; turn += 1) await nextTurn();
      askedMeanwhile.push(...issuer.asked.map(({ value }) => value));
      return undefined;
    },
    "old-key-1",
  );

  await changes.alarm();

  assert.deepEqual(askedMeanwhile, ["old-key-1"]);
  assert.equal((await changes.stands(k.id)).password, "new-key-1");
  assert.equal((await changes.stands(second.id)).password, "new-key-2");
});

const maker = makerOfTheTests();
const newer = keyThatIsDue({ change: undefined });

const filesWithoutAChange = {
  "the old entry of a move": [
    keyThatIsDue({ movedTo: newer.id }),
    newer,
    maker,
  ],
  "a key of a host that the issuer does not serve": [
    keyThatIsDue({ url: "https://localhost:47320/" }),
    maker,
  ],
  "keys whose change names no issuer of the build": [
    keyThatIsDue({
      url: "https://api.example.com/",
      change: { issuer: "https://api.example.com", days: 30 },
    }),
    keyThatIsDue({
      url: "https://api.example.com/",
      change: { issuer: "gone", days: 30 },
    }),
    keyThatIsDue({ url: "https://api.example.com/", password: "third" }),
    makerOfTheTests({ url: "https://api.example.com/" }),
    maker,
  ],
  "a maker that holds a period": [
    makerOfTheTests({ change: { issuer: "test-issuer", days: 30 } }),
  ],
  "a key with the scheme sigv4": [keyThatIsDue({ scheme: "sigv4" }), maker],
  "a value that names the host of the issuer": [
    keyThatIsDue({ url: "", scheme: "variable", password: addressOfTheKeys }),
    maker,
  ],
  "a key without any maker": [keyThatIsDue()],
  "a key with the word of a shop in its name": [
    keyThatIsDue({ title: "SAMPLEMALL1 key" }),
    maker,
  ],
  "a key with the word of a shop in its note": [
    keyThatIsDue({ notes: "of smplst" }),
    maker,
  ],
  "a key whose maker is of a shop": [
    keyThatIsDue(),
    makerOfTheTests({ title: "smplst" }),
  ],
  "a key whose value another entry holds": [
    keyThatIsDue(),
    keyThatIsDue({ environment: "staging", change: undefined }),
    maker,
  ],
} satisfies Record<string, Entry[]>;

for (const [what, entries] of Object.entries(filesWithoutAChange))
  test(`the alarm asks no issuer and leaves the file for ${what}`, async () => {
    const { changes, device, issuer } = await oneDeviceWithKeys(...entries);
    const before = JSON.stringify(device.file());

    await changes.alarm();

    assert.deepEqual(issuer.asked, []);
    assert.equal(JSON.stringify(device.file()), before);
  });

test("a key is changed once the other entry with its value was deleted", async () => {
  const k = keyThatIsDue();
  const other = keyThatIsDue({ environment: "staging", change: undefined });
  const { changes, device } = await oneDeviceWithKeys(k, other, maker);
  await changes.alarm();
  const atFirst = (await changes.stands(k.id)).password;
  await device.takeOut(other.id);

  await changes.alarm();

  assert.equal(atFirst, "old-key-1");
  assert.equal((await changes.stands(k.id)).password, "new-key-1");
});

test("the old entry of the move of a key holds its value and does not stop its change", async () => {
  const k = keyThatIsDue();
  const { changes } = await oneDeviceWithKeys(
    keyThatIsDue({ movedTo: k.id }),
    k,
    maker,
  );

  await changes.alarm();

  assert.equal((await changes.stands(k.id)).password, "new-key-1");
});

test("a locked vault changes no key", async () => {
  const { changes, device, issuer } = await oneDeviceWithKeys(
    keyThatIsDue(),
    maker,
  );
  const before = JSON.stringify(device.file());
  device.isLocked = true;

  await changes.alarm();

  assert.deepEqual(issuer.asked, []);
  assert.equal(JSON.stringify(device.file()), before);
});

const anHourAgo = agoFromTheStart(timeAgo.of(oneHour));

const keysOfADeviceAlone = {
  "is due and holds a key to end": keyThatIsDue({
    keysAtTheIssuer: [
      { issuer: "test-issuer", password: "replaced", until: anHourAgo },
    ],
  }),
  "holds the value of a change that was cut": keyThatIsDue({
    keyBeingMade: {
      issuer: "test-issuer",
      name: "vault-20261222-0123456789abcdef",
      since: anHourAgo,
      id: "id-of-new-key-1",
      password: "new-key-1",
    },
  }),
};

for (const [what, key] of Object.entries(keysOfADeviceAlone))
  test(`a device that never was connected asks nobody about a key that ${what}`, async () => {
    const { fake } = await oneDeviceWithKeys();
    const device = new MatchingDevice(fake);
    await device.hold([key, maker]);
    const issuer = issuerOfKAndM();
    const before = JSON.stringify(device.file());
    const asked = fake.asked.length;

    await new KeyChangesOfADevice(device, issuer).alarm();

    assert.deepEqual(issuer.asked, []);
    assert.equal(fake.asked.length, asked);
    assert.equal(JSON.stringify(device.file()), before);
  });

test("a device takes the value that another device set instead of making a further key", async () => {
  const k = keyThatIsDue();
  const { changes, changesOfD2, issuer } = await twoDevicesWithKeys(k, maker);
  await changesOfD2.alarm();

  await changes.alarm();

  assert.equal((await changes.stands(k.id)).password, "new-key-1");
  assert.equal(issuer.linesOf("POST /keys").length, 1);
});

test("a match that does not go to its end begins no change, and the first that does begins it", async () => {
  const k = keyThatIsDue();
  const { changes, fake, issuer } = await oneDeviceWithKeys(k, maker);
  fake.next("GET /api/entries", answeredWith(503));
  await changes.alarm();
  const askedAtFirst = issuer.asked.length;

  await changes.alarm();

  assert.equal(askedAtFirst, 0);
  assert.equal((await changes.stands(k.id)).password, "new-key-1");
});

test("a device that has not got the words of the shops changes no key", async () => {
  const { changes, fake, issuer } = await oneDeviceWithKeys();
  const k = keyThatIsDue({ title: "SAMPLEMALL1 key" });
  await changes.device.add(k, maker);
  for (const name of changes.device.pages.storage.data.keys())
    if (name.startsWith("words-of-the-shops/"))
      changes.device.pages.storage.data.delete(name);
  fake.next("GET /api/words-of-the-shops", answeredWith(503));

  await changes.alarm();

  assert.deepEqual(issuer.asked, []);
  assert.equal((await changes.stands(k.id)).password, "old-key-1");
});

test("a key of a company is changed with a maker of the company by a device that shares its entries", async () => {
  const { changesOfE1, company, d1, e1, fake, issuer } = await companyWithKeys(
    keyThatIsDue(),
    maker,
  );
  await aThirdMemberIn(fake, company, d1);
  thirdLeaves(fake, company);
  await d1.match();
  const wrappings = company.wrappings.splice(0);

  await changesOfE1.alarm();
  assert.deepEqual(issuer.asked, []);
  company.wrappings.push(...wrappings);
  fake.next(`GET /api/companies/${company.id}/entries`, answeredWith(503));
  await changesOfE1.alarm();
  assert.deepEqual(issuer.asked, []);
  await changesOfE1.alarm();

  assert.equal(
    (await e1.entries()).find(({ title }) => title === "db-dev")?.password,
    "new-key-1",
  );
});

test("a key of a company is not changed with a maker of the person, and counts no failure", async () => {
  const k = keyThatIsDue();
  const { changes, d1, issuer } = await companyWithKeys(k);
  await d1.add(maker);
  await d1.match();

  await changes.alarm();

  assert.deepEqual(issuer.asked, []);
  assert.equal((await changes.stands(k.id)).failure, null);
});
