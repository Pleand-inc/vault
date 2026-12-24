import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import {
  questionOfTheEndOfTheLastDevice,
  questionOfTheEndOfTheLastDeviceWithAPasskey,
  questionOfTheEndOfThisDevice,
} from "chrome-vault/src/account-words";
import { base64UrlOf } from "chrome-vault/src/base64url";
import { randomBytes } from "chrome-vault/src/crypto";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import {
  answeredWith,
  codeGivenOn,
  keyToKeep,
  lost,
} from "chrome-vault/test/account-pages";
import {
  Forger,
  MemberDevice,
  addresses,
  companyWithItsPeople,
  endsTheDevice,
  firstDeviceAt,
  furtherDeviceBeside,
  setMember,
  sharedByThree,
  sharedCompany,
} from "chrome-vault/test/company-devices";
import { signedDeviceBeside } from "chrome-vault/test/entries-in-a-company";
import type { CompanyOfTheFake } from "chrome-vault/test/fake-companies";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";

const mayAlone = (company: string, device: string) =>
  `${company}에서 승인하는 기기가 ${device}뿐이에요. 끊으면 새 기기를 정하고 모두 다시 승인을 받아야 해요` as const;

const opensAlone = (company: string, device: string) =>
  `${company}의 항목을 여는 키가 ${device}에만 있어요. 끊으면 이 회사의 항목을 아무도 열 수 없어요` as const;

const couldNotCheck = "회사에 꼭 필요한 기기인지 지금 확인하지 못했어요";

const listOfTheCompanies = "GET /api/companies";

async function onlyDevice() {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  d1.pages.name = "사무실 PC";
  await d1.match();
  return { fake, company, d1 };
}

async function deviceNamed(name: string, fake: ServerOfTheTests) {
  const device = new MemberDevice(fake, addresses.p);
  device.pages.name = name;
  await device.hold([]);
  const { page, screen } = await codeGivenOn(device.pages);
  const { key } = keyToKeep(screen);
  await page.confirmKept(keyToKeep(screen), true);
  device.key = key;
  return device;
}

test("the question at the only device of a company adds the sentence of the device that may sign and then that of the key", async () => {
  const { d1 } = await onlyDevice();

  assert.deepEqual(await d1.questionBeforeTheEndOf(d1), [
    questionOfTheEndOfThisDevice,
    "플리앤드에서 승인하는 기기가 이 기기뿐이에요. 끊으면 새 기기를 정하고 모두 다시 승인을 받아야 해요",
    "플리앤드의 항목을 여는 키가 이 기기에만 있어요. 끊으면 이 회사의 항목을 아무도 열 수 없어요",
  ]);
});

test("a device that was just connected and read no state names the other device in both sentences, and keeps no root from the question", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await deviceNamed("사무실 PC", fake);
  await d1.match();
  const d2 = await furtherDeviceBeside(d1);

  assert.deepEqual(await d2.questionBeforeTheEndOf(d1), [
    "사무실 PC의 연결을 끊을까요? 끊으면 되돌릴 수 없어요",
    mayAlone("플리앤드", "사무실 PC"),
    opensAlone("플리앤드", "사무실 PC"),
  ]);
  assert.equal(await d2.kept(company), undefined);
});

test("the question at a device whose state changed since its last match says that no other device holds the key", async () => {
  const { d1, e1 } = await sharedCompany();
  await d1.match();
  assert.deepEqual((await d1.questionBeforeTheEndOf(d1)).slice(1), [
    mayAlone("플리앤드", "이 기기"),
  ]);
  await endsTheDevice(e1);

  assert.deepEqual((await d1.questionBeforeTheEndOf(d1)).slice(1), [
    mayAlone("플리앤드", "이 기기"),
    opensAlone("플리앤드", "이 기기"),
  ]);
});

const lineOfTheState = (company: CompanyOfTheFake) =>
  `GET /api/companies/${company.id}` as const;

const whatCannotBeRead = {
  "a state answered with 503": (fake, company) =>
    fake.next(lineOfTheState(company), answeredWith(503)),
  "a state without an answer": (fake, company) =>
    fake.next(lineOfTheState(company), lost),
  "a state answered with 418": (fake, company) =>
    fake.next(lineOfTheState(company), answeredWith(418)),
  "a state without the kept root": (_, company) => {
    company.shown = (state) => ({ ...state, devices: [] });
  },
  "a state with an older generation": (_, company) => {
    company.shown = (state) => ({ ...state, newest: null });
  },
  "a list answered with 503": (fake) =>
    fake.next(listOfTheCompanies, answeredWith(503)),
} satisfies Record<
  string,
  (fake: ServerOfTheTests, company: CompanyOfTheFake) => void
>;

for (const [name, prepare] of Object.entries(whatCannotBeRead))
  test(`the question says once that it could not check for ${name}, and the confirmation sends the end`, async () => {
    const { fake, company, d1 } = await onlyDevice();
    const at = await d1.atTheRowOf(d1);
    prepare(fake, company);

    assert.deepEqual(await at.ask(), [
      questionOfTheEndOfThisDevice,
      couldNotCheck,
    ]);

    const line = `POST /api/devices/${await d1.id()}/end` as const;
    await at.end();
    assert.equal(fake.askedOf(line).length, 1);
  });

test("the question gives the sentences of the company that was read before the one that it could not check", async () => {
  const { fake, d1 } = await onlyDevice();
  const second = fake.companies.add("하나상사", randomUUID());
  setMember(fake, second, { address: addresses.p, mayManage: true });
  await d1.match();
  const at = await d1.atTheRowOf(d1);
  fake.next(lineOfTheState(second), answeredWith(503));

  assert.deepEqual((await at.ask()).slice(1), [
    mayAlone("플리앤드", "이 기기"),
    opensAlone("플리앤드", "이 기기"),
    couldNotCheck,
  ]);
});

test("the question gives both sentences for each of two companies in the order of their names", async () => {
  const { fake, d1 } = await onlyDevice();
  const second = fake.companies.add("가나상사", randomUUID());
  setMember(fake, second, { address: addresses.p, mayManage: true });
  await d1.match();

  assert.deepEqual((await d1.questionBeforeTheEndOf(d1)).slice(1), [
    mayAlone("가나상사", "이 기기"),
    opensAlone("가나상사", "이 기기"),
    mayAlone("플리앤드", "이 기기"),
    opensAlone("플리앤드", "이 기기"),
  ]);
});

test("the question adds nothing for a person in no company, for a server without companies, for an empty list that was read before and for a company that is gone", async () => {
  const fake = serverOfTheTests();
  const alone = await firstDeviceAt(fake, addresses.s);
  const ask = async () => (await alone.questionBeforeTheEndOf(alone)).slice(1);

  assert.deepEqual(await ask(), []);
  fake.next(listOfTheCompanies, answeredWith(404));
  assert.deepEqual(await ask(), []);
  fake.next(listOfTheCompanies, answeredWith(503));
  assert.deepEqual(await ask(), [couldNotCheck]);
  await alone.match();
  fake.next(listOfTheCompanies, answeredWith(503));
  assert.deepEqual(await ask(), []);
  const { fake: another, company, d1 } = await onlyDevice();
  another.next(lineOfTheState(company), answeredWith(404));
  assert.deepEqual((await d1.questionBeforeTheEndOf(d1)).slice(1), []);
});

test("the question at a device of a person that waits names the device that may sign by the name of the list", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await deviceNamed("사무실 PC", fake);
  const e1 = await firstDeviceAt(fake, addresses.q);
  await d1.match();
  await e1.match();
  await d1.match();
  await d1.pressApprove(company, e1);
  await d1.match();
  const d2 = await furtherDeviceBeside(d1);
  await new Forger(fake, company).enroll(d2);

  assert.deepEqual((await d2.questionBeforeTheEndOf(d1)).slice(1), [
    mayAlone("플리앤드", "사무실 PC"),
  ]);
});

test("neither the question at one of two devices that may sign nor that at a device that may not adds a sentence", async () => {
  const { d1, e1 } = await sharedCompany();
  await signedDeviceBeside(d1);
  await d1.match();

  assert.deepEqual((await d1.questionBeforeTheEndOf(d1)).slice(1), []);
  assert.deepEqual((await e1.questionBeforeTheEndOf(e1)).slice(1), []);
});

test("the question of 끊기 names the only device that may sign by the address of its person, and reads the state of that company alone", async () => {
  const { fake, company, d1, f1 } = await sharedByThree();
  const { company: second } = companyWithItsPeople(fake, "가나상사");
  setMember(fake, second, { address: addresses.r, mayManage: true });
  await f1.match();
  const at = await f1.atTheRowIn(company, d1);
  const from = fake.asked.length;

  assert.deepEqual(await at.ask(), [
    "p@company.example의 기기를 이 회사에서 끊을까요? 그 기기에서 회사 항목이 지워지고, 되돌릴 수 없어요",
    mayAlone("플리앤드", "p@company.example의 기기"),
  ]);
  assert.deepEqual(
    fake.asked.slice(from).map(({ path }) => path),
    [`/api/companies/${company.id}`],
  );
});

test("the question of 끊기 on a device that is not enrolled says that no other device holds the key", async () => {
  const { company, d1 } = await onlyDevice();
  const d2 = await furtherDeviceBeside(d1);
  await d2.match();
  assert.equal(await d2.standing(company), "not-enrolled");

  assert.deepEqual((await (await d2.atTheRowIn(company, d1)).ask()).slice(1), [
    mayAlone("플리앤드", "p@company.example의 기기"),
    opensAlone("플리앤드", "p@company.example의 기기"),
  ]);
});

test("the question of 끊기 says that it could not check, and adds nothing for a company that is gone", async () => {
  const { fake, company, d1, e1 } = await sharedCompany();
  await d1.match();
  const at = await d1.atTheRowIn(company, e1);

  fake.next(lineOfTheState(company), answeredWith(503));
  assert.deepEqual((await at.ask()).slice(1), [couldNotCheck]);
  fake.next(lineOfTheState(company), answeredWith(404));
  assert.deepEqual((await at.ask()).slice(1), []);
});

test("the question at the only device of an account and of a company holds the sentences of the company after the text of an account without a kept key, and after that of one with a passkey", async () => {
  const { fake } = companyWithItsPeople();
  const d1 = new MemberDevice(fake, addresses.p);
  await d1.hold([]);
  keyToKeep((await codeGivenOn(d1.pages)).screen);
  await d1.match();
  const ofTheCompany = [
    mayAlone("플리앤드", "이 기기"),
    opensAlone("플리앤드", "이 기기"),
  ];

  assert.deepEqual(await d1.questionBeforeTheEndOf(d1), [
    questionOfTheEndOfTheLastDevice,
    ...ofTheCompany,
  ]);
  const { wrappings } = fake.personOf(addresses.p);
  const [recovery] = wrappings;
  assert.ok(recovery);
  wrappings.push({
    ...recovery,
    id: "passkey",
    kind: "passkey",
    credential: "credential",
    rpId: fake.settings.passkeyDomain,
    salt: base64UrlOf(randomBytes(countOfBytes.of(32))),
  });

  assert.deepEqual(await d1.questionBeforeTheEndOf(d1), [
    questionOfTheEndOfTheLastDeviceWithAPasskey,
    ...ofTheCompany,
  ]);
});
