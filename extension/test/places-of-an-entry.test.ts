import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import {
  companiesOnThisDevice,
  marksOfTheRow,
  placesFor,
} from "chrome-vault/src/places-of-an-entry";
import type { Entry } from "chrome-vault/src/vault";
import { passkeyOf } from "chrome-vault/test/asks-of-a-service";
import {
  companyWithItsPeople,
  firstDeviceAt,
  addresses,
  endsTheDevice,
} from "chrome-vault/test/company-devices";
import type { MemberDevice } from "chrome-vault/test/company-devices";
import {
  inASecondCompany,
  entryIn,
  sharedWith,
  sharedWithAThird,
  thirdLeaves,
} from "chrome-vault/test/entries-in-a-company";
import { entryOf } from "chrome-vault/test/match-devices";
import { plain } from "code-checks/values/kind";

const placesOn = async (device: MemberDevice, entry: Entry | null) =>
  placesFor(entry, await companiesOnThisDevice(device.holder()));

const namesOn = async (device: MemberDevice, entry: Entry | null) =>
  (await placesOn(device, entry)).map(({ name }) => name);

const marksOn = async (device: MemberDevice, entry: Entry) =>
  marksOfTheRow(
    entry,
    await companiesOnThisDevice(device.holder()),
    new Date(plain(device.fake.now())),
  );

test("a device that shares the entries of two companies offers the person and both by their names, for a new entry and for each entry", async () => {
  const { fake, company, d1, e1 } = await sharedWith("GitHub");
  const second = await inASecondCompany(fake, d1, e1);

  for (const entry of [
    null,
    entryIn(second, "2", "a"),
    entryOf("of the person", "a"),
  ])
    assert.deepEqual(await placesOn(e1, entry), [
      { company: null, name: "개인" },
      { company: second.id, name: "가나상사" },
      { company: company.id, name: "플리앤드" },
    ]);
});

test("a device that waits for the newest key offers the company for an entry of it alone", async () => {
  const { fake, company, d1, e1, entries } = await sharedWithAThird("GitHub");
  thirdLeaves(fake, company);
  await d1.match();
  const own = await e1.id();
  company.wrappings.splice(
    0,
    company.wrappings.length,
    ...company.wrappings.filter(
      ({ generation, receiver }) => plain(generation) === 1 || receiver !== own,
    ),
  );
  await e1.match();

  assert.deepEqual(await namesOn(e1, entries[0] ?? null), ["개인", "플리앤드"]);
  assert.deepEqual(await namesOn(e1, null), []);
});

test("a device in no company, one that waits for a signature and one whose connection ended offer no place", async () => {
  const { fake } = companyWithItsPeople();
  const [d1, e1, alone] = [
    await firstDeviceAt(fake, addresses.p),
    await firstDeviceAt(fake, addresses.q),
    await firstDeviceAt(fake, addresses.s),
  ];
  for (const device of [d1, e1, alone]) await device.match();
  assert.equal((await placesOn(d1, null)).length, 2);
  await endsTheDevice(d1);
  await d1.match();

  for (const device of [d1, e1, alone])
    assert.deepEqual(await placesOn(device, null), []);
});

const noMark = {
  company: null,
  passkey: null,
  password: null,
  keyToEnd: null,
  passkeyToChange: null,
};

test("the row of an entry of a company carries its name, one with the mark asks for another password too, and one of the person carries neither", async () => {
  const { company, e1 } = await sharedWith("GitHub");
  const entry = entryIn(company, "GitHub", "a");
  const passwordToChangeSince = "2026-12-05T09:10:11.012Z";
  const named = { ...noMark, company: "플리앤드" };

  assert.deepEqual(await marksOn(e1, entryOf("of the person", "a")), noMark);
  assert.deepEqual(await marksOn(e1, entry), named);
  assert.deepEqual(await marksOn(e1, { ...entry, passwordToChangeSince }), {
    ...named,
    password: "비밀번호를 바꿔 주세요",
  });
});

test("the row of an entry with a passkey says so, and one whose passkey is to change asks for another one, beside a password to change", async () => {
  const { company, e1 } = await sharedWith("GitHub");
  const passkey = await passkeyOf();
  const since = "2026-12-05T09:10:11.012Z";
  const named = { ...noMark, company: "플리앤드", passkey: "패스키" };
  const entry = { ...entryIn(company, "GitHub", "a"), passkey };
  const toChange = { ...entry, passkeyToChangeSince: since };

  assert.deepEqual(await marksOn(e1, entry), named);
  assert.deepEqual(await marksOn(e1, toChange), {
    ...named,
    passkeyToChange: "패스키를 바꿔 주세요",
  });
  assert.deepEqual(
    await marksOn(e1, { ...toChange, passwordToChangeSince: since }),
    {
      ...named,
      password: "비밀번호를 바꿔 주세요",
      passkeyToChange: "패스키를 바꿔 주세요",
    },
  );
});

test("an entry of a company that the device never matched carries and offers a company that is not known", async () => {
  const { e1 } = await sharedWith("GitHub");
  const entry = { ...entryOf("restored", "a"), company: randomUUID() };

  assert.equal((await marksOn(e1, entry)).company, "알 수 없는 회사");
  assert.deepEqual(await namesOn(e1, entry), [
    "개인",
    "알 수 없는 회사",
    "플리앤드",
  ]);
});
