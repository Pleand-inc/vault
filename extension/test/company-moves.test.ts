import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import { forTheEntryInUse } from "chrome-vault/src/entry-screens";
import type { FormWithAPlace } from "chrome-vault/src/entry-screens";
import { takeTheCompaniesLeft } from "chrome-vault/src/left-companies";
import {
  entriesInUse,
  movesPointedAnew,
  standOfTheMoveOf,
  withoutTheEntry,
} from "chrome-vault/src/moves";
import type { Entry } from "chrome-vault/src/vault";
import { answeredWith, linesOf } from "chrome-vault/test/account-pages";
import {
  addresses,
  leaves,
  sharedCompany,
} from "chrome-vault/test/company-devices";
import type { MemberDevice } from "chrome-vault/test/company-devices";
import {
  contentsOf,
  inASecondCompany,
  keptIn,
  lastingIn,
  saveInThePopupOf,
  sharedWith,
  signedDeviceBeside,
} from "chrome-vault/test/entries-in-a-company";
import type { CompanyOfTheFake } from "chrome-vault/test/fake-companies";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import { entryOf, identifiersOf } from "chrome-vault/test/match-devices";

async function move(
  device: MemberDevice,
  id: string,
  fields: Partial<FormWithAPlace>,
) {
  await saveInThePopupOf(device, id, fields);
  const moved = (await device.entryOf(id)).movedTo;
  assert.ok(moved);
  return moved;
}

const accountAt = (fake: ServerOfTheTests, address: string) =>
  fake.personOf(address).entries;

const putsOf = async (device: MemberDevice) =>
  linesOf(await device.asksIn(() => device.match())).filter((line) =>
    line.startsWith("PUT "),
  );

const inTheAccount = (id: string) => `PUT /api/entries/${id}` as const;

const inTheCompany = (company: CompanyOfTheFake, id: string) =>
  `PUT /api/companies/${company.id}/entries/${id}` as const;

const named = (id: string, movedTo?: string) =>
  ({
    id,
    password: "",
    ...(movedTo !== undefined && { movedTo }),
  }) satisfies Entry;

test("the entries in use are those that no move leads away from, and a move to an entry that the file does not hold counts for nothing", () => {
  const entries = [
    named("a", "b"),
    named("b", "c"),
    named("c"),
    named("d", "gone"),
    named("e", "e"),
  ];

  assert.deepEqual(identifiersOf(entriesInUse(entries)), ["c", "d", "e"]);
  assert.deepEqual(identifiersOf(withoutTheEntry(entries, "c")), ["d", "e"]);
  assert.deepEqual(identifiersOf(withoutTheEntry(entries, "d")), [
    "a",
    "b",
    "c",
    "e",
  ]);
});

const withoutTheLast = (held: Entry[]) => held.slice(0, -1);

test("a change of the entry of a screen is applied while the file uses that entry, also when its move leads to no entry of the file, and hands the entries back as they came for the old entry of a move and for one that the file does not hold", () => {
  const entries = [named("old", "new"), named("new"), named("lost", "gone")];

  assert.deepEqual(
    identifiersOf(forTheEntryInUse("new", withoutTheLast)(entries)),
    ["new", "old"],
  );
  assert.deepEqual(
    identifiersOf(forTheEntryInUse("lost", withoutTheLast)(entries)),
    ["new", "old"],
  );
  assert.equal(forTheEntryInUse("old", withoutTheLast)(entries), entries);
  assert.equal(forTheEntryInUse("gone", withoutTheLast)(entries), entries);
});

for (const [name, circle] of [
  ["itself", [named("a", "a")]],
  ["another one that names it", [named("a", "b"), named("b", "a")]],
  [
    "another one, which leads back over a third",
    [named("a", "b"), named("b", "c"), named("c", "a")],
  ],
] as const)
  test(`an entry that names ${name} is used as one that did not move, and an entry outside that leads to it is passed over and goes with it`, () => {
    const entries = [named("older", "old"), named("old", "a"), ...circle];
    const others = identifiersOf(circle.slice(1));

    assert.deepEqual(
      identifiersOf(entriesInUse(entries)),
      identifiersOf([...circle]),
    );
    assert.equal(
      standOfTheMoveOf(circle[0], entries, new Set(["old"])),
      "none",
    );
    assert.deepEqual(identifiersOf(withoutTheEntry(entries, "a")), others);
  });

test("a move waits until the entry at its end was taken, went through after that, also when the file holds that entry no longer, and is none when it leads to nothing that was taken", () => {
  const entries = [
    named("a", "b"),
    named("b", "c"),
    named("c"),
    named("d", "x"),
  ];
  const standOf = (id: string, taken: string[]) => {
    const entry = entries.find((each) => each.id === id);
    assert.ok(entry);
    return standOfTheMoveOf(entry, entries, new Set(taken));
  };

  assert.equal(standOf("a", []), "waits");
  assert.equal(standOf("a", ["b"]), "waits");
  assert.equal(standOf("a", ["c"]), "went-through");
  assert.equal(standOf("c", ["c"]), "none");
  assert.equal(standOf("d", []), "none");
  assert.equal(standOf("d", ["x"]), "went-through");
});

test("a move follows its entry to another identifier, through each identifier that it got", () => {
  assert.deepEqual(
    movesPointedAnew(
      [named("a", "b"), named("other", "kept")],
      new Map([
        ["b", "c"],
        ["c", "d"],
      ]),
    ),
    [named("a", "d"), named("other", "kept")],
  );
});

test("an entry of the person that goes to a company is deleted on the account after the company took the new one, and another device holds it once", async () => {
  const { fake, company, d1 } = await sharedCompany();
  const entry = entryOf("GitHub", "a");
  await d1.add(entry);
  await d1.match();
  const d2 = await signedDeviceBeside(d1);
  assert.deepEqual(identifiersOf(await d2.entries()), [entry.id]);
  const moved = await move(d1, entry.id, { company: company.id });

  assert.deepEqual(
    [...(await putsOf(d1)), ...(await putsOf(d1))],
    [inTheCompany(company, moved), inTheAccount(entry.id)],
  );
  await d2.match();

  assert.equal(keptIn(company, moved).version, 1);
  assert.equal(accountAt(fake, addresses.p).get(entry.id)?.deleted, true);
  assert.deepEqual(identifiersOf(await d1.entries()), [moved]);
  assert.deepEqual(contentsOf(await d2.entries()), [
    { title: "GitHub", password: "a", company: company.id },
  ]);
});

test("an entry of a company goes to the person, and another one to another company, and a member of the first company alone holds neither", async () => {
  const { fake, company, d1, e1 } = await sharedWith("1", "2");
  const second = await inASecondCompany(fake, d1, e1);
  leaves(fake, second, addresses.p);
  const [one, other] = await d1.entries();
  assert.ok(one && other);
  await move(e1, one.id, { company: null });
  await move(e1, other.id, { company: second.id });

  await e1.match();
  await e1.match();
  await d1.match();

  for (const { id } of [one, other])
    assert.equal(keptIn(company, id).deleted, true);
  assert.deepEqual(await d1.entries(), []);
  assert.deepEqual(contentsOf(await e1.entries()), [
    { title: one.title, password: one.password, company: undefined },
    { title: other.title, password: other.password, company: second.id },
  ]);
  assert.ok((await e1.entries()).every((entry) => !("movedTo" in entry)));
});

test("an entry stays where it was as long as the other place did not take it", async () => {
  const { fake, company, d1 } = await sharedCompany();
  const entry = entryOf("GitHub", "a");
  await d1.add(entry);
  await d1.match();
  const moved = await move(d1, entry.id, { company: company.id });
  for (const _ of [1, 2, 3]) {
    fake.next(inTheCompany(company, moved), answeredWith(503));
    await d1.match();
  }
  const kept = accountAt(fake, addresses.p);

  assert.deepEqual(
    [kept.get(entry.id)?.deleted, kept.get(entry.id)?.version],
    [false, 1],
  );
  await d1.match();
  await d1.match();
  assert.equal(kept.get(entry.id)?.deleted, true);
});

test("an entry that moved twice before a match is sent under its last identifier alone", async () => {
  const { fake, company, d1 } = await sharedCompany();
  const entry = entryOf("GitHub", "a");
  await d1.add(entry);
  await d1.match();
  const between = await move(d1, entry.id, { company: company.id });
  const last = await move(d1, between, { company: null });

  await d1.match();
  await d1.match();

  assert.deepEqual(identifiersOf(await d1.entries()), [last]);
  assert.deepEqual(
    [...accountAt(fake, addresses.p)]
      .filter(([, { deleted }]) => !deleted)
      .map(([id]) => id),
    [last],
  );
  assert.equal(company.entries.size, 0);
});

test("an entry that goes to a company before it was ever sent never stands on the account", async () => {
  const { fake, company, d1 } = await sharedCompany();
  const entry = entryOf("GitHub", "a");
  await d1.add(entry);
  const moved = await move(d1, entry.id, { company: company.id });

  await d1.match();
  await d1.match();

  assert.deepEqual([...accountAt(fake, addresses.p).keys()], []);
  assert.deepEqual(lastingIn(company), [moved]);
  assert.deepEqual(identifiersOf(await d1.entries()), [moved]);
});

test("a change of another device while a move waits stays beside the entry that moved", async () => {
  const { company, d1, e1, entries } = await sharedWith("GitHub");
  const id = entries[0]?.id ?? "";
  await move(e1, id, { company: null });
  await d1.change(id, { password: "of D1" });
  await d1.match();

  await e1.match();
  await e1.match();

  assert.equal(keptIn(company, id).deleted, false);
  assert.deepEqual(contentsOf(await e1.entries()), [
    { title: "GitHub", password: "of D1", company: company.id },
    { title: "GitHub", password: "password of GitHub", company: undefined },
  ]);
});

test("a moved entry that is deleted before a match is deleted where it was, and goes nowhere", async () => {
  const { fake, company, d1 } = await sharedCompany();
  const entry = entryOf("GitHub", "a");
  await d1.add(entry);
  await d1.match();
  const moved = await move(d1, entry.id, { company: company.id });
  await d1.hold(withoutTheEntry(await d1.entries(), moved));

  await d1.match();

  assert.deepEqual(await d1.entries(), []);
  assert.equal(accountAt(fake, addresses.p).get(entry.id)?.deleted, true);
  assert.equal(company.entries.size, 0);
});

test("an entry that moved to a company and back and is deleted before a match is deleted on the account under its first identifier alone, and no match brings it back", async () => {
  const { fake, company, d1 } = await sharedCompany();
  const entry = entryOf("GitHub", "a");
  await d1.add(entry);
  await d1.match();
  const between = await move(d1, entry.id, { company: company.id });
  const last = await move(d1, between, { company: null });
  await d1.hold(withoutTheEntry(await d1.entries(), last));
  assert.deepEqual(await d1.entries(), []);

  await d1.match();
  await d1.match();

  assert.deepEqual(await d1.entries(), []);
  assert.deepEqual(
    [...accountAt(fake, addresses.p)].map(([id, { deleted }]) => [id, deleted]),
    [[entry.id, true]],
  );
  assert.equal(company.entries.size, 0);
});

test("an entry of a company that moves and is deleted by another member stays until the move went through", async () => {
  const { company, d1, e1, entries } = await sharedWith("GitHub");
  const id = entries[0]?.id ?? "";
  const moved = await move(e1, id, { company: null });
  await d1.takeOut(id);
  await d1.match();

  await e1.match();
  await e1.match();

  assert.deepEqual(identifiersOf(await e1.entries()), [moved]);
  assert.deepEqual(lastingIn(company), []);
});

test("an entry of the person that was to go to a company that the person left stays as it was, once, and nothing is told of it", async () => {
  const { fake, company, e1 } = await sharedCompany();
  const entry = entryOf("GitHub", "a");
  await e1.add(entry);
  await e1.match();
  await move(e1, entry.id, { company: company.id });
  leaves(fake, company, addresses.q);

  assert.deepEqual(await putsOf(e1), []);

  assert.deepEqual(await e1.entries(), [entry]);
  assert.equal(accountAt(fake, addresses.q).get(entry.id)?.version, 1);
  assert.deepEqual(await takeTheCompaniesLeft(e1.holder()), []);
});

test("an entry whose note changed with a move to a company that the person left stays as it was beside the one with the new note", async () => {
  const { fake, company, e1 } = await sharedCompany();
  const entry = { ...entryOf("GitHub", "a"), notes: "old" };
  await e1.add(entry);
  await e1.match();
  const moved = await move(e1, entry.id, {
    company: company.id,
    notes: "new",
  });
  leaves(fake, company, addresses.q);

  await e1.match();

  const [old, further, ...rest] = await e1.entries();
  assert.deepEqual(rest, []);
  assert.deepEqual(old, entry);
  assert.equal(further?.notes, "new");
  assert.notEqual(further.id, moved);
  assert.equal(further.company, undefined);
});

test("an entry that moves out of a company that the person left stays as the entry of the person that the move made, and none counts as kept", async () => {
  const { fake, company, e1, entries } = await sharedWith("GitHub");
  const id = entries[0]?.id ?? "";
  const moved = await move(e1, id, { company: null });
  leaves(fake, company, addresses.q);

  await e1.match();

  assert.deepEqual(identifiersOf(await e1.entries()), [moved]);
  assert.deepEqual(
    (await takeTheCompaniesLeft(e1.holder())).map(({ kept }) => kept),
    [0],
  );
});

test("an entry of the person that went to a company is no longer on the account after the person left before the deletion was sent", async () => {
  const { fake, company, e1 } = await sharedCompany();
  const entry = entryOf("GitHub", "a");
  await e1.add(entry);
  await e1.match();
  await move(e1, entry.id, { company: company.id });
  await e1.match();
  leaves(fake, company, addresses.q);
  fake.next("GET /api/entries", answeredWith(503));
  await e1.match();

  await e1.match();
  await e1.match();

  assert.deepEqual(await e1.entries(), []);
  assert.equal(accountAt(fake, addresses.q).get(entry.id)?.deleted, true);
  assert.equal(company.entries.size, 1);
});

test("a field that names an entry which the file does not hold and no place took leaves an entry as one without it", async () => {
  const { company, e1 } = await sharedCompany();
  const entry = { ...entryOf("GitHub", "a"), movedTo: randomUUID() };
  await e1.add(entry);

  assert.deepEqual(await putsOf(e1), [inTheAccount(entry.id)]);
  assert.equal(company.entries.size, 0);
});
