import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import { sentencesOfACompany } from "chrome-vault/src/account-words";
import { firstGeneration } from "chrome-vault/src/company-statements";
import { countOfEntries, version } from "chrome-vault/src/kinds-of-numbers";
import { sentencesOfTheCompaniesLeft } from "chrome-vault/src/parts-of-the-companies";
import { answeredWith } from "chrome-vault/test/account-pages";
import {
  addresses,
  companyWithItsPeople,
  endsTheDevice,
  firstDeviceAt,
  furtherDeviceBeside,
  getsApproved,
  leaves,
  setMember,
  sharedCompany,
  withANewRoot,
} from "chrome-vault/test/company-devices";
import type { MemberDevice } from "chrome-vault/test/company-devices";
import { fingerprintByNode } from "chrome-vault/test/company-keys-by-node";
import {
  entryIn,
  putThatDoesNotOpen,
  sharedWith,
} from "chrome-vault/test/entries-in-a-company";
import type { CompanyOfTheFake } from "chrome-vault/test/fake-companies";
import { plain } from "code-checks/values/kind";

type Shared = Awaited<ReturnType<typeof sharedCompany>>;

const sentencesOn = async (device: MemberDevice) =>
  (await device.parts()).map(({ name, sentence }) => [name, sentence]);

test("the page of a first device says that the company has no root, then that the device waits with its fingerprint, then that it waits for the key, and then that no entry is shared", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  const e1 = await firstDeviceAt(fake, addresses.q);

  await e1.match();
  assert.deepEqual(await sentencesOn(e1), [
    ["플리앤드", "이 회사의 관리자가 기기를 연결하면 승인을 받을 수 있어요"],
  ]);

  await d1.match();
  await e1.match();
  const part = await e1.part(company);
  assert.equal(part.sentence, "관리자의 승인을 기다리고 있어요");
  assert.equal(
    part.fingerprintOfThisDevice,
    fingerprintByNode(await e1.withKeys()),
  );

  await d1.match();
  await d1.pressApprove(company, e1);
  await e1.match();
  assert.deepEqual(await sentencesOn(e1), [
    ["플리앤드", sentencesOfACompany["holds-no-key"]],
  ]);

  await d1.match();
  await e1.match();
  assert.deepEqual(await sentencesOn(e1), [
    ["플리앤드", "아직 함께 쓰는 항목이 없어요"],
  ]);
  assert.equal((await e1.part(company)).fingerprintOfThisDevice, null);
});

test("the page counts the entries that the device shares, and below them those over the size and those that did not open", async () => {
  const { company, e1 } = await sharedWith("GitHub");
  assert.deepEqual(await sentencesOn(e1), [
    ["플리앤드", "항목 1개를 함께 쓰고 있어요"],
  ]);
  assert.deepEqual((await e1.part(company)).sentencesOfWhatDidNotGoThrough, []);
  await e1.add({
    ...entryIn(company, "large", "a"),
    notes: "0".repeat(70_000),
  });
  putThatDoesNotOpen(company, {
    id: randomUUID(),
    version: version.of(1),
    deleted: false,
    generation: firstGeneration,
  });

  await e1.match();

  const { sentence, sentencesOfWhatDidNotGoThrough } = await e1.part(company);
  assert.equal(sentence, "항목 1개를 함께 쓰고 있어요");
  assert.deepEqual(sentencesOfWhatDidNotGoThrough, [
    "항목 1개는 너무 커서 회사에 두지 못했어요. 메모를 줄이면 다음에 올라가요",
    "회사의 항목 1개는 이 기기에서 읽지 못했어요",
  ]);
});

test("the page counts the two entries that a new device took", async () => {
  const { e1 } = await sharedWith("1", "2");

  assert.deepEqual(await sentencesOn(e1), [
    ["플리앤드", "항목 2개를 함께 쓰고 있어요"],
  ]);
});

test("what became of the entries of a company is told in one sentence for those that went and in one for those that stayed, each only where there is one", () => {
  const none = countOfEntries.of(0);
  const one = countOfEntries.of(1);
  const left = { name: "플리앤드", removed: countOfEntries.of(2), kept: one };
  const went =
    "플리앤드의 항목 2개를 이 기기에서 지웠어요. 이 기기가 그 회사에서 빠졌어요";
  const stayed =
    "플리앤드에 아직 보내지 않은 항목 1개는 개인 항목으로 남겼어요";

  assert.deepEqual(sentencesOfTheCompaniesLeft([left]), [went, stayed]);
  assert.deepEqual(
    sentencesOfTheCompaniesLeft([
      { ...left, removed: none },
      { ...left, kept: none },
      { name: null, removed: none, kept: one },
    ]),
    [
      stayed,
      went,
      "알 수 없는 회사에 아직 보내지 않은 항목 1개는 개인 항목으로 남겼어요",
    ],
  );
});

test("the page of a further device that matches before the first one says that it is not enrolled", async () => {
  const { e1 } = await sharedCompany();
  const e2 = await furtherDeviceBeside(e1);

  await e2.match();

  assert.deepEqual(await sentencesOn(e2), [
    ["플리앤드", sentencesOfACompany["not-enrolled"]],
  ]);
});

const whatDoesNotGoOn = [
  [
    "a state without the root",
    "refuses-the-state",
    async ({ company, d1 }: Shared) => {
      const root = await d1.id();
      company.shown = (state) => ({
        ...state,
        devices: state.devices.filter(({ device }) => device !== root),
      });
    },
  ],
  [
    "an enrollment that ended",
    "enrollment-ended",
    async ({ company, e1 }: Shared) => {
      const own = await e1.id();
      for (const each of company.enrollments)
        if (each.device === own) each.endedAt = new Date(plain(e1.fake.now()));
    },
  ],
  [
    "a state answered with 418",
    "stopped",
    async ({ fake, company }: Shared) =>
      fake.next(`GET /api/companies/${company.id}`, answeredWith(418)),
  ],
  [
    "a wrapping answered with 400",
    "stopped",
    async ({ fake, company, e1 }: Shared) => {
      await furtherDeviceBeside(e1);
      fake.next(
        `POST /api/companies/${company.id}/wrappings`,
        answeredWith(400),
      );
    },
  ],
] as const;

for (const [name, kind, change] of whatDoesNotGoOn)
  test(`the page of a device says of ${name} what the table gives and nothing else`, async () => {
    const shared = await sharedCompany();
    await change(shared);

    await shared.e1.match();

    const part = await shared.e1.part(shared.company);
    assert.equal(part.sentence, sentencesOfACompany[kind]);
    assert.equal(part.newRoot, null);
    assert.equal(part.mayBecomeTheRoot, false);
    assert.equal(part.fingerprintOfThisDevice, null);
  });

test("the page of a device that waits while the only device that may sign ended says that nobody approves, without a fingerprint", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  const e1 = await firstDeviceAt(fake, addresses.q);
  await d1.match();
  await e1.match();
  await endsTheDevice(d1);

  await e1.match();

  const part = await e1.part(company);
  assert.equal(part.sentence, sentencesOfACompany["nobody-approves"]);
  assert.equal(part.fingerprintOfThisDevice, null);
});

test("the page of a device that is asked to accept a new root shows no sentence of the table", async () => {
  const { company, e1 } = await withANewRoot();

  await e1.match();

  const part = await e1.part(company);
  assert.equal(part.sentence, null);
  assert.ok(part.newRoot);
});

test("the page shows the parts of two companies in the order of their names, each with one sentence", async () => {
  const { fake, e1 } = await sharedCompany();
  companyWithItsPeople(fake, "가나상사");

  await e1.match();

  assert.deepEqual(await sentencesOn(e1), [
    ["가나상사", sentencesOfACompany["keeps-no-root"]],
    ["플리앤드", sentencesOfACompany.shares],
  ]);
});

test("the page of a device whose person left every company shows no part", async () => {
  const { fake, company, e1 } = await sharedCompany();
  leaves(fake, company, addresses.q);

  await e1.match();

  assert.deepEqual(await e1.parts(), []);
});

test("the page shows no part before a run ended, and none that another device was told", async () => {
  const { e1, d1 } = await sharedCompany();
  assert.equal((await e1.parts()).length, 1);

  e1.session.data.clear();
  assert.deepEqual(await e1.parts(), []);
  for (const [name, value] of d1.session.data) e1.session.data.set(name, value);
  assert.deepEqual(await e1.parts(), []);
  e1.session.data.clear();
  await e1.match();

  assert.equal((await e1.parts()).length, 1);
});

const listOf = (company: CompanyOfTheFake, device: MemberDevice) =>
  device.addressesThatWait(company);

test("the page lists a device that began to wait after the next match of the device that may sign", async () => {
  const { fake, company, d1, e1 } = await sharedCompany();
  setMember(fake, company, { address: addresses.s, mayManage: false });
  const g1 = await firstDeviceAt(fake, addresses.s);
  await g1.match();
  assert.deepEqual(await listOf(company, d1), []);

  await d1.match();

  assert.deepEqual(await listOf(company, d1), [addresses.s]);
  await getsApproved(company, d1, g1);
  assert.deepEqual(await listOf(company, d1), []);
  assert.equal(await e1.standing(company), "shares");
});
