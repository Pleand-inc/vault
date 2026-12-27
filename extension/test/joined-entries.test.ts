import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import { keepTheAgreements } from "chrome-vault/src/agreements";
import {
  withThePresentPassword,
  withTheNewPassword,
  withoutTheChange,
} from "chrome-vault/src/fields-of-a-change";
import { withTheNewKey } from "chrome-vault/src/fields-of-a-key-change";
import { joinedEntry } from "chrome-vault/src/joined-entry";
import type { SideOfAMatch } from "chrome-vault/src/joined-entry";
import { keysAtTheIssuerIn } from "chrome-vault/src/keys-at-the-issuer";
import { keysSeenIn, usesIn } from "chrome-vault/src/uses-of-a-key";
import type { KeySeen, Use } from "chrome-vault/src/uses-of-a-key";
import type { Entry } from "chrome-vault/src/vault";
import {
  aThirdMemberIn,
  keptIn,
  momentOfTheNewestGenerationIn,
  sharedWith,
  thirdLeaves,
} from "chrome-vault/test/entries-in-a-company";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import {
  accountOf,
  digestsByNode,
  entryOf,
  keptOnTheAccount,
  lineOfThePutOf,
  putsIn,
  twoDevicesThatMatched,
} from "chrome-vault/test/match-devices";
import type { MatchingDevice } from "chrome-vault/test/match-devices";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

const since = "2026-12-22T02:00:00.000Z";
const oneHour = 60 * 60_000;

async function twoWith(fields: Partial<Entry> = {}) {
  const fake = serverOfTheTests();
  const entry = { ...entryOf("GitHub", "old-secret-1"), ...fields };
  const { one, two } = await twoDevicesThatMatched(fake, [entry]);
  return { fake, d1: one, d2: two, id: entry.id };
}

const changeBy = async (
  device: MatchingDevice,
  id: string,
  next: (entry: Entry) => Entry,
) =>
  device.hold(
    (await device.entries()).map((entry) =>
      entry.id === id ? next(entry) : entry,
    ),
  );

async function theOnlyEntryOf(device: MatchingDevice) {
  const [entry, ...others] = await device.entries();
  assert.ok(entry);
  assert.deepEqual(others, []);
  return entry;
}

test("the note of one device and the password that a change set on another come together in one entry on both, sent once", async () => {
  const { fake, d1, d2, id } = await twoWith();
  await d2.change(id, { notes: "note of D2" });
  await d2.match();
  await changeBy(d1, id, (entry) =>
    withTheNewPassword(
      entry,
      { password: "new-secret-2", since },
      new Date(since),
    ),
  );

  await d1.match();
  await d2.match();

  for (const device of [d1, d2]) {
    const entry = await theOnlyEntryOf(device);
    assert.equal(entry.id, id);
    assert.equal(entry.notes, "note of D2");
    assert.equal(entry.password, "new-secret-2");
    assert.equal(entry.passwordChangedAt, since);
    assert.deepEqual(entry.passwordKept, [
      { password: "old-secret-1", until: "2027-01-21T02:00:00.000Z" },
    ]);
  }
  assert.deepEqual([...accountOf(fake).keys()], [id]);
  assert.equal(keptOnTheAccount(fake, id).version, 3);
  assert.deepEqual(putsIn(await d1.matched()), []);
  assert.deepEqual(putsIn(await d2.matched()), []);
});

test("a title of the device and a password of the account come together in one entry", async () => {
  const { d1, d2, id } = await twoWith();
  await d2.change(id, { password: "of D2" });
  await d2.match();
  await d1.change(id, { title: "title of D1" });

  await d1.match();

  const entry = await theOnlyEntryOf(d1);
  assert.equal(entry.title, "title of D1");
  assert.equal(entry.password, "of D2");
});

test("a password that a device was to set stays beside a note of the account and is sent, and gives way to a password and to one being set of the account, with nothing sent", async () => {
  const ofD1 = { password: "being-set-by-D1", since };
  const ofD2 = { password: "being-set-by-D2", since };
  const cases = [
    { ofTheAccount: { notes: "note of D2" }, isSent: true },
    { ofTheAccount: { password: "of D2" }, isSent: false },
    { ofTheAccount: { passwordBeingSet: ofD2 }, isSent: false },
  ] satisfies { ofTheAccount: Partial<Entry>; isSent: boolean }[];
  for (const { ofTheAccount, isSent } of cases) {
    const { d1, d2, id } = await twoWith();
    await d1.change(id, { passwordBeingSet: ofD1 });
    await d2.change(id, ofTheAccount);
    await d2.match();

    const puts = putsIn(await d1.matched());

    const entry = await theOnlyEntryOf(d1);
    assert.deepEqual(puts, isSent ? [lineOfThePutOf(id)] : []);
    assert.deepEqual(
      {
        notes: entry.notes,
        password: entry.password,
        passwordBeingSet: entry.passwordBeingSet,
      },
      {
        notes: undefined,
        password: "old-secret-1",
        passwordBeingSet: isSent ? ofD1 : undefined,
        ...ofTheAccount,
      },
    );
  }
});

const presentKey = { issuer: "test-issuer", password: "old-secret-1", id: "1" };
const replacedKey = {
  issuer: "test-issuer",
  password: "replaced-key",
  until: "2026-12-22T01:00:00.000Z",
};
const madeKey = {
  issuer: "test-issuer",
  name: "vault-20261222-0123456789abcdef",
  since,
  id: "2",
  password: "made-key",
};

const theChangeOfTheKey = (entry: Entry) =>
  withTheNewKey({ ...entry, keyBeingMade: madeKey }, new Date(since));

test("the note of one device and the change of a key on another come together in one key on both", async () => {
  const { d1, d2, id } = await twoWith({ keysAtTheIssuer: [presentKey] });
  await d2.change(id, { notes: "note of D2" });
  await d2.match();
  await changeBy(d1, id, theChangeOfTheKey);
  const changed = await theOnlyEntryOf(d1);

  await d1.match();
  await d2.match();

  for (const device of [d1, d2]) {
    const key = await theOnlyEntryOf(device);
    assert.equal(key.notes, "note of D2");
    assert.equal(key.password, "made-key");
    assert.equal(key.passwordChangedAt, since);
    assert.deepEqual(
      new Set(keysAtTheIssuerIn(key)),
      new Set(keysAtTheIssuerIn(changed)),
    );
  }
});

test("a key that a device was to make gives way to another value of the account", async () => {
  const { d1, d2, id } = await twoWith();
  const { id: _id, password: _password, ...name } = madeKey;
  await d1.change(id, { keyBeingMade: name });
  await d2.change(id, { password: "of D2" });
  await d2.match();

  await d1.match();

  const key = await theOnlyEntryOf(d1);
  assert.equal(key.password, "of D2");
  assert.equal(key.keyBeingMade, undefined);
});

for (const [what, listed] of Object.entries({
  "takes a replaced key out": [presentKey],
  "tried to end a replaced key": [
    presentKey,
    { ...replacedKey, triedAt: since },
  ],
}))
  test(`a change of a key stays whole beside a device that ${what}`, async () => {
    const { d1, d2, id } = await twoWith({
      keysAtTheIssuer: [presentKey, replacedKey],
    });
    await d2.change(id, { keysAtTheIssuer: listed });
    await changeBy(d1, id, theChangeOfTheKey);
    await d1.match();

    await d2.match();
    await d1.match();

    const [, ofTheReplacedOne = replacedKey] = listed;
    for (const device of [d1, d2]) {
      const key = await theOnlyEntryOf(device);
      assert.equal(key.password, "made-key");
      assert.deepEqual(
        new Map(
          keysAtTheIssuerIn(key).map(({ password, ...times }) => [
            password,
            [times.until, times.triedAt],
          ]),
        ),
        new Map([
          ["made-key", [undefined, undefined]],
          ["old-secret-1", ["2026-12-29T02:00:00.000Z", undefined]],
          [
            "replaced-key",
            [
              replacedKey.until,
              "triedAt" in ofTheReplacedOne
                ? ofTheReplacedOne.triedAt
                : undefined,
            ],
          ],
        ]),
      );
    }
  });

test("the period that a device chose stays beside a password of the account, and gives way to a choice of the account", async () => {
  const change = { recipe: "test-site", days: 30 };
  const { d1, d2, id } = await twoWith({ change });
  await d2.change(id, { password: "of D2" });
  await d2.match();
  await d1.change(id, { change: { ...change, days: 90 } });
  await d1.match();
  const first = await theOnlyEntryOf(d1);

  const again = await twoWith({ change });
  await changeBy(again.d2, again.id, withoutTheChange);
  await again.d2.match();
  await again.d1.change(again.id, { change: { ...change, days: 90 } });
  await again.d1.match();
  const second = await theOnlyEntryOf(again.d1);

  assert.equal(first.password, "of D2");
  assert.deepEqual(first.change, { ...change, days: 90 });
  assert.equal("change" in second, false);
});

test("one answer for an unsure password that a person gave on two devices leaves one entry with the failure of the account", async () => {
  const set = { password: "new-secret-2", since };
  const { d1, d2, id } = await twoWith({ passwordBeingSet: set });
  const at = Date.parse(since) + oneHour;
  await changeBy(d1, id, (entry) =>
    withThePresentPassword(entry, set, new Date(at)),
  );
  await changeBy(d2, id, (entry) =>
    withThePresentPassword(entry, set, new Date(at + oneHour)),
  );
  await d2.match();

  await d1.match();

  const entry = await theOnlyEntryOf(d1);
  assert.deepEqual(entry.changeFailure, {
    at: new Date(at + oneHour).toISOString(),
    count: 1,
  });
});

test("the mark of a turn of the key that is later than the new password of a device comes with that password", async () => {
  const { fake, company, d1, e1, entries } = await sharedWith("GitHub");
  const [shared] = entries;
  assert.ok(shared);
  await aThirdMemberIn(fake, company, d1);
  await d1.match();
  await e1.match();
  const began = new Date(plain(fake.now())).toISOString();
  await changeBy(d1, shared.id, (entry) =>
    withTheNewPassword(
      entry,
      { password: "new-secret-2", since: began },
      new Date(began),
    ),
  );
  fake.advance(milliseconds.of(60_000));
  thirdLeaves(fake, company);
  await e1.match();
  const marked = momentOfTheNewestGenerationIn(company);

  await d1.match();

  const entry = await theOnlyEntryOf(d1);
  assert.equal(entry.password, "new-secret-2");
  assert.equal(entry.passwordToChangeSince, marked);
  assert.equal(keptIn(company, shared.id).version, 3);
});

test("a mark that is older than the new password of a device goes with the password before it", async () => {
  const fields = { passwordToChangeSince: "2026-12-20T00:00:00.000Z" };
  const { d1, d2, id } = await twoWith(fields);
  await d1.change(id, fields);
  await d2.change(id, { notes: "note of D2" });
  await d2.match();
  await changeBy(d1, id, (entry) =>
    withTheNewPassword(
      entry,
      { password: "new-secret-2", since },
      new Date(since),
    ),
  );

  await d1.match();

  assert.equal("passwordToChangeSince" in (await theOnlyEntryOf(d1)), false);
});

const marksOf = (side: string) => ({
  passwordToChangeSince: `2026-12-1${side}T00:00:00.000Z` as const,
  passkeyToChangeSince: `2026-12-1${side}T00:00:00.000Z` as const,
});

const sideWith = (entry: Entry) =>
  ({ entry, parts: digestsByNode(entry).parts }) satisfies SideOfAMatch;

test("the mark of a passkey comes with the other fields, and both marks come from the account with a part that no side changed", async () => {
  const entry = entryOf("GitHub", "old-secret-1");
  const joinedOf = (device: Partial<Entry>, account: Partial<Entry>) =>
    joinedEntry({
      agreed: digestsByNode(entry).parts,
      device: sideWith({ ...entry, ...marksOf("1"), ...device }),
      account: sideWith({ ...entry, ...marksOf("2"), ...account }),
    });

  const ofTheDevice = await joinedOf({ notes: "a" }, { password: "b" });
  const ofTheAccount = await joinedOf({ change: { days: 30 } }, {});

  assert.equal(
    ofTheDevice?.passkeyToChangeSince,
    marksOf("1").passkeyToChangeSince,
  );
  assert.equal(
    ofTheDevice?.passwordToChangeSince,
    marksOf("2").passwordToChangeSince,
  );
  assert.equal(
    ofTheAccount?.passkeyToChangeSince,
    marksOf("2").passkeyToChangeSince,
  );
  assert.equal(
    ofTheAccount?.passwordToChangeSince,
    marksOf("2").passwordToChangeSince,
  );
});

test("an entry whose note both changed, one of them with its password, stays twice: that of the account under its identifier, and the note and the password of the device under a new one", async () => {
  const { d1, d2, id } = await twoWith();
  await d2.change(id, { notes: "note of D2" });
  await d2.match();
  await d1.change(id, { notes: "note of D1", password: "of D1" });

  await d1.match();

  const entries = await d1.entries();
  assert.deepEqual(
    entries.map(({ notes, password }) => [notes, password]),
    [
      ["note of D2", "old-secret-1"],
      ["note of D1", "of D1"],
    ],
  );
  assert.equal(entries[0]?.id, id);
  assert.notEqual(entries[1]?.id, id);
});

test("agreements without the digests of the parts count, get them for an entry that the device did not change without a write to the account, and join no entry that both sides changed", async () => {
  const fake = serverOfTheTests();
  const entries = [entryOf("first", "a"), entryOf("second", "b")];
  const { one: d1, two: d2 } = await twoDevicesThatMatched(fake, entries);
  const [first, second] = entries;
  assert.ok(first && second);
  await keepTheAgreements(
    d1.holder(),
    Object.fromEntries(
      Object.entries(await d1.agreements()).map(
        ([id, { version, digest, sentByThisDevice }]) => [
          id,
          { version, digest, sentByThisDevice },
        ],
      ),
    ),
  );
  await d1.change(second.id, { notes: "note of D1" });
  await d2.change(second.id, { password: "of D2" });
  await d2.match();

  const puts = putsIn(await d1.matched());

  assert.deepEqual((await d1.agreements())[first.id], {
    version: 1,
    ...digestsByNode(first),
    sentByThisDevice: true,
  });
  assert.equal(puts.includes(lineOfThePutOf(first.id)), false);
  assert.deepEqual(
    (await d1.entries())
      .filter(({ title }) => title?.startsWith("second"))
      .map(({ password, notes }) => [password, notes]),
    [
      ["of D2", undefined],
      ["b", "note of D1"],
    ],
  );
});

const at = (time: string) => `2026-12-21T${time}:00.000Z` as const;

const digestOfTheValue = (value: string) =>
  createHash("sha256").update(value).digest("base64url");

const lineOf = (first: string, last: string, fields: Partial<Use> = {}) =>
  ({
    key: "org-one/101",
    name: "chat-1",
    from: "203.0.113.7",
    day: "2026-12-21",
    first: at(first),
    last: at(last),
    ...fields,
  }) satisfies Use;

const fromAnotherAddress = { from: "198.51.100.24" };

const keySeenOf = (value: string, fields: Partial<KeySeen> = {}) =>
  ({
    service: "neon",
    digest: digestOfTheValue(value),
    id: "org-one/101",
    name: "chat-1",
    ...fields,
  }) satisfies KeySeen;

const timesOf = (key: Entry) =>
  usesIn(key).map(({ key: id, from, day, first, last }) => [
    id,
    from,
    day,
    first,
    last,
  ]);

test("two devices that moved one line and added another hold one line from the first to the latest time, and the other", async () => {
  const { d1, d2, id } = await twoWith({ uses: [lineOf("10:00", "11:00")] });
  await d1.change(id, { uses: [lineOf("10:00", "12:00")] });
  await d2.change(id, {
    uses: [
      lineOf("10:00", "13:00"),
      lineOf("12:30", "12:30", fromAnotherAddress),
    ],
  });
  await d2.match();

  await d1.match();

  assert.deepEqual(
    new Set(timesOf(await theOnlyEntryOf(d1)).map(String)),
    new Set(
      [
        ["org-one/101", "203.0.113.7", "2026-12-21", at("10:00"), at("13:00")],
        [
          "org-one/101",
          "198.51.100.24",
          "2026-12-21",
          at("12:30"),
          at("12:30"),
        ],
      ].map(String),
    ),
  );
});

test("two devices that each added a line of one key, address and day hold one line of it, and the lines of another day and of another key beside it", async () => {
  const { d1, d2, id } = await twoWith();
  await d1.change(id, { uses: [lineOf("10:00", "12:00")] });
  await d2.change(id, {
    uses: [
      lineOf("09:00", "11:00"),
      lineOf("09:00", "09:00", { day: "2026-12-20" }),
      lineOf("09:30", "09:30", { key: "org-one/103", name: "chat-2" }),
    ],
  });
  await d2.match();

  await d1.match();

  assert.deepEqual(
    new Set(timesOf(await theOnlyEntryOf(d1)).map(String)),
    new Set(
      [
        ["org-one/101", "203.0.113.7", "2026-12-21", at("09:00"), at("12:00")],
        ["org-one/101", "203.0.113.7", "2026-12-20", at("09:00"), at("09:00")],
        ["org-one/103", "203.0.113.7", "2026-12-21", at("09:30"), at("09:30")],
      ].map(String),
    ),
  );
});

test("a key that two devices read holds the later one of each of its times", async () => {
  const { d1, d2, id } = await twoWith({
    keysSeen: [keySeenOf("old-secret-1")],
  });
  await d1.change(id, {
    keysSeen: [
      keySeenOf("old-secret-1", { readAt: at("10:00"), askedAt: at("09:30") }),
    ],
  });
  await d2.change(id, {
    keysSeen: [
      keySeenOf("old-secret-1", { readAt: at("11:00"), askedAt: at("09:00") }),
    ],
  });
  await d2.match();

  await d1.match();

  assert.deepEqual(keysSeenIn(await theOnlyEntryOf(d1)), [
    keySeenOf("old-secret-1", { readAt: at("11:00"), askedAt: at("09:30") }),
  ]);
});

test("the note of one device and the line that another added come together in one key", async () => {
  const { d1, d2, id } = await twoWith({ uses: [lineOf("10:00", "11:00")] });
  await d2.change(id, { notes: "note of D2" });
  await d2.match();
  await d1.change(id, {
    uses: [
      lineOf("10:00", "11:00"),
      lineOf("12:30", "12:30", fromAnotherAddress),
    ],
  });

  await d1.match();

  const key = await theOnlyEntryOf(d1);
  assert.equal(key.notes, "note of D2");
  assert.deepEqual(
    usesIn(key).map(({ from }) => from),
    ["203.0.113.7", "198.51.100.24"],
  );
});

test("the new value that one device read and the line that another added of the key before come together in one key", async () => {
  const { d1, d2, id } = await twoWith({
    keysSeen: [keySeenOf("old-secret-1")],
  });
  await d2.change(id, {
    password: "new-secret-2",
    passwordChangedAt: at("10:00"),
    keysSeen: [
      keySeenOf("old-secret-1", { replacedAt: at("10:00") }),
      keySeenOf("new-secret-2", { id: "org-one/103", name: "chat-2" }),
    ],
  });
  await d2.match();
  await d1.change(id, { uses: [lineOf("10:30", "10:30")] });

  await d1.match();

  const key = await theOnlyEntryOf(d1);
  assert.equal(key.password, "new-secret-2");
  assert.deepEqual(
    keysSeenIn(key).map(({ name, replacedAt }) => [name, replacedAt]),
    [
      ["chat-1", at("10:00")],
      ["chat-2", undefined],
    ],
  );
  assert.deepEqual(usesIn(key), [lineOf("10:30", "10:30")]);
});

test("a key whose value one device gave the entry again holds the later reading of another device and no time at which it was replaced", async () => {
  const seen = [
    keySeenOf("replaced-key", { replacedAt: at("08:00"), readAt: at("09:00") }),
    keySeenOf("old-secret-1", { id: "org-one/103", name: "chat-2" }),
  ];
  const { d1, d2, id } = await twoWith({ keysSeen: seen });
  await d1.change(id, {
    password: "replaced-key",
    passwordChangedAt: at("10:00"),
  });
  await d2.change(id, {
    keysSeen: [
      keySeenOf("replaced-key", {
        replacedAt: at("08:00"),
        readAt: at("11:00"),
      }),
      keySeenOf("old-secret-1", { id: "org-one/103", name: "chat-2" }),
    ],
  });
  await d2.match();

  await d1.match();

  const key = await theOnlyEntryOf(d1);
  assert.equal(key.password, "replaced-key");
  assert.deepEqual(
    keysSeenIn(key).map(({ name, readAt, replacedAt }) => [
      name,
      readAt,
      replacedAt,
    ]),
    [
      ["chat-1", at("11:00"), undefined],
      ["chat-2", undefined, undefined],
    ],
  );
});
