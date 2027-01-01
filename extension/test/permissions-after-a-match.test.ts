import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import { base64UrlOf } from "chrome-vault/src/base64url";
import { newKeyPairs, publicKeysOf } from "chrome-vault/src/device-keys";
import { version } from "chrome-vault/src/kinds-of-numbers";
import type { Entry } from "chrome-vault/src/vault";
import { answeredWith, linesOf, lost } from "chrome-vault/test/account-pages";
import {
  descriptionByNode,
  sealByNode,
} from "chrome-vault/test/descriptions-by-node";
import type { PermissionOfTheFake } from "chrome-vault/test/fake-allowed-keys";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import type { Plan } from "chrome-vault/test/fake-server";
import {
  entryOf,
  keptOnTheAccount,
  lineOfThePutOf,
  twoDevicesThatMatched,
} from "chrome-vault/test/match-devices";
import type { MatchingDevice } from "chrome-vault/test/match-devices";
import {
  allowedTo,
  describedIn,
  keyInTheCopyOf,
  lineOfTheEndOfThePermission,
  lineOfThePermissions,
  lineOfThePutOfThePermission,
  placeOf,
} from "chrome-vault/test/permissions-of-a-mac";
import {
  keyOf,
  lineOfTheMacs,
  lineOfTheSettings,
  macBeside,
} from "chrome-vault/test/popup-of-a-device";
import { plain } from "code-checks/values/kind";

async function macWithAPermission(key: Entry = keyOf("first", "old value")) {
  const fake = serverOfTheTests();
  const { one, two } = await twoDevicesThatMatched(fake, [key]);
  const mac = await macBeside(one);
  const keyOfTheAccount = await one.pages.keyOfTheAccount();
  const permission = allowedTo(mac, key.id, keyOfTheAccount);
  return { fake, one, two, mac, key, permission, keyOfTheAccount };
}

const isAboutThePermissions = (line: string) =>
  line.includes("/api/allowed-keys");

const asksAboutThePermissions = async (device: MatchingDevice) =>
  linesOf(await device.asksIn(() => device.match())).filter(
    isAboutThePermissions,
  );

test("a changed key is sealed again for the Mac at the version of its entry, and its description too", async () => {
  const { one, mac, key, permission, keyOfTheAccount } =
    await macWithAPermission();
  await one.change(key.id, {
    title: "renamed",
    password: "new value",
    environment: "staging",
    username: "name of an access key",
  });

  await one.match();

  assert.equal(plain(permission.version), 2);
  assert.deepEqual(keyInTheCopyOf(mac, permission), {
    name: "renamed",
    environment: "staging",
    level: "open",
    kind: "key",
    url: "https://api.example.com/v1",
    scheme: "bearer",
    username: "name of an access key",
    password: "new value",
  });
  assert.deepEqual(describedIn(mac, permission), {
    name: "renamed",
    environment: "staging",
    seal: sealByNode(placeOf(mac, permission), keyOfTheAccount),
  });
});

test("a key that changed twice is sealed for each change", async () => {
  const { one, two, mac, key, permission } = await macWithAPermission();
  await one.change(key.id, { password: "second value" });
  await one.match();
  await one.change(key.id, { password: "third value" });

  await one.match();

  assert.equal(plain(permission.version), 3);
  assert.equal(keyInTheCopyOf(mac, permission).password, "third value");
  assert.deepEqual(await asksAboutThePermissions(two), [lineOfThePermissions]);
});

test("another device seals the key again when the one that changed it did not", async () => {
  const { fake, one, two, mac, key, permission } = await macWithAPermission();
  await one.change(key.id, { password: "new value" });
  fake.next(lineOfThePutOfThePermission(permission.id), lost);
  await one.match();
  assert.equal(plain(permission.version), 1);

  await two.match();

  assert.equal(keyInTheCopyOf(mac, permission).password, "new value");
});

test("a key that did not change is not sealed again", async () => {
  const { one, permission } = await macWithAPermission();

  assert.deepEqual(await asksAboutThePermissions(one), [lineOfThePermissions]);
  assert.equal(permission.sealedKey, "AQ");
});

test("a copy of a later version than that of the device is left", async () => {
  const { fake, one, key, permission } = await macWithAPermission();
  await one.change(key.id, { password: "new value" });
  const later = { ...permission, version: version.of(3) };
  fake.next(lineOfThePermissions, answeredWith(200, { value: [later] }));

  assert.deepEqual(await asksAboutThePermissions(one), [lineOfThePermissions]);
});

test("a change that the server did not take yet is not sealed", async () => {
  const { fake, one, key, permission } = await macWithAPermission();
  await one.change(key.id, { password: "second value" });
  fake.next(lineOfThePutOfThePermission(permission.id), lost);
  await one.match();
  await one.change(key.id, { password: "third value" });
  fake.next(lineOfThePutOf(key.id), answeredWith(403));

  assert.deepEqual(await asksAboutThePermissions(one), [lineOfThePermissions]);
  assert.equal(permission.sealedKey, "AQ");
});

test("no key is sealed for a permission that no device of the account made, and for a description of another place", async () => {
  const { one, mac, key, permission, keyOfTheAccount } =
    await macWithAPermission();
  await one.change(key.id, { password: "new value" });
  const place = placeOf(mac, permission);
  const seal = sealByNode(place, keyOfTheAccount);
  const withTheSeal = (sealed: string | undefined) =>
    descriptionByNode(place, mac.keyOfTheQuestions, sealed);
  const sealedElsewhere = [
    { person: randomUUID() },
    { askingDevice: randomUUID() },
    { id: randomUUID() },
    { entry: randomUUID() },
  ].map((changed) => ({ ...place, ...changed }));
  for (const description of [
    "AQ",
    withTheSeal(undefined),
    withTheSeal("AQ"),
    withTheSeal(sealByNode(place, new Uint8Array(32))),
    ...sealedElsewhere.map((each) =>
      withTheSeal(sealByNode(each, keyOfTheAccount)),
    ),
    ...[...sealedElsewhere, { ...place, version: version.of(2) }].map((each) =>
      descriptionByNode(each, mac.keyOfTheQuestions, seal),
    ),
  ]) {
    permission.description = description;

    assert.deepEqual(await asksAboutThePermissions(one), [
      lineOfThePermissions,
    ]);
  }
  permission.description = withTheSeal(seal);
  assert.equal((await asksAboutThePermissions(one)).length, 2);
});

test("a copy is sealed for no Mac that ended, and for none whose public key the server exchanged", async () => {
  const exchanged = base64UrlOf(publicKeysOf(await newKeyPairs()).encryption);
  for (const changed of [
    { endedAt: new Date() },
    { encryptionPublicKey: exchanged },
  ]) {
    const { fake, one, mac, key, permission } = await macWithAPermission();
    await one.change(key.id, { password: "new value" });
    const devices = mac.person().askingDevices.map((each) => ({
      ...each,
      ...changed,
    }));
    fake.next(lineOfTheMacs, answeredWith(200, { devices }));

    assert.deepEqual(await asksAboutThePermissions(one), [
      lineOfThePermissions,
    ]);
    assert.equal(permission.sealedKey, "AQ");
  }
});

for (const [name, changed] of [
  ["that the person marked as important", { confirmation: "important" }],
  [
    "of a type that the settings of the web call important",
    { type: "customer-data" },
  ],
  ["that became a maker of keys", { level: "maker" }],
  ["whose address no command can use", { url: "http://api.example.com" }],
] satisfies [string, Partial<Entry>][])
  test(`the permission of a key ${name} ends`, async () => {
    const { one, key, permission } = await macWithAPermission();
    await one.change(key.id, changed);

    assert.deepEqual(await asksAboutThePermissions(one), [
      lineOfThePermissions,
      lineOfTheEndOfThePermission(permission.id),
    ]);
    assert.equal(permission.hasEnded, true);
  });

test("the permission of a key whose type the person made important on the web ends, although the key did not change", async () => {
  const { one, mac, permission } = await macWithAPermission({
    ...keyOf("first", "old value"),
    type: "usage-fees",
  });
  mac.personSets({ importantTypes: ["usage-fees"] });

  await one.match();

  assert.equal(permission.hasEnded, true);
});

test("the permission of a key that is asked each time ends although no device of the account made it", async () => {
  const { one, key, permission } = await macWithAPermission();
  permission.description = "AQ";
  await one.change(key.id, { confirmation: "important" });

  await one.match();

  assert.equal(permission.hasEnded, true);
});

test("a type that the settings of the web call usual is left on a device that follows a stricter setting", async () => {
  const { one, mac, key, permission } = await macWithAPermission();
  mac.personSets({ importantTypes: [] });
  await one.change(key.id, { type: "customer-data" });

  assert.deepEqual(await asksAboutThePermissions(one), [lineOfThePermissions]);
  assert.equal(permission.hasEnded, false);
  assert.equal(permission.sealedKey, "AQ");
});

for (const [name, changed] of [
  ["no permission ends", { confirmation: "important" }],
  ["no key is sealed", { password: "new value" }],
] satisfies [string, Partial<Entry>][])
  test(`while the server does not answer for the settings, ${name}`, async () => {
    const { fake, one, key } = await macWithAPermission();
    await one.change(key.id, changed);
    fake.next(lineOfTheSettings, answeredWith(503));

    assert.deepEqual(await asksAboutThePermissions(one), [
      lineOfThePermissions,
    ]);
  });

test("the permission of an entry that the file does not hold as one of the person is left", async () => {
  const { fake, one, key, permission } = await macWithAPermission();
  await one.add(keyOf("second", "value"));
  const important = { confirmation: "important" } satisfies Partial<Entry>;
  await one.change(key.id, { ...important, movedTo: randomUUID() });
  assert.deepEqual(await asksAboutThePermissions(one), [lineOfThePermissions]);

  const ofACompany = { ...keyOf("third", "value"), company: randomUUID() };
  await one.add({ ...ofACompany, ...important });
  for (const entry of [randomUUID(), ofACompany.id]) {
    const listed = { ...permission, entry };
    fake.next(lineOfThePermissions, answeredWith(200, { value: [listed] }));
    assert.deepEqual(await asksAboutThePermissions(one), [
      lineOfThePermissions,
    ]);
  }
});

test("a vault without a key of the person asks for no permission", async () => {
  const fake = serverOfTheTests();
  const { one } = await twoDevicesThatMatched(fake, [
    entryOf("login", "value"),
  ]);
  assert.deepEqual(await asksAboutThePermissions(one), []);

  await one.add({ ...keyOf("first", "value"), movedTo: randomUUID() });

  assert.deepEqual(await asksAboutThePermissions(one), []);
});

test("a match asks for the permissions after the companies, and for the settings of the keys only when it found one", async () => {
  const { one, mac } = await macWithAPermission();
  const withOne = linesOf(await one.asksIn(() => one.match()));
  assert.deepEqual(withOne.slice(withOne.indexOf("GET /api/companies") + 1), [
    lineOfThePermissions,
    lineOfTheSettings,
    "GET /api/offered-keys",
    "GET /api/words-of-the-shops",
  ]);

  mac.person().permissions.length = 0;
  const withNone = linesOf(await one.asksIn(() => one.match()));

  assert.deepEqual(withNone.slice(withNone.indexOf("GET /api/companies") + 1), [
    lineOfThePermissions,
    "GET /api/offered-keys",
    "GET /api/words-of-the-shops",
  ]);
});

const faultsOfTheList = {
  "that knows no permissions": () => answeredWith(404),
  "that fails at the list": () => answeredWith(503),
  "that does not answer for the list": () => lost,
  "whose list holds a permission without a description": (permission) =>
    answeredWith(200, {
      value: [
        permission,
        { ...permission, id: randomUUID(), description: undefined },
      ],
    }),
} satisfies Record<string, (permission: PermissionOfTheFake) => Plan>;

for (const [name, planFor] of Object.entries(faultsOfTheList))
  test(`a server ${name} changes nothing of a match, and the next match seals the key`, async () => {
    const { fake, one, mac, key, permission } = await macWithAPermission();
    await one.change(key.id, { password: "new value" });
    fake.next(lineOfThePermissions, planFor(permission));

    assert.deepEqual(await asksAboutThePermissions(one), [
      lineOfThePermissions,
    ]);
    assert.equal(keptOnTheAccount(fake, key.id).version, 2);
    assert.equal(linesOf(fake.asked).at(-1), "GET /api/words-of-the-shops");

    await one.match();

    assert.equal(keyInTheCopyOf(mac, permission).password, "new value");
  });

for (const [name, lineOf, plan] of [
  [
    "refuses the copy for another version",
    lineOfThePutOfThePermission,
    answeredWith(409, { reason: "another-version", version: 3 }),
  ],
  ["does not find the entry", lineOfThePutOfThePermission, answeredWith(404)],
  ["fails at the copy", lineOfThePutOfThePermission, answeredWith(503)],
  ["does not answer for the copy", lineOfThePutOfThePermission, lost],
  ["fails at the Macs", () => lineOfTheMacs, answeredWith(503)],
] satisfies [string, (id: string) => string, Plan][])
  test(`a server that ${name} changes nothing of a match, and the next match seals the key`, async () => {
    const { fake, one, mac, key, permission } = await macWithAPermission();
    await one.change(key.id, { password: "new value" });
    fake.next(lineOf(permission.id), plan);

    await one.match();

    assert.equal(permission.sealedKey, "AQ");
    assert.equal(keptOnTheAccount(fake, key.id).version, 2);

    await one.match();

    assert.equal(keyInTheCopyOf(mac, permission).password, "new value");
  });

for (const [name, lineOf, changed] of [
  ["the permissions", () => lineOfThePermissions, {}],
  ["the settings of the keys", () => lineOfTheSettings, {}],
  ["the Macs", () => lineOfTheMacs, { password: "new value" }],
  ["the copy", lineOfThePutOfThePermission, { password: "new value" }],
  [
    "the end of a permission",
    lineOfTheEndOfThePermission,
    { confirmation: "important" },
  ],
] satisfies [string, (id: string) => string, Partial<Entry>][])
  test(`a device that the server does not recognize at ${name} marks its connection as ended`, async () => {
    const { fake, one, key, permission } = await macWithAPermission();
    await one.change(key.id, changed);
    fake.next(
      lineOf(permission.id),
      answeredWith(401, { time: Math.floor(plain(fake.now()) / 1000) }),
    );

    await one.match();

    assert.equal((await one.pages.held()).state.kind, "ended");
  });
