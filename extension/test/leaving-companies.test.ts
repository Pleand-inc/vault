import assert from "node:assert/strict";
import { test } from "node:test";

import { titleOfAChangeOn } from "chrome-vault/src/account-words";
import { agreementsOfTheCompanies } from "chrome-vault/src/agreements";
import { nameOfTheConnectionOf } from "chrome-vault/src/connection";
import { takeTheCompaniesLeft } from "chrome-vault/src/left-companies";
import { z } from "chrome-vault/src/schemas";
import {
  nameOfTheAgreementsOfTheCompaniesOf,
  nameOfTheCompaniesOf,
  nameOfTheLeftCompaniesOf,
} from "chrome-vault/src/store";
import {
  addressStep,
  answeredWith,
  linesOf,
} from "chrome-vault/test/account-pages";
import {
  addresses,
  endsTheDevice,
  leaves,
  nameOfTheCompany,
  setMember,
} from "chrome-vault/test/company-devices";
import type { MemberDevice } from "chrome-vault/test/company-devices";
import {
  contentsOf,
  entryIn,
  inASecondCompany,
  linesOfThePutsIn,
  lastingIn,
  sharedWith,
  sharedWithAThird,
  signedDeviceBeside,
  thirdLeaves,
} from "chrome-vault/test/entries-in-a-company";
import type { CompanyOfTheFake } from "chrome-vault/test/fake-companies";
import {
  connectedAgain,
  entryOf,
  identifiersOf,
  openedByNodeUnderTheKeyOfTheFile,
} from "chrome-vault/test/match-devices";
import { milliseconds } from "code-checks/values/time";

const agreementsByCompany = z.record(
  z.string(),
  z.record(z.string(), z.unknown()),
);

async function keepsNothingOf(device: MemberDevice, company: CompanyOfTheFake) {
  const kept = await device.kept(company);
  const agreements = await agreementsOfTheCompanies(device.holder());
  assert.equal(kept?.name, null);
  assert.deepEqual(kept.keys, {});
  assert.equal(agreements[company.id], undefined);
}

async function memberOfTwo() {
  const shared = await sharedWith("1", "2");
  const { fake, d1, e1 } = shared;
  const second = await inASecondCompany(fake, d1, e1);
  const ofTheSecond = entryIn(second, "of the second", "b");
  const own = entryOf("of the person", "c");
  await e1.add(ofTheSecond, own);
  await e1.match();
  return { ...shared, second, ofTheSecond, own };
}

test("a person who left a company keeps the entries of the other one and of the person, without a key, an agreement or the name of the first, and no deletion is sent", async () => {
  const { fake, company, second, d1, e1, ofTheSecond, own } =
    await memberOfTwo();
  leaves(fake, company, addresses.q);

  const lines = linesOf(await e1.asksIn(() => e1.match()));

  assert.ok(lines.every((line) => !line.startsWith("PUT ")));
  assert.deepEqual(
    identifiersOf(await e1.entries()),
    identifiersOf([ofTheSecond, own]),
  );
  await keepsNothingOf(e1, company);
  assert.equal(await e1.root(company), await d1.id());
  assert.ok((await e1.keys(second))["1"]);
  await d1.match();
  assert.equal(
    (await d1.entries()).filter((entry) => entry.company === company.id).length,
    2,
  );
  assert.deepEqual(await takeTheCompaniesLeft(e1.holder()), [
    { name: nameOfTheCompany, removed: 2, kept: 0 },
  ]);
});

test("a device whose enrollment an admin ended holds no entry of the company, keeps its root, and does not enroll again", async () => {
  const { company, d1, e1 } = await sharedWith("1");
  const enrolled = company.enrollments.find(
    ({ person }) => person !== company.grants[0]?.person,
  );
  assert.ok(enrolled);
  enrolled.endedAt = new Date();

  for (const _ of ["first match", "second match"])
    assert.deepEqual(await e1.writesOf(company), []);

  assert.deepEqual(await e1.entries(), []);
  await keepsNothingOf(e1, company);
  assert.equal(await e1.root(company), await d1.id());
  assert.equal(await e1.standing(company), "enrollment-ended");
});

test("a person who came back gets a wrapping of the turned key without a press, and the entries again", async () => {
  const { fake, company, d1, e1, entries } = await sharedWith("1", "2");
  leaves(fake, company, addresses.q);
  await e1.match();
  await d1.match();
  assert.equal(company.generations.length, 2);
  setMember(fake, company, { address: addresses.q, mayManage: false });

  await d1.match();
  await e1.match();

  assert.deepEqual(identifiersOf(await e1.entries()), identifiersOf(entries));
  assert.deepEqual(Object.keys(await e1.keys(company)).at(-1), "2");
});

test("a new entry and a changed one of a company that the person left stay as entries of the person under new identifiers, the one that was sent goes, and the account gets the two", async () => {
  const { fake, company, e1, entries } = await sharedWith("changed", "sent");
  const changed = entries[0]?.id ?? "";
  const added = entryIn(company, "added", "a");
  await e1.add(added);
  await e1.change(changed, { password: "of E1" });
  leaves(fake, company, addresses.q);

  const lines = linesOf(await e1.asksIn(() => e1.match()));

  assert.ok(lines.every((line) => !line.includes("/entries/")));
  assert.deepEqual(contentsOf(await e1.entries()), [
    { title: "added", password: "a", company: undefined },
    { title: "changed", password: "of E1", company: undefined },
  ]);
  const kept = identifiersOf(await e1.entries());
  assert.ok(!kept.includes(added.id) && !kept.includes(changed));
  await e1.match();
  assert.deepEqual(
    [...fake.personOf(addresses.q).entries.keys()].toSorted(),
    kept,
  );
  assert.deepEqual(await takeTheCompaniesLeft(e1.holder()), [
    { name: nameOfTheCompany, removed: 1, kept: 2 },
  ]);
});

test("an entry of a company that was not sent stays after the connection ended, and goes to the account after a new connection", async () => {
  const { fake, company, e1 } = await sharedWith("sent");
  const added = entryIn(company, "added", "a");
  await e1.add(added);
  await endsTheDevice(e1);
  fake.advance(milliseconds.of(1));
  await e1.match();

  assert.deepEqual(contentsOf(await e1.entries()), [
    { title: "added", password: "a", company: undefined },
  ]);
  await connectedAgain(e1);
  await e1.match();

  assert.deepEqual(
    [...fake.personOf(addresses.q).entries.keys()],
    identifiersOf(await e1.entries()),
  );
});

test("an entry that differs from what was sent by the marks of a turn alone counts as sent when the person left", async () => {
  const { fake, company, d1, e1, entries } = await sharedWithAThird("1");
  const id = entries[0]?.id ?? "";
  thirdLeaves(fake, company);
  fake.next(`GET /api/companies/${company.id}/entries`, answeredWith(418));
  await d1.match();
  fake.next(
    `PUT /api/companies/${company.id}/entries/${id}`,
    answeredWith(503),
  );
  await e1.match();
  assert.ok((await e1.entryOf(id)).passwordToChangeSince);
  leaves(fake, company, addresses.q);

  await e1.match();

  assert.deepEqual(await e1.entries(), []);
});

test("a device that another device ended keeps the entries of the person alone and no key of a company, and asks nothing after the answer that ended it", async () => {
  const { company, second, e1, own } = await memberOfTwo();
  await endsTheDevice(e1);

  assert.deepEqual(linesOf(await e1.asksIn(() => e1.match())), [
    "GET /api/entries",
  ]);

  assert.deepEqual(await e1.entries(), [own]);
  for (const each of [company, second]) await keepsNothingOf(e1, each);
  assert.equal((await e1.pages.held()).state.kind, "ended");
  assert.deepEqual(await e1.asksIn(() => e1.match()), []);
});

test("a device whose vault locked between the end of its connection and the write of the file removes the entries when the vault is open again, without a request", async () => {
  const { e1, own } = await memberOfTwo();
  await endsTheDevice(e1);
  e1.pages.afterARequest = async () => {
    e1.isLocked = (await e1.pages.held()).state.kind === "connected";
  };
  await e1.match();
  assert.equal((await e1.entries()).length, 4);
  assert.equal(e1.isLocked, true);
  e1.pages.afterARequest = async () => undefined;
  e1.isLocked = false;
  await e1.match();

  assert.deepEqual(await e1.entries(), [own]);
  assert.deepEqual(await e1.asksIn(() => e1.match()), []);
});

test("a device whose program did not take the write removes the entries in the next match after the end of its connection", async () => {
  const { e1, own } = await memberOfTwo();
  await endsTheDevice(e1);
  e1.refusesWrites = true;
  await e1.match();
  assert.equal((await e1.pages.held()).state.kind, "ended");
  assert.equal((await e1.entries()).length, 4);
  e1.refusesWrites = false;

  assert.deepEqual(await e1.asksIn(() => e1.match()), []);

  assert.deepEqual(await e1.entries(), [own]);
});

test("연결 끊기 at this device takes the entries of each company out of the file before the connection leaves the storage, and tells of them", async () => {
  const { e1, own } = await memberOfTwo();
  const connectionsAtTheWrites = new Array<boolean>();
  const nameOfTheConnection = nameOfTheConnectionOf(e1.file().id);
  e1.afterAWrite = () =>
    connectionsAtTheWrites.push(e1.pages.storage.data.has(nameOfTheConnection));
  const at = await e1.atTheRowOf(e1);

  addressStep(await at.end());

  assert.deepEqual(await e1.entries(), [own]);
  assert.deepEqual(connectionsAtTheWrites, [true]);
  assert.deepEqual(
    [...e1.pages.storage.data.keys()],
    [nameOfTheLeftCompaniesOf(e1.file().id)],
  );
  assert.deepEqual(
    (await takeTheCompaniesLeft(e1.holder())).map(({ removed }) => removed),
    [2, 1],
  );
});

test("연결 끊기 at this device that the server answers with 503 leaves the entries of a company in the file", async () => {
  const { fake, e1 } = await sharedWith("1", "2");
  const at = await e1.atTheRowOf(e1);
  fake.next(`POST /api/devices/${await e1.id()}/end`, answeredWith(503));

  await at.end();

  assert.equal((await e1.entries()).length, 2);
  assert.equal((await e1.pages.held()).state.kind, "connected");
});

test("an own end after which the vault locked keeps the connection and the entries, and the page that is loaded on the open vault removes both", async () => {
  const { e1 } = await sharedWith("1", "2");
  const { holder } = e1.pages;
  const at = await e1.atTheRowOf(e1);
  e1.pages.afterARequest = async () => {
    e1.pages.holder = { kind: "locked" };
  };

  assert.deepEqual(await at.end(), { kind: "locked" });

  e1.pages.afterARequest = async () => undefined;
  e1.pages.holder = holder;
  assert.ok(await e1.pages.connection());
  assert.equal((await e1.entries()).length, 2);
  addressStep(await e1.pages.page().load());
  assert.deepEqual(await e1.entries(), []);
  assert.equal(await e1.pages.connection(), null);
});

for (const [name, goesOn] of [
  ["the next match", (e1: MemberDevice) => e1.match()],
  ["the page that is loaded", (e1: MemberDevice) => e1.pages.page().load()],
] as const)
  test(`an own end whose write the program refused keeps the connection, and ${name} removes the entries and the connection`, async () => {
    const { e1 } = await sharedWith("1", "2");
    const at = await e1.atTheRowOf(e1);
    e1.refusesWrites = true;

    assert.deepEqual(await at.end(), { kind: "ended" });

    assert.ok(await e1.pages.connection());
    assert.equal((await e1.entries()).length, 2);
    e1.refusesWrites = false;
    await goesOn(e1);
    assert.deepEqual(await e1.entries(), []);
    assert.equal(await e1.pages.connection(), null);
  });

test("the page of a device that another one ended removes the entries of a company and says that the connection ended", async () => {
  const { e1 } = await sharedWith("1", "2");
  await endsTheDevice(e1);

  assert.deepEqual(await e1.pages.page().load(), { kind: "ended" });

  assert.deepEqual(await e1.entries(), []);
  assert.deepEqual(await takeTheCompaniesLeft(e1.holder()), [
    { name: nameOfTheCompany, removed: 2, kept: 0 },
  ]);
});

test("a device that is connected again after its end gets the entries of the company from a further device of its person, without a press", async () => {
  const { company, e1, entries } = await sharedWith("1", "2");
  const e2 = await signedDeviceBeside(e1);
  await endsTheDevice(e1);
  await e1.match();
  assert.deepEqual(await e1.entries(), []);
  await connectedAgain(e1);

  await e2.match();
  await e1.match();

  assert.deepEqual(identifiersOf(await e1.entries()), identifiersOf(entries));
  assert.equal(await e1.standing(company), "shares");
});

test("a company that the device never kept a name of is left with its entries, under no name", async () => {
  const { fake, company, e1 } = await sharedWith("1");
  leaves(fake, company, addresses.q);
  await e1.match();
  await takeTheCompaniesLeft(e1.holder());
  await e1.add(entryIn(company, "restored", "a"));

  await e1.match();

  assert.deepEqual(contentsOf(await e1.entries()), [
    { title: "restored", password: "a", company: undefined },
  ]);
  assert.deepEqual(await takeTheCompaniesLeft(e1.holder()), [
    { name: null, removed: 0, kept: 1 },
  ]);
});

test("what is told of a company that was left stands sealed under the key of the file, adds up over the matches, and is taken once", async () => {
  const { fake, company, second, e1 } = await memberOfTwo();
  const name = nameOfTheLeftCompaniesOf(e1.file().id);
  leaves(fake, company, addresses.q);
  await e1.match();
  assert.deepEqual(
    JSON.parse(
      openedByNodeUnderTheKeyOfTheFile(
        e1,
        e1.pages.storage.data.get(name),
        `chrome-vault/account-companies-left/v1/${e1.file().id}`,
      ),
    ),
    [{ name: nameOfTheCompany, removed: 2, kept: 0 }],
  );
  leaves(fake, second, addresses.q);
  await e1.match();

  assert.deepEqual(await takeTheCompaniesLeft(e1.holder()), [
    { name: nameOfTheCompany, removed: 2, kept: 0 },
    { name: "가나상사", removed: 1, kept: 0 },
  ]);
  assert.deepEqual(await takeTheCompaniesLeft(e1.holder()), []);
  assert.equal(e1.pages.storage.data.has(name), false);
});

test("a restore of an older backup takes the change of another member and keeps the older one as a new entry of the company, and deletes nothing", async () => {
  const { company, d1, e1, entries } = await sharedWith("GitHub");
  const id = entries[0]?.id ?? "";
  const backup = e1.file();
  await d1.change(id, { password: "of D1" });
  await d1.match();
  await e1.match();
  e1.restore(backup);

  await e1.match();

  assert.deepEqual(contentsOf(await e1.entries()), [
    { title: "GitHub", password: "of D1", company: company.id },
    {
      title: titleOfAChangeOn("GitHub", e1.pages.name),
      password: "password of GitHub",
      company: company.id,
    },
  ]);
  assert.equal(lastingIn(company).length, 2);
});

test("a restore leaves the item of the roots and the keys as it was and no agreement of a company", async () => {
  const { e1 } = await sharedWith("GitHub");
  const { data } = e1.pages.storage;
  const vault = e1.file().id;
  const kept = data.get(nameOfTheCompaniesOf(vault));
  assert.ok(data.has(nameOfTheAgreementsOfTheCompaniesOf(vault)));

  e1.restore(e1.file());

  assert.equal(data.get(nameOfTheCompaniesOf(vault)), kept);
  assert.equal(data.has(nameOfTheAgreementsOfTheCompaniesOf(vault)), false);
});

test("the agreements of the companies stand in one item that opens outside the extension with the key of the file, one a company", async () => {
  const { company, second, e1, entries, ofTheSecond } = await memberOfTwo();
  const vault = e1.file().id;

  const opened = agreementsByCompany.parse(
    JSON.parse(
      openedByNodeUnderTheKeyOfTheFile(
        e1,
        e1.pages.storage.data.get(`account-companies-agreements/${vault}`),
        `chrome-vault/account-companies-agreements/v1/${vault}`,
      ),
    ),
  );

  assert.deepEqual(
    Object.fromEntries(
      Object.entries(opened).map(([id, agreements]) => [
        id,
        Object.keys(agreements).toSorted(),
      ]),
    ),
    {
      [company.id]: identifiersOf(entries),
      [second.id]: [ofTheSecond.id],
    },
  );
});

test("a match of a company with nothing new writes no item of what the device keeps", async () => {
  const { company, e1 } = await sharedWith("GitHub");
  const before = new Map(e1.pages.storage.data);

  assert.deepEqual(linesOfThePutsIn(await e1.asksBelow(company)), []);

  assert.deepEqual(e1.pages.storage.data, before);
});
