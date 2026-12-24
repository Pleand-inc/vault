import assert from "node:assert/strict";
import { test } from "node:test";

import {
  mayNotManageTheCompany,
  messages,
} from "chrome-vault/src/account-words";
import { newKeyPairs } from "chrome-vault/src/device-keys";
import { answeredWith, lost } from "chrome-vault/test/account-pages";
import {
  Forger,
  addresses,
  companyWithItsPeople,
  endsTheDevice,
  firstDeviceAt,
  furtherDeviceBeside,
  getsApproved,
  leaves,
  setMember,
  sharedCompany,
  withoutTheFirstRoot,
} from "chrome-vault/test/company-devices";
import type { MemberDevice } from "chrome-vault/test/company-devices";
import { fingerprintByNode } from "chrome-vault/test/company-keys-by-node";
import {
  isSignedByNode,
  linesOfAnEnrollment,
} from "chrome-vault/test/fake-companies";
import type { CompanyOfTheFake } from "chrome-vault/test/fake-companies";
import type { Plan, ServerOfTheTests } from "chrome-vault/test/fake-server";
import { milliseconds } from "code-checks/values/time";

const minute = 60_000;

async function whereE1Waits() {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  const e1 = await firstDeviceAt(fake, addresses.q);
  await d1.match();
  await e1.match();
  await d1.match();
  return { fake, company, d1, e1 };
}

const lineOfTheEnrollmentOf = async (
  company: CompanyOfTheFake,
  device: MemberDevice,
) => `PUT /api/companies/${company.id}/devices/${await device.id()}` as const;

const enrollmentsAskedFor = async (
  fake: ServerOfTheTests,
  company: CompanyOfTheFake,
  device: MemberDevice,
) => fake.askedOf(await lineOfTheEnrollmentOf(company, device)).length;

test("the page of a device that may sign lists the devices that wait, the longest waiting first, with the address, the fingerprint and the time", async () => {
  const { fake, company } = companyWithItsPeople();
  setMember(fake, company, { address: addresses.s, mayManage: false });
  const d1 = await firstDeviceAt(fake, addresses.p);
  const e1 = await firstDeviceAt(fake, addresses.q);
  const g1 = await firstDeviceAt(fake, addresses.s);
  await d1.match();
  await e1.match();
  fake.advance(milliseconds.of(2 * minute));
  await g1.match();
  fake.advance(milliseconds.of(minute));

  await d1.match();

  const { waiting } = await d1.part(company);
  assert.deepEqual(
    waiting.map(({ device, fingerprint, added }) => [
      device.address,
      fingerprint,
      added,
    ]),
    [
      [addresses.q, fingerprintByNode(await e1.withKeys()), "3분 전"],
      [addresses.s, fingerprintByNode(await g1.withKeys()), "1분 전"],
    ],
  );
});

test("the pages of a signed member and of a person who may manage on a device without a grant list no device that waits", async () => {
  const { fake, company, d1, e1 } = await sharedCompany();
  setMember(fake, company, { address: addresses.r, mayManage: false });
  setMember(fake, company, { address: addresses.s, mayManage: false });
  const f1 = await firstDeviceAt(fake, addresses.r);
  const g1 = await firstDeviceAt(fake, addresses.s);
  await getsApproved(company, d1, f1);
  setMember(fake, company, { address: addresses.r, mayManage: true });
  await g1.match();

  await e1.match();
  await f1.match();

  assert.deepEqual((await e1.part(company)).waiting, []);
  assert.deepEqual((await f1.part(company)).waiting, []);
});

test("the page lists no more a device that ended while it waited, and one whose person is no member any more", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  await d1.match();
  const waiting = new Array<MemberDevice>();
  for (const address of [addresses.q, addresses.r, addresses.s]) {
    setMember(fake, company, { address, mayManage: false });
    const device = await firstDeviceAt(fake, address);
    await device.match();
    waiting.push(device);
  }
  await d1.match();
  assert.deepEqual(await d1.addressesThatWait(company), [
    addresses.q,
    addresses.r,
    addresses.s,
  ]);
  const [ended] = waiting;
  assert.ok(ended);
  await endsTheDevice(ended);
  leaves(fake, company, addresses.r);

  await d1.match();

  assert.deepEqual(await d1.addressesThatWait(company), [addresses.s]);
});

test("the page of the root lists nothing when no device waits", async () => {
  const { company, d1 } = await sharedCompany();

  await d1.match();

  assert.deepEqual((await d1.part(company)).waiting, []);
});

test("a device that waits and whose person has no address at the server is listed as one of a member without an address, and 승인 signs it", async () => {
  const { company, d1, e1 } = await whereE1Waits();
  company.shown = (state) => ({
    ...state,
    devices: state.devices.map((each) => ({ ...each, address: null })),
  });

  await d1.match();

  assert.deepEqual(
    (await d1.part(company)).waiting.map(({ member, fingerprint }) => [
      member,
      fingerprint,
    ]),
    [["주소를 알 수 없는 멤버", fingerprintByNode(await e1.withKeys())]],
  );
  const { sentence } = await d1.pressApprove(company, e1);
  assert.equal(sentence, "주소를 알 수 없는 멤버의 기기를 승인했어요");
  await e1.match();
  assert.equal(await e1.counts(company, e1), true);
});

test("승인 sends one signature by the device, says so and starts a match, which gives the device its wrapping", async () => {
  const { fake, company, d1, e1 } = await whereE1Waits();
  const line = await lineOfTheEnrollmentOf(company, e1);
  const before = fake.askedOf(line).length;

  const { sentence, message } = await d1.pressApprove(company, e1);

  assert.equal(sentence, "q@company.example의 기기를 승인했어요");
  assert.equal(message, null);
  assert.equal(fake.askedOf(line).length, before + 1);
  assert.equal(d1.pages.matchesStarted, 1);
  assert.deepEqual(await d1.writesOf(company), ["POST wrappings"]);
  assert.deepEqual((await d1.part(company)).waiting, []);
  await e1.match();
  assert.equal(await e1.standing(company), "shares");
});

test("승인 signs the keys that the row was made from, and a device with another key counts as signed for no one and gets no wrapping", async () => {
  const { fake, company, d1, e1 } = await whereE1Waits();
  const shown = await e1.withKeys();
  const { page, list } = await d1.list();
  const [row] = (await d1.part(company)).waiting;
  assert.ok(row);
  const [named] = fake.personOf(addresses.q).devices;
  assert.ok(named);
  const replaced = (await newKeyPairs()).encryption.publicKey;
  company.shown = (state) => ({
    ...state,
    devices: state.devices.map((each) =>
      each.device === shown.device
        ? { ...each, encryptionPublicKey: replaced }
        : each,
    ),
  });

  await page.approve(list, company.id, row.device);
  await d1.match();

  const own = await d1.withKeys();
  const signature = company.enrollments.find(
    ({ device }) => device === shown.device,
  )?.signature;
  assert.ok(
    isSignedByNode(
      own.signaturePublicKey,
      signature ?? "",
      linesOfAnEnrollment(
        company.id,
        { person: shown.person, device: named },
        own,
      ),
    ),
  );
  assert.equal(await d1.counts(company, e1), false);
  assert.ok(
    company.wrappings.every(({ receiver }) => receiver !== shown.device),
  );
});

const answersToAPress = [
  ["403", answeredWith(403), mayNotManageTheCompany, 0],
  ["404", answeredWith(404), null, 1],
  ["409", answeredWith(409), null, 1],
  ["503", answeredWith(503), messages.away, 0],
  ["418", answeredWith(418), messages.fault, 0],
  ["429", answeredWith(429), messages.fault, 0],
  ["no answer", lost, messages.away, 0],
] as const satisfies readonly (readonly [string, Plan, string | null, 0 | 1])[];

for (const [name, plan, message, matches] of answersToAPress) {
  test(`승인 answered with ${name} shows what the answer asks for and sends nothing again`, async () => {
    const { fake, company, d1, e1 } = await whereE1Waits();
    const line = await lineOfTheEnrollmentOf(company, e1);
    const before = fake.askedOf(line).length;
    fake.next(line, plan);

    const shown = await d1.pressApprove(company, e1);

    assert.equal(shown.sentence, null);
    assert.equal(shown.message?.text ?? null, message);
    assert.equal(d1.pages.matchesStarted, matches);
    assert.equal(fake.askedOf(line).length, before + 1);
  });

  test(`끊기 answered with ${name} shows what the answer asks for and sends nothing again`, async () => {
    const { fake, company, d1, e1 } = await whereE1Waits();
    const line =
      `POST /api/companies/${company.id}/devices/${await e1.id()}/end` as const;
    fake.next(line, plan);

    const shown = await (await d1.atTheRowIn(company, e1)).end();

    assert.equal(shown.sentence, null);
    assert.equal(shown.message?.text ?? null, message);
    assert.equal(d1.pages.matchesStarted, matches);
    assert.equal(fake.askedOf(line).length, 1);
  });

  test(`이 기기에서 승인하기 answered with ${name} shows what the answer asks for, sends nothing again and keeps the root of before`, async () => {
    const { fake, company, d1, f1 } = await withoutTheFirstRoot();
    await f1.match();
    const line = `POST /api/companies/${company.id}/root` as const;
    const before = fake.askedOf(line).length;
    fake.next(line, plan);

    const shown = await f1.pressApproveOnThisDevice(company);

    assert.equal(shown.sentence, null);
    assert.equal(shown.message?.text ?? null, message);
    assert.equal(f1.pages.matchesStarted, matches);
    assert.equal(fake.askedOf(line).length, before + 1);
    assert.equal(await f1.root(company), await d1.id());
  });
}

test("the second of two admins who approve one device is answered 409, and that page lists the device under the devices of the company after its match", async () => {
  const { fake, company, d1, e1 } = await whereE1Waits();
  const d2 = await furtherDeviceBeside(d1);
  await d1.match();
  await d1.match();
  await d2.match();
  await d1.pressApprove(company, e1);

  const { sentence, message } = await d2.pressApprove(company, e1);

  assert.equal(sentence, null);
  assert.equal(message, null);
  assert.equal(d2.pages.matchesStarted, 1);
  await d2.match();
  const { waiting, signed } = await d2.part(company);
  assert.deepEqual(waiting, []);
  assert.deepEqual(
    signed?.rows.map(({ member }) => member),
    [addresses.p, addresses.p, addresses.q],
  );
  assert.equal(await enrollmentsAskedFor(fake, company, e1), 3);
});

test("a signed device signs a further device of its person in its next match and writes its wrapping, with no press", async () => {
  const { fake, company, e1 } = await sharedCompany();
  const e2 = await furtherDeviceBeside(e1);

  assert.deepEqual(await e1.writesOf(company), [
    `PUT devices/${await e2.id()}`,
    "POST wrappings",
  ]);

  await e2.match();
  assert.equal(await e2.standing(company), "shares");
  assert.deepEqual(await e2.keys(company), await e1.keys(company));
  assert.equal(await enrollmentsAskedFor(fake, company, e2), 1);
});

const devicesThatTheServerPutIn = {
  "whose seal was made with another key than that of the account": async (
    shared,
  ) => {
    const stranger = await firstDeviceAt(shared.fake, addresses.s);
    const [foreign] = shared.fake.personOf(addresses.s).devices;
    assert.ok(foreign);
    shared.fake.personOf(addresses.q).devices.push(foreign);
    return stranger;
  },
  "with another encryption public key than its seal holds for": async (
    shared,
  ) => {
    const e2 = await furtherDeviceBeside(shared.e1);
    const id = await e2.id();
    const named = shared.fake
      .personOf(addresses.q)
      .devices.find((each) => each.id === id);
    assert.ok(named);
    named.encryptionPublicKey = (await newKeyPairs()).encryption.publicKey;
    return e2;
  },
  "that ended": async (shared) => {
    const e2 = await furtherDeviceBeside(shared.e1);
    await endsTheDevice(e2);
    return e2;
  },
} satisfies Record<
  string,
  (shared: Awaited<ReturnType<typeof sharedCompany>>) => Promise<MemberDevice>
>;

for (const [name, putIn] of Object.entries(devicesThatTheServerPutIn))
  test(`a signed device signs no device of its list ${name}`, async () => {
    const shared = await sharedCompany();
    await putIn(shared);

    assert.deepEqual(await shared.e1.writesOf(shared.company), []);
  });

test("a signed device does not sign a device of its person that waits, and the root lists it", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  const e1 = await firstDeviceAt(fake, addresses.q);
  const e2 = await furtherDeviceBeside(e1);
  await d1.match();
  const held = e2.pages.holdAt(await lineOfTheEnrollmentOf(company, e2));
  const second = e2.match();
  await held.arrived;
  await e1.match();
  held.release();
  await second;
  await d1.match();
  await d1.pressApprove(company, e1);
  await d1.match();

  await e1.match();

  assert.equal(await enrollmentsAskedFor(fake, company, e2), 1);
  await d1.match();
  assert.deepEqual(await d1.devicesThatWait(company), [await e2.id()]);
});

test("the root does not sign a further device of its own person that waits, and lists it", async () => {
  const { fake, company, d1 } = await sharedCompany();
  const d2 = await furtherDeviceBeside(d1);
  await new Forger(fake, company).enroll(d2);

  assert.deepEqual(await d1.writesOf(company), []);
  assert.deepEqual(await d1.devicesThatWait(company), [await d2.id()]);
});

test("a device whose signature leads to no root is not signed by a device of its person, and the root lists it", async () => {
  const { fake, company, d1, e1 } = await sharedCompany();
  setMember(fake, company, { address: addresses.s, mayManage: false });
  const e2 = await furtherDeviceBeside(e1);
  const stranger = await firstDeviceAt(fake, addresses.s);
  await new Forger(fake, company).enroll(e2, stranger);

  assert.deepEqual(await e1.writesOf(company), []);
  await d1.match();
  assert.deepEqual(await d1.devicesThatWait(company), [await e2.id()]);
});

for (const [name, plan] of [
  ["418", answeredWith(418)],
  [
    "a device without a seal",
    answeredWith(200, {
      devices: [
        {
          id: "00000000-0000-4000-8000-000000000001",
          encryptionPublicKey: "",
          signaturePublicKey: "",
          description: "",
          createdAt: "2026-12-22T00:00:00Z",
          endedAt: null,
        },
      ],
    }),
  ],
] satisfies [string, Plan][])
  test(`a list of the devices answered with ${name} signs none and goes on with the company, and the next match with a list that fits signs`, async () => {
    const { fake, company, e1 } = await sharedCompany();
    const e2 = await furtherDeviceBeside(e1);
    fake.next("GET /api/devices", plan);

    assert.deepEqual(await e1.writesOf(company), []);
    assert.equal(await e1.standing(company), "shares");
    assert.deepEqual(await e1.writesOf(company), [
      `PUT devices/${await e2.id()}`,
      "POST wrappings",
    ]);
  });

async function withASecondAdmin() {
  const shared = await sharedCompany();
  const { fake, company, d1 } = shared;
  setMember(fake, company, { address: addresses.r, mayManage: true });
  const f1 = await firstDeviceAt(fake, addresses.r);
  await getsApproved(company, d1, f1);
  return { ...shared, f1 };
}

const grantsFor = async (company: CompanyOfTheFake, device: MemberDevice) => {
  const id = await device.id();
  return company.grants.filter((each) => each.device === id);
};

test("a device that may sign gives one grant to the signed device of another person who may manage, which then lists the devices that wait", async () => {
  const { fake, company, f1 } = await withASecondAdmin();
  setMember(fake, company, { address: addresses.s, mayManage: false });
  await (await firstDeviceAt(fake, addresses.s)).match();

  await f1.match();

  assert.equal((await grantsFor(company, f1)).length, 1);
  assert.deepEqual(await f1.addressesThatWait(company), [addresses.s]);
});

test("a grant that stands is not given again, and one that ended is followed by one with another identifier", async () => {
  const { fake, company, d1, f1 } = await withASecondAdmin();

  assert.deepEqual(await d1.writesOf(company), []);
  await new Forger(fake, company).endGrantsOf(f1);
  assert.equal(
    (await d1.writesOf(company)).filter((line) => line.startsWith("PUT grants"))
      .length,
    1,
  );

  const [first, second, ...further] = await grantsFor(company, f1);
  assert.ok(first && second);
  assert.deepEqual(further, []);
  assert.notEqual(first.id, second.id);
});

test("a member who may not manage gets no grant", async () => {
  const { company, d1, e1 } = await sharedCompany();

  await d1.match();

  assert.deepEqual(await grantsFor(company, e1), []);
});

test("a device whose person may no longer manage lists no device that waits, gives no grant and still shares the entries", async () => {
  const { fake, company, d1, f1 } = await withASecondAdmin();
  const d2 = await furtherDeviceBeside(d1);
  await new Forger(fake, company).enroll(d2, d1);
  setMember(fake, company, { address: addresses.r, mayManage: false });
  setMember(fake, company, { address: addresses.s, mayManage: false });
  await (await firstDeviceAt(fake, addresses.s)).match();

  const lines = await f1.writesOf(company);

  assert.deepEqual(
    lines.filter((line) => line.startsWith("PUT")),
    [],
  );
  assert.deepEqual((await f1.part(company)).waiting, []);
  assert.equal(await f1.standing(company), "shares");
});
