import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import { digestOf } from "chrome-vault/src/agreements";
import { firstGeneration } from "chrome-vault/src/company-statements";
import {
  generation as generationKind,
  version as versionKind,
} from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import type { Entry } from "chrome-vault/src/vault";
import { answeredWith } from "chrome-vault/test/account-pages";
import {
  addresses,
  leaves,
  sharedByThree,
} from "chrome-vault/test/company-devices";
import type { MemberDevice } from "chrome-vault/test/company-devices";
import {
  aMemberAt,
  entryIn,
  forgeIn,
  keptIn,
  lastingIn,
  linesOfThePutsIn,
  momentOfTheNewestGenerationIn,
  openedIn,
  putThatDoesNotOpen,
  saveInThePopupOf,
  sharedWithAThird,
  thirdLeaves,
} from "chrome-vault/test/entries-in-a-company";
import type { CompanyOfTheFake } from "chrome-vault/test/fake-companies";
import { digestByNode, entryOf } from "chrome-vault/test/match-devices";

const passkeyOfTheTests = {
  rpId: "example.com",
  credentialId: "credential",
} as const;

const firstVersion = versionKind.of(1);
const thirdVersion = versionKind.of(3);

const objectIn = z.looseObject({});

const marksOf = ({ passwordToChangeSince, passkeyToChangeSince }: Entry) => ({
  passwordToChangeSince,
  passkeyToChangeSince,
});

const lineOfTheList = (company: CompanyOfTheFake) =>
  `GET /api/companies/${company.id}/entries` as const;

async function turned(titles: string[]) {
  const shared = await sharedWithAThird(...titles);
  const { fake, company, d1, e1 } = shared;
  thirdLeaves(fake, company);
  await d1.match();
  await e1.match();
  return shared;
}

async function turnedWithoutTheEntries(titles: string[]) {
  const shared = await sharedWithAThird(...titles);
  return {
    ...shared,
    turn: async () => {
      const { fake, company, d1 } = shared;
      thirdLeaves(fake, company);
      fake.next(lineOfTheList(company), answeredWith(418));
      await d1.match();
      assert.equal(company.generations.length, 2);
    },
  };
}

const byTitle = (one: Entry, other: Entry) =>
  (one.title ?? "") < (other.title ?? "") ? -1 : 1;

const idOf = (entries: Entry[], at = 0) => {
  const id = entries[at]?.id;
  assert.ok(id);
  return id;
};

test("after a member left each entry of the company goes once more under the new key, with its content and the time of the turn, and a deleted one does not", async () => {
  const { fake, company, d1, e1, entries } = await sharedWithAThird(
    "1",
    "2",
    "deleted",
  );
  const gone = idOf(entries, 2);
  await e1.takeOut(gone);
  await e1.match();
  await d1.match();
  const before = await d1.entries();
  thirdLeaves(fake, company);

  const puts = linesOfThePutsIn(await d1.asksBelow(company));

  assert.deepEqual(
    puts.toSorted(),
    before.map(({ id }) => `PUT entries/${id}`).toSorted(),
  );
  const moment = momentOfTheNewestGenerationIn(company);
  for (const entry of before) {
    const { id, company: _, ...content } = entry;
    const { version, generation } = keptIn(company, id);
    assert.deepEqual([version, generation], [2, 2]);
    assert.deepEqual(JSON.parse(await openedIn(company, d1, id)), {
      ...content,
      passwordToChangeSince: moment,
    });
  }
  assert.deepEqual(linesOfThePutsIn(await d1.asksBelow(company)), []);
});

test("two devices that write the entries again at once after one turn add one version, and both files hold the same time", async () => {
  const { fake, company, d1, f1 } = await sharedByThree();
  const entries = ["1", "2"].map((title) => entryIn(company, title, "a"));
  await d1.add(...entries);
  await d1.match();
  await f1.match();
  await aMemberAt(addresses.s, { fake, company, approver: d1 });
  leaves(fake, company, addresses.s);
  fake.next(lineOfTheList(company), answeredWith(418));
  await d1.match();
  const held = f1.pages.holdAt(
    `PUT /api/companies/${company.id}/entries/${idOf(entries)}`,
  );
  const slower = f1.match();
  await held.arrived;
  await d1.match();
  held.release();
  await slower;

  await d1.match();
  await f1.match();

  const moment = momentOfTheNewestGenerationIn(company);
  assert.deepEqual(
    entries.map(({ id }) => keptIn(company, id).version),
    [2, 2],
  );
  assert.equal(company.entries.size, 2);
  for (const device of [d1, f1])
    assert.deepEqual(
      (await device.entries()).toSorted(byTitle),
      entries.map((entry) => ({ ...entry, passwordToChangeSince: moment })),
    );
});

test("a match that stopped after it wrote one of three entries again is gone on with by the next one", async () => {
  const { company, d1, turn } = await turnedWithoutTheEntries(["1", "2", "3"]);
  await turn();
  d1.pages.afterARequest = async (request) => {
    if (request.method === "PUT") d1.isLocked = true;
  };
  const [first, ...further] = linesOfThePutsIn(await d1.asksBelow(company));
  assert.ok(first);
  assert.deepEqual(further, []);
  d1.pages.afterARequest = async () => undefined;
  d1.isLocked = false;

  const puts = linesOfThePutsIn(await d1.asksBelow(company));

  assert.equal(puts.length, 2);
  assert.equal(puts.includes(first), false);
});

test("a change from before the turn is taken in and goes once under the new key, with the change", async () => {
  const { fake, company, d1, e1, entries } = await sharedWithAThird("GitHub");
  const id = idOf(entries);
  await e1.change(id, { password: "of E1" });
  await e1.match();
  thirdLeaves(fake, company);

  assert.deepEqual(linesOfThePutsIn(await d1.asksBelow(company)), [
    `PUT entries/${id}`,
  ]);

  assert.deepEqual(
    [keptIn(company, id).version, keptIn(company, id).generation],
    [3, 2],
  );
  assert.equal(
    objectIn.parse(JSON.parse(await openedIn(company, d1, id)))["password"],
    "of E1",
  );
});

test("a device writes no version of an entry of the older generation that it cannot open", async () => {
  const { fake, company, d1 } = await sharedWithAThird();
  putThatDoesNotOpen(company, {
    id: randomUUID(),
    version: firstVersion,
    deleted: false,
    generation: firstGeneration,
  });
  thirdLeaves(fake, company);

  assert.deepEqual(linesOfThePutsIn(await d1.asksBelow(company)), []);
});

test("a turn marks the password of an entry that no one changed and of one that the person changed, and sends each once with the mark", async () => {
  const { fake, company, d1, entries } = await sharedWithAThird("1", "2");
  await d1.change(idOf(entries, 1), { notes: "changed" });
  thirdLeaves(fake, company);

  const puts = linesOfThePutsIn(await d1.asksBelow(company));

  const moment = momentOfTheNewestGenerationIn(company);
  assert.equal(puts.length, 2);
  for (const { id } of entries) {
    assert.equal((await d1.entryOf(id)).passwordToChangeSince, moment);
    assert.equal(
      objectIn.parse(JSON.parse(await openedIn(company, d1, id)))[
        "passwordToChangeSince"
      ],
      moment,
    );
  }
  assert.equal((await d1.entryOf(idOf(entries, 1))).notes, "changed");
});

test("a second turn leaves the time of the first one in an entry", async () => {
  const { fake, company, d1, entries } = await turned(["GitHub"]);
  const id = idOf(entries);
  const first = momentOfTheNewestGenerationIn(company);
  await aMemberAt(addresses.s, { fake, company, approver: d1 });
  leaves(fake, company, addresses.s);

  await d1.match();

  assert.equal(keptIn(company, id).generation, 3);
  assert.notEqual(momentOfTheNewestGenerationIn(company), first);
  assert.equal((await d1.entryOf(id)).passwordToChangeSince, first);
});

test("another password in the popup takes the mark away on each device of the company, and another note leaves it", async () => {
  const { d1, e1, entries } = await turned(["1", "2"]);
  const [first, second] = [idOf(entries), idOf(entries, 1)];
  await saveInThePopupOf(e1, first, { password: "another" });
  await saveInThePopupOf(e1, second, { notes: "another" });

  await e1.match();
  await d1.match();

  for (const device of [d1, e1]) {
    const changed = await device.entryOf(first);
    const noted = await device.entryOf(second);
    assert.equal(changed.password, "another");
    assert.equal(changed.passwordToChangeSince, undefined);
    assert.equal(noted.notes, "another");
    assert.notEqual(noted.passwordToChangeSince, undefined);
  }
});

test("an entry that is added after a turn has no mark", async () => {
  const { company, d1, e1 } = await turned(["GitHub"]);
  const added = entryIn(company, "added", "a");
  await d1.add(added);

  await d1.match();
  await e1.match();

  for (const device of [d1, e1])
    assert.deepEqual(await device.entryOf(added.id), added);
});

test("a turn marks the passkey of an entry, and no password that is empty", async () => {
  const { fake, company, d1, entries } = await sharedWithAThird("1", "2");
  const [both, passkeyAlone] = [idOf(entries), idOf(entries, 1)];
  await d1.hold(
    (await d1.entries()).map((entry) => ({
      ...entry,
      passkey: passkeyOfTheTests,
      ...(entry.id === passkeyAlone && { password: "" }),
    })),
  );
  await d1.match();
  thirdLeaves(fake, company);

  await d1.match();

  const moment = momentOfTheNewestGenerationIn(company);
  assert.deepEqual(marksOf(await d1.entryOf(both)), {
    passwordToChangeSince: moment,
    passkeyToChangeSince: moment,
  });
  assert.deepEqual(marksOf(await d1.entryOf(passkeyAlone)), {
    passwordToChangeSince: undefined,
    passkeyToChangeSince: moment,
  });
});

test("a backup from before the turn takes the marks of the company and sends nothing", async () => {
  const { fake, company, d1, e1, entries } = await sharedWithAThird("1", "2");
  await d1.hold(
    (await d1.entries()).map((entry) =>
      entry.id === idOf(entries, 1)
        ? { ...entry, passkey: passkeyOfTheTests }
        : entry,
    ),
  );
  await d1.match();
  await e1.match();
  const backup = e1.file();
  thirdLeaves(fake, company);
  await d1.match();
  await e1.match();
  const marked = (await d1.entries()).toSorted(byTitle);
  e1.restore(backup);

  assert.deepEqual(linesOfThePutsIn(await e1.asksBelow(company)), []);

  assert.deepEqual((await e1.entries()).toSorted(byTitle), marked);
  assert.deepEqual((await d1.entries()).toSorted(byTitle), marked);
  assert.equal(
    marked.filter((entry) => entry.passkeyToChangeSince !== undefined).length,
    1,
  );
});

test("a mark that the listed version does not have is taken away from an entry that is the same else", async () => {
  const { company, e1, entries } = await turned(["GitHub"]);
  const id = idOf(entries);
  const { passwordToChangeSince: _, ...unmarked } = await e1.entryOf(id);
  await forgeIn(company, e1, {
    id,
    version: thirdVersion,
    deleted: false,
    generation: generationKind.of(2),
    entry: unmarked,
  });

  assert.deepEqual(linesOfThePutsIn(await e1.asksBelow(company)), []);

  assert.deepEqual(await e1.entryOf(id), unmarked);
});

test("the digest of an entry is over its content without its identifier, its times, its marks and the entry that it moved to", async () => {
  const entry = {
    ...entryOf("GitHub", "a"),
    company: randomUUID(),
    movedTo: randomUUID(),
    passwordToChangeSince: "2026-12-05T09:10:11.012Z",
    passkeyToChangeSince: "2026-12-05T09:10:11.012Z",
  };
  const {
    movedTo: _,
    passwordToChangeSince: __,
    passkeyToChangeSince: ___,
    ...content
  } = entry;

  assert.equal(await digestOf(entry), digestByNode(entry));
  assert.equal(await digestOf(entry), await digestOf(content));
  assert.notEqual(
    await digestOf(entry),
    await digestOf({ ...entry, company: randomUUID() }),
  );
});

test("a change, a deletion and a new entry under the key of a generation that the company left behind change nothing on a device", async () => {
  const { company, e1, entries } = await turned(["1", "2", "3"]);
  const [changed, deleted, changedHere] = [
    idOf(entries),
    idOf(entries, 1),
    idOf(entries, 2),
  ];
  await e1.change(changedHere, { password: "of E1" });
  const forged = {
    deleted: false,
    generation: firstGeneration,
    entry: { password: "x" },
  };
  await forgeIn(company, e1, { ...forged, id: changed, version: thirdVersion });
  for (const id of [deleted, changedHere])
    await forgeIn(company, e1, {
      ...forged,
      id,
      version: thirdVersion,
      deleted: true,
    });
  await forgeIn(company, e1, {
    ...forged,
    id: randomUUID(),
    version: firstVersion,
  });
  const file = e1.file();

  assert.deepEqual(linesOfThePutsIn(await e1.asksBelow(company)), []);

  assert.equal(e1.file(), file);
  assert.equal((await e1.told(company)).entries?.notRead, 3);
});

test("an entry that no device can open does not put off that the devices leave the older generation behind", async () => {
  const { fake, company, d1, e1, entries } = await sharedWithAThird("GitHub");
  putThatDoesNotOpen(company, {
    id: randomUUID(),
    version: firstVersion,
    deleted: false,
    generation: firstGeneration,
  });
  thirdLeaves(fake, company);
  for (const device of [d1, e1]) await device.match();
  const forged = {
    deleted: false,
    generation: firstGeneration,
    entry: { password: "x" },
  };
  await forgeIn(company, e1, {
    ...forged,
    id: idOf(entries),
    version: thirdVersion,
  });
  await forgeIn(company, e1, {
    ...forged,
    id: randomUUID(),
    version: firstVersion,
  });
  const files = [d1.file(), e1.file()];

  for (const device of [d1, e1]) await device.match();

  assert.deepEqual([d1.file(), e1.file()], files);
});

test("a device that was away during the turn takes a change and a deletion of the older generation", async () => {
  const { company, d1, e1, entries, turn } = await turnedWithoutTheEntries([
    "1",
    "2",
  ]);
  await d1.change(idOf(entries), { password: "of D1" });
  await d1.takeOut(idOf(entries, 1));
  await d1.match();
  await turn();

  await e1.match();

  assert.deepEqual(
    (await e1.entries()).map(({ id, password }) => [id, password]),
    [[idOf(entries), "of D1"]],
  );
  assert.deepEqual(lastingIn(company), [idOf(entries)]);
});

const passwordsOn = async (device: MemberDevice) =>
  (await device.entries()).map(({ password }) => password).toSorted();

test("a device whose first match under the new generation was cut takes the changes of the older one in the next match", async () => {
  const { fake, company, d1, e1, entries, turn } =
    await turnedWithoutTheEntries(["1", "2"]);
  await d1.change(idOf(entries), { password: "one of D1" });
  await d1.change(idOf(entries, 1), { password: "two of D1" });
  await d1.match();
  await turn();
  fake.next(`${lineOfTheList(company)}?*`, answeredWith(418));
  await e1.match();
  assert.deepEqual(await passwordsOn(e1), ["password of 1", "password of 2"]);

  await e1.match();

  assert.deepEqual(await passwordsOn(e1), ["one of D1", "two of D1"]);
});
