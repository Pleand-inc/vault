import assert from "node:assert/strict";
import { test } from "node:test";

import { linesOf } from "chrome-vault/test/account-pages";
import {
  addresses,
  companyWithItsPeople,
  endsTheDevice,
  firstDeviceAt,
  furtherDeviceBeside,
  leaves,
  setMember,
  sharedByThree,
  sharedCompany,
  withANewRoot,
} from "chrome-vault/test/company-devices";
import type { MemberDevice } from "chrome-vault/test/company-devices";
import { fingerprintByNode } from "chrome-vault/test/company-keys-by-node";
import {
  aMemberAt,
  aThirdMemberIn,
  sharedWith,
} from "chrome-vault/test/entries-in-a-company";
import type { CompanyOfTheFake } from "chrome-vault/test/fake-companies";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

type Shared = Awaited<ReturnType<typeof sharedCompany>>;

const minute = 60_000;

const rowsOn = async (device: MemberDevice, company: CompanyOfTheFake) =>
  (await device.part(company)).signed?.rows.map(
    ({ member, fingerprint, added, isThisDevice }) => ({
      member,
      fingerprint,
      added,
      isThisDevice,
    }),
  );

const markedRowsOn = async (device: MemberDevice, company: CompanyOfTheFake) =>
  (await rowsOn(device, company))?.map(({ member, isThisDevice }) => [
    member,
    isThisDevice,
  ]);

test("the page of a person who may manage lists the devices that share the company, this one first, and that of another person lists none", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  await d1.match();
  fake.advance(milliseconds.of(2 * minute));
  const e1 = await aMemberAt(addresses.q, { fake, company, approver: d1 });
  const ended = await aMemberAt(addresses.s, { fake, company, approver: d1 });
  await endsTheDevice(ended);
  setMember(fake, company, { address: addresses.r, mayManage: false });
  const waiting = await firstDeviceAt(fake, addresses.r);
  await waiting.match();
  fake.advance(milliseconds.of(3 * minute));

  await d1.match();
  await e1.match();

  assert.deepEqual(await rowsOn(d1, company), [
    {
      member: "p@company.example",
      fingerprint: fingerprintByNode(await d1.withKeys()),
      added: "5분 전",
      isThisDevice: true,
    },
    {
      member: "q@company.example",
      fingerprint: fingerprintByNode(await e1.withKeys()),
      added: "3분 전",
      isThisDevice: false,
    },
  ]);
  assert.equal((await d1.part(company)).signed?.rootToCompare, null);
  assert.equal((await e1.part(company)).signed, null);
});

test("the page of a further device of the person who may manage puts its own row before the older one", async () => {
  const { company, d1 } = await sharedCompany();
  const d2 = await furtherDeviceBeside(d1);
  await d1.match();
  await d2.match();

  assert.deepEqual(
    (await rowsOn(d2, company))?.map(({ fingerprint, isThisDevice }) => [
      fingerprint,
      isThisDevice,
    ])[0],
    [fingerprintByNode(await d2.withKeys()), true],
  );
});

test("the page of a person who may manage lists the devices of each of two companies under that company", async () => {
  const { fake, d1 } = await sharedCompany();
  const another = fake.companies.add("가나상사");
  setMember(fake, another, { address: addresses.p, mayManage: true });
  await d1.match();
  await aThirdMemberIn(fake, another, d1);

  await d1.match();

  assert.deepEqual(
    (await d1.parts()).map(({ name, signed }) => [
      name,
      signed?.rows.map(({ member }) => member),
    ]),
    [
      ["가나상사", [addresses.p, addresses.r]],
      ["플리앤드", [addresses.p, addresses.q]],
    ],
  );
});

test("the page of a person who may manage lists the devices also while its own device waits, and first its own once it is signed without a grant", async () => {
  const { fake, company, d1 } = await sharedCompany();
  setMember(fake, company, { address: addresses.r, mayManage: true });
  const f1 = await firstDeviceAt(fake, addresses.r);
  await f1.match();
  await f1.match();
  assert.equal(await f1.standing(company), "waits");
  assert.deepEqual(await markedRowsOn(f1, company), [
    [addresses.p, false],
    [addresses.q, false],
  ]);
  await d1.match();
  await d1.pressApprove(company, f1);

  await f1.match();

  const own = await f1.id();
  assert.ok(company.grants.every(({ device }) => device !== own));
  assert.deepEqual(await markedRowsOn(f1, company), [
    [addresses.r, true],
    [addresses.p, false],
    [addresses.q, false],
  ]);
});

for (const [name, standsNoMore] of [
  [
    "whose enrollment alone ended",
    async ({ company, e1 }: Shared) => {
      const id = await e1.id();
      const enrollment = company.enrollments.find(
        ({ device }) => device === id,
      );
      assert.ok(enrollment);
      enrollment.endedAt = new Date(plain(e1.fake.now()));
    },
  ],
  [
    "whose person is no member any more",
    async ({ fake, company }: Shared) => leaves(fake, company, addresses.q),
  ],
] as const)
  test(`the page lists no signed device ${name}`, async () => {
    const shared = await sharedCompany();
    const { company, d1 } = shared;
    await d1.match();
    assert.equal((await rowsOn(d1, company))?.length, 2);
    await standsNoMore(shared);

    await d1.match();

    assert.deepEqual(await markedRowsOn(d1, company), [[addresses.p, true]]);
  });

test("a member for whom the server gives no address is named as one without an address in a row and at the letters to compare", async () => {
  const { fake, company, f1 } = await withANewRoot();
  const f2 = await furtherDeviceBeside(f1);
  const g1 = await aMemberAt(addresses.s, { fake, company, approver: f1 });
  await f1.match();
  await endsTheDevice(f1);
  company.shown = (state) => ({
    ...state,
    devices: state.devices.map((each) => ({ ...each, address: null })),
  });

  await f2.match();

  const { signed } = await f2.part(company);
  assert.deepEqual(
    signed?.rows.map(({ member, fingerprint }) => [member, fingerprint]),
    [
      ["주소를 알 수 없는 멤버", fingerprintByNode(await f2.withKeys())],
      ["주소를 알 수 없는 멤버", fingerprintByNode(await g1.withKeys())],
    ],
  );
  assert.deepEqual(signed?.rootToCompare, {
    member: "주소를 알 수 없는 멤버",
    fingerprint: fingerprintByNode(await f1.withKeys()),
  });
});

test("a page that keeps a new root shows the letters to compare with it once that root ended, and not while it has a row", async () => {
  const { company, f1 } = await withANewRoot();
  const f2 = await furtherDeviceBeside(f1);
  await f1.match();
  await f1.match();
  await f2.match();
  const { signed } = await f2.part(company);
  assert.deepEqual(
    signed?.rows.map(({ device }) => device.device),
    [await f2.id(), await f1.id()],
  );
  assert.equal(signed?.rootToCompare, null);
  const fingerprint = fingerprintByNode(await f1.withKeys());
  await endsTheDevice(f1);

  await f2.match();

  assert.deepEqual((await f2.part(company)).signed?.rootToCompare, {
    member: "r@company.example",
    fingerprint,
  });
});

test("a page that keeps the first root which ended shows no letters to compare", async () => {
  const { company, d1, f1 } = await sharedByThree();
  await d1.match();
  await f1.match();
  await endsTheDevice(d1);

  await f1.match();

  const { signed } = await f1.part(company);
  assert.ok(signed);
  assert.equal(signed.rootToCompare, null);
});

test("끊기 at a device that shares the entries sends one end after its question, says so, and the match after it turns the key for the devices that are left", async () => {
  const { fake, company, d1, e1 } = await sharedWith("GitHub");
  await d1.match();
  const line =
    `POST /api/companies/${company.id}/devices/${await e1.id()}/end` as const;
  const at = await d1.atTheRowIn(company, e1);

  assert.deepEqual(await at.ask(), [
    "q@company.example의 기기를 이 회사에서 끊을까요? 그 기기에서 회사 항목이 지워지고, 되돌릴 수 없어요",
  ]);
  assert.equal(fake.askedOf(line).length, 0);
  const started = d1.pages.matchesStarted;
  const { sentence, message } = await at.end();

  assert.equal(sentence, "q@company.example의 기기를 끊었어요");
  assert.equal(message, null);
  assert.equal(fake.askedOf(line).length, 1);
  assert.equal(d1.pages.matchesStarted, started + 1);
  await d1.match();
  assert.equal(company.generations.length, 2);
  assert.deepEqual(
    company.wrappings
      .filter(({ generation }) => plain(generation) === 2)
      .map(({ receiver }) => receiver),
    [await d1.id()],
  );
  assert.equal((await rowsOn(d1, company))?.length, 1);
  await e1.match();
  assert.deepEqual(await e1.entries(), []);
});

test("끊기 at a device that waits takes it from the list and turns no key", async () => {
  const { fake, company, d1 } = await sharedCompany();
  setMember(fake, company, { address: addresses.r, mayManage: false });
  const waiting = await firstDeviceAt(fake, addresses.r);
  await waiting.match();
  await d1.match();

  await (await d1.atTheRowIn(company, waiting)).end();
  await d1.match();

  assert.deepEqual((await d1.part(company)).waiting, []);
  assert.equal(company.generations.length, 1);
});

test("a match that ends while the question of 끊기 is open leaves its press as it was", async () => {
  const { fake, company, d1, e1 } = await sharedCompany();
  await d1.match();
  const at = await d1.atTheRowIn(company, e1);
  await at.ask();
  await aThirdMemberIn(fake, company, d1);

  const { sentence } = await at.end();

  assert.equal(sentence, "q@company.example의 기기를 끊었어요");
  const own = await e1.id();
  assert.ok(company.enrollments.find(({ device }) => device === own)?.endedAt);
});

test("the page of a device whose own enrollment ended still lists the devices to a person who may manage", async () => {
  const { company, d1 } = await sharedCompany();
  const d2 = await furtherDeviceBeside(d1);
  await d1.match();
  await d2.match();
  await d1.match();
  await (await d1.atTheRowIn(company, d2)).end();

  await d2.match();

  assert.equal(await d2.standing(company), "enrollment-ended");
  assert.deepEqual(
    (await rowsOn(d2, company))?.map(({ member }) => member),
    [addresses.p, addresses.q],
  );
});

test("a device that a person who may manage did not enroll sends the end of another one as well", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  await d1.match();
  const d2 = await furtherDeviceBeside(d1);
  await d2.match();
  const from = fake.asked.length;

  const { sentence } = await (await d2.atTheRowIn(company, d1)).end();

  assert.equal(sentence, "p@company.example의 기기를 끊었어요");
  assert.ok(
    linesOf(fake.asked.slice(from)).includes(
      `POST /api/companies/${company.id}/devices/${await d1.id()}/end`,
    ),
  );
});
