import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import {
  changeTheConnection,
  nameOfTheConnectionOf,
} from "chrome-vault/src/connection";
import type { Connection } from "chrome-vault/src/connection";
import {
  countOfBytes,
  version as versionKind,
} from "chrome-vault/src/kinds-of-numbers";
import type { CountOfBytes } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { nameOfTheAgreementsOf } from "chrome-vault/src/store";
import { changePassword, withPasskey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import { nameOfTheWordsOfTheShopsOf } from "chrome-vault/src/words-of-the-shops";
import {
  answeredWith,
  linesOf,
  listOfDevices,
  lost,
  lostAfterActing,
} from "chrome-vault/test/account-pages";
import { passkeyOf } from "chrome-vault/test/asks-of-a-service";
import { CredentialOfTheTests } from "chrome-vault/test/authenticators";
import { bytesAskedAs, serverOfTheTests } from "chrome-vault/test/fake-server";
import type { Plan } from "chrome-vault/test/fake-server";
import {
  MatchingDevice,
  accountOf,
  connectedBy,
  digestsByNode,
  entryOf,
  firstDevice,
  identifiersOf,
  keptOnTheAccount,
  keyOfTheEntriesByNode,
  lasting,
  lineOfThePutOf,
  openedByNodeUnderTheKeyOfTheFile,
  openedOnTheAccount,
  putOnTheAccount,
  putsIn,
  readsIn,
  sealedByNode,
  twoDevices,
  twoDevicesThatMatched,
} from "chrome-vault/test/match-devices";
import { plain } from "code-checks/values/kind";

const list = "GET /api/entries";
const anyRead = "GET /api/entries?*";
const theWords = "GET /api/words-of-the-shops";
const endOfATitleOfAChange = "에서 바꾼 것)";

const withThePassword = (entry: Entry, password: string) =>
  ({ ...entry, password }) satisfies Entry;

const besides = (entries: Entry[], known: Entry[]) =>
  entries.filter((each) => known.every((one) => one.id !== each.id));

const byIdentifier = (entries: Entry[]) =>
  entries.toSorted((one, other) => (one.id < other.id ? -1 : 1));

const identifiersReadIn = (lines: string[]) =>
  readsIn(lines).map((line) =>
    new URLSearchParams(line.slice(list.length + 1)).getAll("id"),
  );

const secondVersion = versionKind.of(2);

const versionSent = z.strictObject({
  version: z.unknown().refine(versionKind.is),
  deleted: z.boolean(),
  ciphertext: z.string(),
});

const bodyOfThePut = (asked: { text: string }) =>
  versionSent.parse(JSON.parse(asked.text));

function listOfTheDeviceOf(held: Connection) {
  assert.ok(held.state.kind === "connected");
  return held.state.device;
}

async function connectionChangedOn(
  device: MatchingDevice,
  change: (held: Connection) => Connection,
) {
  await changeTheConnection(device.holder(), (held) => {
    assert.ok(held);
    return change(held);
  });
}

async function connectedAnd(prepare: (device: MatchingDevice) => unknown) {
  const { device } = await firstDevice(serverOfTheTests(), [
    entryOf("one", "a"),
  ]);
  await prepare(device);
  return device;
}

const secondVersionOf = (entry: Entry) => ({
  id: entry.id,
  version: secondVersion,
  deleted: false,
});

test("a connected device with an open vault sends its entries to the account", async () => {
  const fake = serverOfTheTests();
  const entries = [entryOf("one", "a"), entryOf("two", "b")];
  const { device } = await firstDevice(fake, entries);

  await device.match();

  assert.deepEqual(lasting(fake), identifiersOf(entries));
});

test("a device without a connection, with one that waits or ended, whose own end was not taken, with a locked vault, without a vault or without its program asks nothing and writes nothing", async () => {
  const fake = serverOfTheTests();
  const unconnected = new MatchingDevice(fake);
  await unconnected.hold([entryOf("one", "a")]);
  const devices = [
    unconnected,
    await connectedAnd((device) =>
      connectionChangedOn(device, (held) => ({
        ...held,
        state: { kind: "waits", connectedBefore: false },
      })),
    ),
    await connectedAnd((device) =>
      connectionChangedOn(device, (held) => ({
        ...held,
        state: { kind: "ended" },
      })),
    ),
    await connectedAnd(async (device) => {
      const page = device.pages.page();
      const shown = listOfDevices(await page.load());
      const [row] = shown.rows;
      assert.ok(row);
      const end = `POST /api/devices/${row.id}/end` as const;
      device.fake.next(end, answeredWith(503));
      device.fake.next(end, answeredWith(503));
      await page.endADevice(shown, row);
    }),
    await connectedAnd((device) => {
      device.isLocked = true;
    }),
    await connectedAnd((device) => {
      device.vault = null;
    }),
    await connectedAnd((device) => {
      device.hostIsAway = true;
    }),
  ];

  for (const device of devices) {
    const kept = device.pages.textOfTheStorage();

    assert.deepEqual(await device.matched(), []);
    assert.equal(device.writes, 0);
    assert.equal(device.pages.textOfTheStorage(), kept);
    assert.equal(device.session.data.size, 0);
  }
});

test("a device stores, under a name with the identifier of its vault and sealed under the key of its file, one agreement an entry: the version, the digest of the content and of each of its three parts and whether it sent the first version", async () => {
  const fake = serverOfTheTests();
  const sent = {
    ...entryOf("sent", "a"),
    change: { recipe: "test-site", days: 30 },
    passwordKept: [{ password: "0", until: "2027-01-01T00:00:00.000Z" }],
  } satisfies Entry;
  const taken = entryOf("taken", "b");
  const { one, two } = await twoDevices(fake, [taken], [sent]);
  await one.match();

  await two.match();

  const name = nameOfTheAgreementsOf(two.file().id);
  assert.deepEqual([...two.pages.storage.data.keys()].toSorted(), [
    name,
    nameOfTheConnectionOf(two.file().id),
    nameOfTheWordsOfTheShopsOf(two.file().id),
  ]);
  assert.deepEqual(
    JSON.parse(
      openedByNodeUnderTheKeyOfTheFile(two, two.pages.storage.data.get(name)),
    ),
    {
      [taken.id]: {
        version: 1,
        ...digestsByNode(taken),
        sentByThisDevice: false,
      },
      [sent.id]: {
        version: 1,
        ...digestsByNode(sent),
        sentByThisDevice: true,
      },
    },
  );
});

test("an entry whose times alone changed is not sent again", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "a");
  const { device } = await firstDevice(fake, [entry]);
  await device.match();
  await device.hold([
    {
      ...entry,
      createdAt: "2027-01-01T00:00:00.000Z",
      updatedAt: "2027-01-02T00:00:00.000Z",
    },
  ]);

  assert.deepEqual(await device.matched(), [list, theWords]);
});

test("a device whose stored agreements do not open reads the entries of the account again, and sends and writes nothing", async () => {
  const fake = serverOfTheTests();
  const entries = [entryOf("one", "a"), entryOf("two", "b"), entryOf("3", "c")];
  const { device } = await firstDevice(fake, entries);
  await device.match();
  device.pages.storage.data.set(nameOfTheAgreementsOf(device.file().id), {
    box: { iv: "AAAAAAAAAAAAAAAA", ct: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" },
  });

  const asked = await device.matched();

  assert.deepEqual(
    asked.map((line) => line.split("?")[0]),
    [list, list, theWords],
  );
  assert.deepEqual(
    identifiersReadIn(asked).map((read) => read.toSorted()),
    [identifiersOf(entries)],
  );
  assert.equal(device.writes, 0);
});

test("a device whose master password was changed keeps its agreements", async () => {
  const fake = serverOfTheTests();
  const { device } = await firstDevice(fake, [entryOf("one", "a")]);
  await device.match();
  device.vault = await changePassword(
    device.file(),
    device.dek,
    "a new master password",
  );
  device.revision = randomUUID();

  assert.deepEqual(await device.matched(), [list, theWords]);
});

test("an agreement after a write holds what was sent, so that a change made while the write waited goes as the next version", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "a");
  const { device } = await firstDevice(fake, [entry]);
  await device.match();
  await device.hold([withThePassword(entry, "first change")]);
  const held = device.pages.holdAt(lineOfThePutOf(entry.id));
  const running = device.match();
  await held.arrived;
  await device.hold([withThePassword(entry, "second change")]);
  held.release();
  await running;

  await device.match();

  assert.equal(keptOnTheAccount(fake, entry.id).version, 3);
  assert.match(
    openedOnTheAccount(fake, await device.pages.keyOfTheAccount(), entry.id),
    /second change/u,
  );
});

test("no request and no storage of a match holds a field of an entry in clear, in base64 or in base64url", async () => {
  const fake = serverOfTheTests();
  const texts = {
    title: "title-Qx7Zp1Lm",
    url: "https://url-Hd93KsQa.example",
    username: "username-Vb28TyNc",
    password: "password-Jf61WrXe",
    notes: "notes-Mg47PzRu",
    createdAt: "2026-11-03T04:05:06.789Z",
    updatedAt: "2026-11-04T05:06:07.891Z",
    added: "unknown-Sk52DqYh",
  };
  const { one, two } = await twoDevices(fake, [{ id: randomUUID(), ...texts }]);

  await one.match();
  await two.match();

  const written = [
    ...fake.asked.flatMap((asked) => [asked.path, asked.text]),
    one.pages.textOfTheStorage(),
    two.pages.textOfTheStorage(),
    JSON.stringify([...one.session.data, ...two.session.data]),
  ].join("\n");
  for (const text of Object.values(texts))
    for (const encoding of ["utf8", "base64", "base64url"] as const)
      assert.equal(
        written.includes(Buffer.from(text).toString(encoding)),
        false,
        `${text} in ${encoding}`,
      );
  assert.equal((await two.entries()).length, 1);
});

test("the first match of a device sends each entry with the version 1 and leaves its file as it was, and a further match sends and reads nothing", async () => {
  const fake = serverOfTheTests();
  const entries = [entryOf("one", "a"), entryOf("two", "b"), entryOf("3", "c")];
  const { device } = await firstDevice(fake, entries);
  const file = device.file();

  const asked = await device.asksIn(() => device.match());

  const puts = asked.filter((each) => each.method === "PUT");
  assert.deepEqual(
    puts.map((each) => each.path),
    entries.map((each) => `/api/entries/${each.id}`),
  );
  for (const put of puts)
    assert.deepEqual(
      { ...bodyOfThePut(put), ciphertext: null },
      { version: 1, deleted: false, ciphertext: null },
    );
  assert.deepEqual(lasting(fake), identifiersOf(entries));
  assert.equal(device.file(), file);
  assert.deepEqual(linesOf(await device.asksIn(() => device.match())), [
    list,
    "GET /api/companies",
    theWords,
  ]);
});

test("a second device with an empty vault takes the entries of the account with their identifiers, contents and times", async () => {
  const fake = serverOfTheTests();
  const entries = [entryOf("one", "a"), entryOf("two", "b"), entryOf("3", "c")];
  const { one, two } = await twoDevices(fake, entries);
  await one.match();

  await two.match();

  assert.deepEqual(byIdentifier(await two.entries()), byIdentifier(entries));
  assert.equal(two.writes, 1);
  assert.deepEqual(await two.matched(), [list, theWords]);
  assert.equal(two.writes, 1);
});

test("the passkey of a service that one device kept is in the file of another device of the person as it was kept", async () => {
  const fake = serverOfTheTests();
  const passkey = { ...(await passkeyOf()), ofAnotherProgram: "kept" };
  const entry = { ...entryOf("one", "a"), passkey };
  const { one, two } = await twoDevices(fake, [entry]);
  await one.match();
  await two.match();

  assert.deepEqual(await two.entries(), [entry]);
});

test("a match that takes an entry in leaves each passkey of the file as it was", async () => {
  const fake = serverOfTheTests();
  const { one, two } = await twoDevices(fake, [entryOf("one", "a")]);
  await one.match();
  const credentials = [new CredentialOfTheTests(), new CredentialOfTheTests()];
  for (const credential of credentials)
    two.vault = withPasskey(two.file(), {
      ...(await credential.slotIn(two.file(), two.dek)),
      addedByAnotherClient: true,
    });
  const before = two.file().passkeys;

  await two.match();

  assert.equal(two.writes, 1);
  assert.equal(before?.length, 2);
  assert.deepEqual(two.file().passkeys, before);
  for (const credential of credentials)
    assert.deepEqual(await credential.opens(two.file()), two.dek);
});

test("a change of the device goes to the account as the next version, and another device takes it", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "old");
  const { one, two } = await twoDevicesThatMatched(fake, [entry]);
  await one.hold([withThePassword(entry, "new")]);

  const asked = await one.asksIn(() => one.match());

  assert.deepEqual(
    asked
      .filter((each) => each.method === "PUT")
      .map((each) => [each.path, bodyOfThePut(each).version]),
    [[`/api/entries/${entry.id}`, 2]],
  );
  assert.deepEqual(await one.matched(), [list, theWords]);
  await two.match();
  assert.deepEqual(await two.entries(), [withThePassword(entry, "new")]);
});

test("a mark that alone was added to an entry of the person is not sent", async () => {
  const fake = serverOfTheTests();
  const [first, second] = [entryOf("one", "a"), entryOf("two", "b")];
  const { one } = await twoDevicesThatMatched(fake, [first, second]);
  const moment = "2026-12-05T09:10:11.012Z";
  await one.hold([
    { ...first, passwordToChangeSince: moment },
    { ...second, passkeyToChangeSince: moment },
  ]);

  assert.deepEqual(await one.matched(), [list, theWords]);
});

test("an entry that another device changed twice takes the place of the entry of the file once", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "old");
  const { one, two } = await twoDevicesThatMatched(fake, [entry]);
  await one.hold([withThePassword(entry, "second")]);
  await one.match();
  const third = {
    ...withThePassword(entry, "third"),
    updatedAt: "2027-02-03T00:00:00.000Z",
  };
  await one.hold([third]);
  await one.match();

  const asked = await two.matched();

  assert.deepEqual(await two.entries(), [third]);
  assert.deepEqual(putsIn(asked), []);
  assert.deepEqual(await two.matched(), [list, theWords]);
});

test("an entry that the account changed between the list and the read of a match comes into the file at the version that was read", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "old");
  const { one, two } = await twoDevicesThatMatched(fake, [entry]);
  await one.hold([withThePassword(entry, "second")]);
  await one.match();
  two.pages.beforeARequest = async (request) => {
    if (new URL(request.url).search === "") return;
    two.pages.beforeARequest = async () => undefined;
    await one.hold([withThePassword(entry, "third")]);
    await one.match();
  };

  await two.match();

  assert.deepEqual(await two.entries(), [withThePassword(entry, "third")]);
  assert.equal((await two.agreements())[entry.id]?.version, 3);
  assert.deepEqual(two.outcome(), {
    device: listOfTheDeviceOf(await two.pages.held()),
    outcome: { kind: "ended", kept: 1, overTheSize: 0, notRead: 0 },
  });
});

test("a deletion on the device goes to the account as a deleted version without the content, and the agreement is dropped", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "a");
  const { one } = await twoDevicesThatMatched(fake, [entry]);
  await one.hold([]);

  await one.match();

  const kept = keptOnTheAccount(fake, entry.id);
  assert.deepEqual([kept.version, kept.deleted], [2, true]);
  assert.equal(
    openedOnTheAccount(fake, await one.pages.keyOfTheAccount(), entry.id),
    "{}",
  );
  assert.deepEqual(await one.agreements(), {});
});

test("a deletion on the account removes an entry that the device did not change, and its agreement", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "a");
  const { one, two } = await twoDevicesThatMatched(fake, [entry]);
  await one.hold([]);
  await one.match();

  await two.match();

  assert.deepEqual(await two.entries(), []);
  assert.deepEqual(await two.agreements(), {});
});

test("a deletion that the account states without a deleted version that opens leaves the entry in the file", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "a");
  const { device } = await firstDevice(fake, [entry]);
  await device.match();
  accountOf(fake).set(entry.id, {
    ...keptOnTheAccount(fake, entry.id),
    version: versionKind.of(2),
    deleted: true,
  });

  await device.match();

  assert.deepEqual(await device.entries(), [entry]);
});

test("a device that deleted an entry that the account lists as deleted drops its agreement and sends nothing", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "a");
  const { one, two } = await twoDevicesThatMatched(fake, [entry]);
  await one.hold([]);
  await two.hold([]);
  await one.match();

  const asked = await two.matched();

  assert.deepEqual(putsIn(asked), []);
  assert.deepEqual(await two.agreements(), {});
});

test("a device reads no ciphertext for a deleted entry that it never held", async () => {
  const fake = serverOfTheTests();
  const { one, two } = await twoDevices(fake, [entryOf("one", "a")]);
  await one.match();
  await one.hold([]);
  await one.match();

  assert.deepEqual(await two.matched(), [list, theWords]);
  assert.equal(two.writes, 0);
});

test("an entry that the device deleted and the account changed comes back into the file", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "old");
  const { one, two } = await twoDevicesThatMatched(fake, [entry]);
  await one.hold([withThePassword(entry, "new")]);
  await one.match();
  await two.hold([]);

  await two.match();

  assert.deepEqual(await two.entries(), [withThePassword(entry, "new")]);
  assert.equal(keptOnTheAccount(fake, entry.id).deleted, false);
  assert.deepEqual(await two.matched(), [list, theWords]);
});

test("an entry that the device changed and the account deleted stays under a new identifier on both devices", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "old");
  const { one, two } = await twoDevicesThatMatched(fake, [entry]);
  await one.hold([]);
  await one.match();
  await two.hold([withThePassword(entry, "new")]);

  await two.match();
  await one.match();

  const [kept, ...others] = await two.entries();
  assert.ok(kept);
  assert.deepEqual(others, []);
  assert.notEqual(kept.id, entry.id);
  assert.deepEqual(kept, { ...withThePassword(entry, "new"), id: kept.id });
  assert.deepEqual(Object.keys(await two.agreements()), [kept.id]);
  assert.deepEqual(
    [...accountOf(fake)].map(([id, each]) => [id, each.version, each.deleted]),
    [
      [entry.id, 2, true],
      [kept.id, 1, false],
    ],
  );
  assert.deepEqual(await one.entries(), [kept]);
});

test("an entry without an agreement whose identifier the account lists as deleted gets a new identifier", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "a");
  const { one, two } = await twoDevices(fake, [entry], [entry]);
  await one.match();
  await one.hold([]);
  await one.match();

  await two.match();

  const [kept] = await two.entries();
  assert.ok(kept);
  assert.notEqual(kept.id, entry.id);
  assert.deepEqual(lasting(fake), [kept.id]);
  assert.equal(keptOnTheAccount(fake, kept.id).version, 1);
});

for (const [title, titleOfTheChange] of [
  ["GitHub", "GitHub (맥북에서 바꾼 것)"],
  [undefined, "(맥북에서 바꾼 것)"],
] as const)
  test(`an entry titled ${title} that changed on both sides keeps the change of the account under its identifier, and the change of the device as ${titleOfTheChange}`, async () => {
    const fake = serverOfTheTests();
    const entry = { ...entryOf("", "old"), title } satisfies Entry;
    const { one, two } = await twoDevicesThatMatched(fake, [entry]);
    one.pages.name = "맥북";
    await two.hold([withThePassword(entry, "of two")]);
    await two.match();
    await one.hold([withThePassword(entry, "of one")]);

    await one.match();
    await two.match();

    for (const device of [one, two]) {
      const entries = await device.entries();
      assert.deepEqual(
        Object.fromEntries(entries.map((each) => [each.password, each.title])),
        { "of two": title, "of one": titleOfTheChange },
      );
      assert.equal(entries.length, 2);
      assert.equal((await device.entryOf(entry.id)).password, "of two");
    }
  });

test("two devices that made the same change agree without a write", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "old");
  const { one, two } = await twoDevicesThatMatched(fake, [entry]);
  await one.hold([withThePassword(entry, "same")]);
  await two.hold([withThePassword(entry, "same")]);
  await two.match();

  const asked = await one.matched();

  assert.deepEqual(putsIn(asked), []);
  assert.equal(one.writes, 0);
  assert.equal((await one.agreements())[entry.id]?.version, 2);
});

test("two devices that hold one backup and never matched agree on its entries without a write", async () => {
  const fake = serverOfTheTests();
  const entries = [entryOf("one", "a"), entryOf("two", "b")];
  const { one, two } = await twoDevices(fake, entries, entries);
  await one.match();

  const asked = await two.matched();

  assert.deepEqual(putsIn(asked), []);
  assert.equal(two.writes, 0);
  assert.deepEqual(await two.matched(), [list, theWords]);
});

test("a match that is cut after it wrote the file sends the change of the device once, under the identifier that the file holds", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "old");
  const { one, two } = await twoDevicesThatMatched(fake, [entry]);
  await two.hold([withThePassword(entry, "of two")]);
  await two.match();
  await one.hold([withThePassword(entry, "of one")]);
  one.afterAWrite = () => {
    one.isLocked = true;
  };
  await one.match();
  one.isLocked = false;
  one.afterAWrite = () => undefined;
  const change = (await one.entries()).find((each) => each.id !== entry.id);
  assert.ok(change);

  const asked = await one.matched();

  assert.deepEqual(putsIn(asked), [lineOfThePutOf(change.id)]);
  assert.deepEqual(identifiersOf(await one.entries()), lasting(fake));
  assert.equal(lasting(fake).length, 2);
});

test("an equal entry of the account takes the place of an entry of the device under another identifier", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "a");
  const { one, two } = await twoDevices(
    fake,
    [entry],
    [{ ...entry, id: randomUUID() }],
  );
  await one.match();

  await two.match();

  assert.deepEqual([...accountOf(fake).keys()], [entry.id]);
  assert.deepEqual(await two.entries(), [entry]);
});

test("one entry of the account takes the place of one of two equal entries of the device", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "a");
  const own = [
    { ...entry, id: randomUUID() },
    { ...entry, id: randomUUID() },
  ];
  const { one, two } = await twoDevices(fake, [entry], own);
  await one.match();

  await two.match();

  const identifiers = identifiersOf(await two.entries());
  assert.equal(identifiers.length, 2);
  assert.equal(identifiers.includes(entry.id), true);
  assert.equal(
    identifiersOf(own).filter((id) => identifiers.includes(id)).length,
    1,
  );
  assert.equal(lasting(fake).length, 2);
});

test("two equal entries of the account take the places of two equal entries of the device, one each", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "a");
  const ofTheAccount = [entry, { ...entry, id: randomUUID() }];
  const { one, two } = await twoDevices(fake, ofTheAccount, [
    { ...entry, id: randomUUID() },
    { ...entry, id: randomUUID() },
  ]);
  await one.match();

  await two.match();

  assert.deepEqual(
    identifiersOf(await two.entries()),
    identifiersOf(ofTheAccount),
  );
  assert.deepEqual(lasting(fake), identifiersOf(ofTheAccount));
  assert.equal(accountOf(fake).size, 2);
});

test("equal entries that two devices sent at the same moment are joined under the lower identifier", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "a");
  const other = { ...entry, id: randomUUID() };
  const { one, two } = await twoDevices(fake, [entry], [other]);
  const held = one.pages.holdAt(lineOfThePutOf(entry.id));
  const running = one.match();
  await held.arrived;
  await two.match();
  held.release();
  await running;

  for (const device of [one, two, one, two]) await device.match();

  const [lower, higher] = [entry.id, other.id].toSorted();
  assert.ok(lower !== undefined && higher !== undefined);
  assert.deepEqual(lasting(fake), [lower]);
  assert.equal(keptOnTheAccount(fake, higher).deleted, true);
  assert.deepEqual(identifiersOf(await one.entries()), [lower]);
  assert.deepEqual(identifiersOf(await two.entries()), [lower]);
});

test("two equal entries that one device made stay two on each device", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "a");
  const entries = [entry, { ...entry, id: randomUUID() }];
  const { one, two } = await twoDevices(fake, entries);

  for (const device of [one, two, one, two]) await device.match();

  assert.deepEqual(identifiersOf(await one.entries()), identifiersOf(entries));
  assert.deepEqual(identifiersOf(await two.entries()), identifiersOf(entries));
  assert.deepEqual(lasting(fake), identifiersOf(entries));
});

test("an agreement for an entry that the account no longer lists counts as none", async () => {
  const fake = serverOfTheTests();
  const kept = entryOf("one", "a");
  const { device } = await firstDevice(fake, [kept, entryOf("two", "b")]);
  await device.match();
  accountOf(fake).clear();
  await device.hold([kept]);

  const asked = await device.asksIn(() => device.match());

  assert.deepEqual(
    asked
      .filter((each) => each.method === "PUT")
      .map((each) => [each.path, bodyOfThePut(each).version]),
    [[`/api/entries/${kept.id}`, 1]],
  );
});

test("an agreement at a later version than the account lists counts as none", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "first");
  const { device } = await firstDevice(fake, [entry]);
  await device.match();
  await device.hold([withThePassword(entry, "second")]);
  await device.match();
  await device.hold([withThePassword(entry, "third")]);
  await device.match();
  const { id: _, ...content } = withThePassword(entry, "of the account");
  const version = secondVersionOf(entry);
  putOnTheAccount(
    fake,
    version,
    sealedByNode(
      keyOfTheEntriesByNode(await device.pages.keyOfTheAccount()),
      version,
      JSON.stringify(content),
    ),
  );

  await device.match();

  assert.equal((await device.entryOf(entry.id)).password, "of the account");
  const [change] = besides(await device.entries(), [entry]);
  assert.equal(change?.password, "third");
  assert.equal(change?.title?.endsWith(endOfATitleOfAChange), true);
});

test("an entry whose identifier is a UUID in upper case or no UUID gets a UUID in lower case, with its content", async () => {
  const fake = serverOfTheTests();
  const entries = [
    { ...entryOf("upper", "a"), id: randomUUID().toUpperCase() },
    { ...entryOf("short", "b"), id: "1" },
  ];
  const { device } = await firstDevice(fake, entries);

  await device.match();

  const kept = await device.entries();
  assert.deepEqual(
    kept.map((each) => ({ ...each, id: "" })),
    entries.map((each) => ({ ...each, id: "" })),
  );
  for (const each of kept)
    assert.match(each.id, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u);
  assert.deepEqual(lasting(fake), identifiersOf(kept));
});

test("a field that the extension does not know reaches another device", async () => {
  const fake = serverOfTheTests();
  const entry = { ...entryOf("one", "a"), addedLater: { kept: [1, "two"] } };
  const { one, two } = await twoDevices(fake, [entry]);
  await one.match();

  await two.match();

  assert.deepEqual(await two.entries(), [entry]);
});

test("the ciphertext of an entry and of a deleted version open by another implementation, to the entry without its identifier and to an empty object", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "a");
  const { device } = await firstDevice(fake, [entry]);
  const keyOfTheAccount = await device.pages.keyOfTheAccount();
  await device.match();
  const { id: _, ...content } = entry;

  assert.deepEqual(
    JSON.parse(openedOnTheAccount(fake, keyOfTheAccount, entry.id)),
    content,
  );
  assert.equal(bytesAskedAs(keptOnTheAccount(fake, entry.id).ciphertext)[0], 1);
  await device.hold([]);
  await device.match();
  assert.equal(openedOnTheAccount(fake, keyOfTheAccount, entry.id), "{}");
});

test("a ciphertext of another layout, a forged one and one that is no entry change nothing of the file, of the account and of the agreements", async () => {
  const fake = serverOfTheTests();
  const entries = [entryOf("one", "a"), entryOf("two", "b"), entryOf("3", "c")];
  const [first, second, third] = entries;
  assert.ok(first && second && third);
  const { device } = await firstDevice(fake, entries);
  await device.match();
  const agreed = await device.agreements();
  const key = keyOfTheEntriesByNode(await device.pages.keyOfTheAccount());
  const ofAnotherLayout = sealedByNode(key, secondVersionOf(first), "{}");
  ofAnotherLayout[0] = 2;
  putOnTheAccount(fake, secondVersionOf(first), ofAnotherLayout);
  putOnTheAccount(
    fake,
    secondVersionOf(second),
    sealedByNode(
      new Uint8Array(32),
      secondVersionOf(second),
      '{"password":"x"}',
    ),
  );
  putOnTheAccount(
    fake,
    secondVersionOf(third),
    sealedByNode(key, secondVersionOf(third), '[{"password":"x"}]'),
  );
  const held = [withThePassword(first, "changed"), second, third];
  await device.hold(held);

  const asked = await device.matched();

  assert.deepEqual(await device.entries(), held);
  assert.deepEqual(putsIn(asked), []);
  assert.deepEqual(await device.agreements(), agreed);
  assert.deepEqual(device.outcome(), {
    device: listOfTheDeviceOf(await device.pages.held()),
    outcome: { kind: "ended", kept: 3, overTheSize: 0, notRead: 3 },
  });
});

test("an entry whose ciphertext has 65,536 bytes goes to the account, and one of 65,537 stays on the device", async () => {
  const fake = serverOfTheTests();
  const bytesAroundTheNotes =
    29 + Buffer.byteLength(JSON.stringify({ password: "a", notes: "" }));
  const sized = (bytes: CountOfBytes) =>
    ({
      id: randomUUID(),
      password: "a",
      notes: "n".repeat(plain(bytes) - bytesAroundTheNotes),
    }) satisfies Entry;
  const entries = [
    sized(countOfBytes.of(65_536)),
    sized(countOfBytes.of(65_537)),
  ];
  const [fits] = entries;
  assert.ok(fits);
  const { device } = await firstDevice(fake, entries);

  await device.match();

  assert.deepEqual([...accountOf(fake).keys()], [fits.id]);
  assert.equal(
    bytesAskedAs(keptOnTheAccount(fake, fits.id).ciphertext).length,
    65_536,
  );
  assert.deepEqual(await device.entries(), entries);
  assert.deepEqual(device.outcome(), {
    device: listOfTheDeviceOf(await device.pages.held()),
    outcome: { kind: "ended", kept: 1, overTheSize: 1, notRead: 0 },
  });
});

test("a match reads the ciphertexts of the entries that changed on the account, and of no other", async () => {
  const fake = serverOfTheTests();
  const entries = Array.from({ length: 10 }, (_, place) =>
    entryOf(`entry ${place}`, "old"),
  );
  const [changed, deleted, ...others] = entries;
  assert.ok(changed && deleted);
  const { one, two } = await twoDevicesThatMatched(fake, entries);
  await one.hold([withThePassword(changed, "new"), ...others]);
  await one.match();
  putOnTheAccount(
    fake,
    { id: randomUUID(), version: secondVersion, deleted: true },
    Uint8Array.of(1),
  );

  const asked = await two.matched();

  assert.deepEqual(
    identifiersReadIn(asked).map((read) => read.toSorted()),
    [[changed.id, deleted.id].toSorted()],
  );
  assert.equal(asked.filter((line) => line === list).length, 1);
});

test("a match names at most 40 identifiers in one request", async () => {
  const fake = serverOfTheTests();
  const entries = Array.from({ length: 41 }, (_, place) =>
    entryOf(`entry ${place}`, "a"),
  );
  const { one, two } = await twoDevices(fake, entries);
  await one.match();

  const asked = await two.matched();

  assert.deepEqual(
    identifiersReadIn(asked).map((read) => read.length),
    [40, 1],
  );
  assert.equal((await two.entries()).length, 41);
});

test("a match leaves an entry that the person changed while it ran, and the next match keeps both changes", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "old");
  const added = entryOf("added", "x");
  const { one, two } = await twoDevicesThatMatched(fake, [entry]);
  await one.hold([withThePassword(entry, "of the account")]);
  await one.match();
  const held = two.pages.holdAt(list);
  const running = two.match();
  await held.arrived;
  await two.hold([withThePassword(entry, "of the person"), added]);
  held.release();
  await running;

  assert.deepEqual(await two.entries(), [
    withThePassword(entry, "of the person"),
    added,
  ]);
  await two.match();
  assert.equal((await two.entryOf(entry.id)).password, "of the account");
  assert.deepEqual(await two.entryOf(added.id), added);
  const [change] = besides(await two.entries(), [entry, added]);
  assert.equal(change?.password, "of the person");
  assert.equal(change?.title?.endsWith(endOfATitleOfAChange), true);
});

test("a match that only sends writes nothing to the file", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "old");
  const { device } = await firstDevice(fake, [entry]);
  await device.match();
  await device.hold([
    withThePassword(entry, "new"),
    entryOf("two", "b"),
    entryOf("3", "c"),
  ]);

  const asked = await device.matched();

  assert.equal(putsIn(asked).length, 3);
  assert.equal(device.writes, 0);
});

test("a match that stopped after three of five entries is gone on with by the next one", async () => {
  const fake = serverOfTheTests();
  const entries = Array.from({ length: 5 }, (_, place) =>
    entryOf(`entry ${place}`, "a"),
  );
  const [, , , fourth, fifth] = entries;
  assert.ok(fourth && fifth);
  const { device } = await firstDevice(fake, entries);
  fake.next(lineOfThePutOf(fourth.id), lost);
  assert.equal(putsIn(await device.matched()).length, 4);

  assert.deepEqual(putsIn(await device.matched()), [
    lineOfThePutOf(fourth.id),
    lineOfThePutOf(fifth.id),
  ]);
});

test("a write whose answer was lost is not sent again, and is agreed on at the version that the account holds", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "old");
  const { device } = await firstDevice(fake, [entry]);
  await device.match();
  await device.hold([withThePassword(entry, "new")]);
  fake.next(lineOfThePutOf(entry.id), lostAfterActing);
  await device.match();

  const asked = await device.matched();

  assert.deepEqual(putsIn(asked), []);
  assert.equal((await device.agreements())[entry.id]?.version, 2);
});

test("a write that the account refuses for its version changes nothing for its entry, lets the other entries go on, and is decided by one further match", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "old");
  const other = entryOf("two", "old");
  const { one, two } = await twoDevicesThatMatched(fake, [entry, other]);
  await one.hold([withThePassword(entry, "of one"), other]);
  const held = [
    withThePassword(entry, "of two"),
    withThePassword(other, "new"),
  ];
  await two.hold(held);
  const agreed = (await two.agreements())[entry.id];
  const waiting = two.pages.holdAt(lineOfThePutOf(entry.id));
  const running = two.match();
  await waiting.arrived;
  await one.match();
  waiting.release();

  assert.equal((await running).again, true);
  assert.deepEqual(await two.entries(), held);
  assert.deepEqual((await two.agreements())[entry.id], agreed);
  assert.equal(keptOnTheAccount(fake, other.id).version, 2);
  assert.equal((await two.match()).again, false);
  assert.equal((await two.entryOf(entry.id)).password, "of one");
  const [change] = besides(await two.entries(), [entry, other]);
  assert.equal(change?.password, "of two");
  assert.equal(change?.title?.endsWith(endOfATitleOfAChange), true);
});

const answersThatAMatchCannotUse = [
  ["503", answeredWith(503)],
  ["no answer", lost],
  ["418", answeredWith(418)],
  ["an entry without a version", answeredWith(200, { entries: [{ id: "a" }] })],
] as const satisfies readonly (readonly [string, Plan])[];

for (const [name, plan] of answersThatAMatchCannotUse)
  for (const request of [list, anyRead] as const)
    test(`a match whose request ${request} gets ${name} sends no further request and writes nothing`, async () => {
      const fake = serverOfTheTests();
      const { one, two } = await twoDevices(fake, [entryOf("one", "a")]);
      await one.match();
      fake.next(request, plan);

      const asked = await two.matched();

      assert.equal(asked.at(-1)?.startsWith(request.replace("*", "")), true);
      assert.equal(asked.length, request === list ? 1 : 2);
      assert.equal(two.writes, 0);
      assert.deepEqual(two.outcome(), {
        device: listOfTheDeviceOf(await two.pages.held()),
        outcome: { kind: "stopped" },
      });
    });

for (const [name, plan] of [
  ["503", answeredWith(503)],
  ["no answer", lost],
] as const)
  test(`a match whose second write gets ${name} sends no third, and keeps what it wrote to the file and agreed on`, async () => {
    const fake = serverOfTheTests();
    const ofTheAccount = entryOf("of the account", "a");
    const entries = [entryOf("1", "a"), entryOf("2", "b"), entryOf("3", "c")];
    const [first, second] = entries;
    assert.ok(first && second);
    const { one, two } = await twoDevices(fake, [ofTheAccount], entries);
    await one.match();
    fake.next(lineOfThePutOf(second.id), plan);

    const asked = await two.matched();

    assert.deepEqual(putsIn(asked), [
      lineOfThePutOf(first.id),
      lineOfThePutOf(second.id),
    ]);
    assert.deepEqual(await two.entryOf(ofTheAccount.id), ofTheAccount);
    assert.deepEqual(
      Object.keys(await two.agreements()).toSorted(),
      [ofTheAccount.id, first.id].toSorted(),
    );
  });

for (const [name, plan] of [
  ["400", answeredWith(400)],
  ["200 without a version", answeredWith(200, {})],
] as const)
  test(`a write that gets ${name} leaves its entry for a later match, and the other entries go to the account`, async () => {
    const fake = serverOfTheTests();
    const entries = [entryOf("1", "a"), entryOf("2", "b"), entryOf("3", "c")];
    const [first, second, third] = entries;
    assert.ok(first && second && third);
    const { device } = await firstDevice(fake, entries);
    fake.next(lineOfThePutOf(second.id), plan);

    await device.match();

    assert.deepEqual(lasting(fake), [first.id, third.id].toSorted());
    assert.deepEqual(device.outcome(), {
      device: listOfTheDeviceOf(await device.pages.held()),
      outcome: { kind: "stopped" },
    });
    assert.deepEqual(putsIn(await device.matched()), [
      lineOfThePutOf(second.id),
    ]);
  });

for (const millisecondsAhead of [600_000, -600_000])
  test(`a match on a device whose clock is ${millisecondsAhead} milliseconds ahead sends its first request once more with the time of the server, and its later requests with the moved clock`, async () => {
    const fake = serverOfTheTests();
    const { device } = await firstDevice(fake, []);
    await device.hold([entryOf("one", "a")]);
    device.pages.millisecondsAhead = millisecondsAhead;

    const asked = await device.asksOfTheEntries();

    assert.deepEqual(
      asked.map((each) => each.method),
      ["GET", "GET", "PUT", "GET"],
    );
    assert.deepEqual(
      asked.map((each) => each.headers.get("vault-time")),
      [
        String(Math.floor((plain(fake.now()) + millisecondsAhead) / 1000)),
        String(Math.floor(plain(fake.now()) / 1000)),
        String(Math.floor(plain(fake.now()) / 1000)),
        String(Math.floor(plain(fake.now()) / 1000)),
      ],
    );
    assert.equal(lasting(fake).length, 1);
    assert.deepEqual(device.outcome(), {
      device: listOfTheDeviceOf(await device.pages.held()),
      outcome: { kind: "ended", kept: 1, overTheSize: 0, notRead: 0 },
    });
  });

test("a match on a device that another device ended marks its connection as ended, and the next match asks nothing", async () => {
  const fake = serverOfTheTests();
  const { one, two } = await twoDevices(fake, [entryOf("one", "a")]);
  const ended = listOfTheDeviceOf(await one.pages.held());
  const page = two.pages.page();
  const shown = listOfDevices(await page.load());
  const row = shown.rows.find((each) => each.id === ended);
  assert.ok(row);
  await page.endADevice(shown, row);

  assert.deepEqual(await one.matched(), [list]);
  assert.equal((await one.pages.held()).state.kind, "ended");
  assert.deepEqual(await one.matched(), []);
  assert.deepEqual(await one.pages.page().load(), { kind: "ended" });
});

test("a match whose request with the time of the server is refused too marks its connection as ended and sends no third request", async () => {
  const fake = serverOfTheTests();
  const { device } = await firstDevice(fake, [entryOf("one", "a")]);
  device.pages.millisecondsAhead = 600_000;
  const refusal = answeredWith(401, {
    time: Math.floor(plain(fake.now()) / 1000),
  });
  fake.next(list, refusal);
  fake.next(list, refusal);

  assert.deepEqual(await device.matched(), [list, list]);
  assert.equal((await device.pages.held()).state.kind, "ended");
});

test("a match sends no further request after the vault locked", async () => {
  const fake = serverOfTheTests();
  const { device } = await firstDevice(fake, [
    entryOf("1", "a"),
    entryOf("2", "b"),
    entryOf("3", "c"),
  ]);
  device.pages.beforeARequest = async (request) => {
    if (request.method === "PUT") device.isLocked = true;
  };

  assert.equal(putsIn(await device.matched()).length, 1);
  assert.equal(device.session.data.size, 0);
});

test("a match does not write the file after the vault locked", async () => {
  const fake = serverOfTheTests();
  const { one, two } = await twoDevices(fake, [entryOf("one", "a")]);
  await one.match();
  two.pages.beforeARequest = async (request) => {
    if (new URL(request.url).search !== "") two.isLocked = true;
  };

  await two.match();

  assert.equal(two.writes, 0);
  assert.deepEqual(await two.agreements(), {});
});

test("a match whose write the program of the vault does not take stops, and sends nothing", async () => {
  const fake = serverOfTheTests();
  const { one, two } = await twoDevices(
    fake,
    [entryOf("one", "a")],
    [entryOf("two", "b")],
  );
  await one.match();
  two.refusesWrites = true;

  const asked = await two.matched();

  assert.deepEqual(putsIn(asked), []);
  assert.deepEqual(two.outcome(), {
    device: listOfTheDeviceOf(await two.pages.held()),
    outcome: { kind: "stopped" },
  });
});

test("a device that its person ended keeps no agreements, and matches after a new connection as one that never matched", async () => {
  const fake = serverOfTheTests();
  const entries = [entryOf("one", "a"), entryOf("two", "b"), entryOf("3", "c")];
  const { one, two, key } = await twoDevicesThatMatched(fake, entries);
  const page = two.pages.page();
  const shown = listOfDevices(await page.load());
  const row = shown.rows.find((each) => each.isThisDevice);
  assert.ok(row);
  await page.endADevice(shown, row);

  assert.deepEqual([...two.pages.storage.data.keys()], []);
  await connectedBy(two, key);
  const asked = await two.matched();
  assert.deepEqual(putsIn(asked), []);
  assert.equal(two.writes, 1);
  assert.equal(readsIn(asked).length, 1);
  assert.equal(Object.keys(await one.agreements()).length, 3);
});

test("a restore of an older backup merges with the account, and deletes nothing there", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "of the backup");
  const added = entryOf("added", "x");
  const { one, two } = await twoDevicesThatMatched(fake, [entry]);
  const backup = one.file();
  await two.hold([withThePassword(entry, "of two"), added]);
  await two.match();
  await one.match();

  one.restore(backup);
  await one.match();

  assert.equal((await one.entryOf(entry.id)).password, "of two");
  assert.deepEqual(await one.entryOf(added.id), added);
  const [change] = besides(await one.entries(), [entry, added]);
  assert.equal(change?.password, "of the backup");
  assert.equal(change?.title?.endsWith(endOfATitleOfAChange), true);
  assert.equal(lasting(fake).length, accountOf(fake).size);
});

test("a restore of a backup of a vault that the device matched before takes what the account got since, and deletes nothing there", async () => {
  const fake = serverOfTheTests();
  const entry = entryOf("one", "a");
  const later = entryOf("later", "b");
  const added = entryOf("added", "x");
  const { one, two } = await twoDevicesThatMatched(fake, [entry]);
  const backup = one.file();
  const connection = one.holder();
  await one.hold([entry, later]);
  await one.match();
  const other = new MatchingDevice(fake);
  await other.hold([entryOf("of another vault", "y")]);
  one.restore(other.file());
  assert.deepEqual(await one.matched(), []);
  await two.match();
  await two.hold([entry, later, added]);
  await two.match();

  one.pages.holder = connection;
  one.restore(backup);
  await one.match();

  assert.deepEqual(
    identifiersOf(await one.entries()),
    identifiersOf([entry, later, added]),
  );
  assert.equal(lasting(fake).length, accountOf(fake).size);
});

test("a match leaves the identifier of the vault, the key of the file and its two wrappings as they were", async () => {
  const fake = serverOfTheTests();
  const { one, two } = await twoDevices(fake, [entryOf("one", "a")]);
  await one.match();
  const before = two.file();

  await two.match();

  const { data: _, updatedAt: __, ...kept } = two.file();
  const { data: ___, updatedAt: ____, ...held } = before;
  assert.equal(two.writes, 1);
  assert.deepEqual(kept, held);
  assert.equal((await two.entries()).length, 1);
});
