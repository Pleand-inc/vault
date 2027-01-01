import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import type { QuestionBeforeAnAct, Screen } from "chrome-vault/src/account";
import { withItsPublicKeys } from "chrome-vault/src/company-statements";
import {
  enrollmentSignedBy,
  grantBy,
  wrappingBy,
} from "chrome-vault/src/company-statements";
import { connectedDeviceOf } from "chrome-vault/src/connection";
import { keptCompaniesOf } from "chrome-vault/src/kept-companies";
import type { Generation } from "chrome-vault/src/kinds-of-numbers";
import { partsOfTheCompanies } from "chrome-vault/src/parts-of-the-companies";
import { secondsOf } from "chrome-vault/src/server";
import { stateOf } from "chrome-vault/src/server-of-companies";
import {
  StandingOfACompany,
  checkedStateOf,
} from "chrome-vault/src/standing-of-a-company";
import { companiesToldTo } from "chrome-vault/src/state-of-the-companies";
import { STATE_OF_THE_COMPANIES } from "chrome-vault/src/store";
import {
  codeGivenOn,
  keyToKeep,
  linesOf,
  listOfDevices,
  stepOfTheConnectionKey,
} from "chrome-vault/test/account-pages";
import type { CompanyOfTheFake } from "chrome-vault/test/fake-companies";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import { MatchingDevice } from "chrome-vault/test/match-devices";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

export const addresses = {
  p: "p@company.example",
  q: "q@company.example",
  r: "r@company.example",
  s: "s@company.example",
} as const;

export const nameOfTheCompany = "플리앤드";

function questionIn(got: Screen | QuestionBeforeAnAct | null) {
  assert.ok(got?.kind === "question", "the page asks no question");
  return [got.text, ...got.further];
}

export class MemberDevice extends MatchingDevice {
  key = "";

  constructor(fake: ServerOfTheTests, address: string) {
    super(fake);
    this.pages.address = address;
  }

  async connected() {
    const connected = await connectedDeviceOf(this.holder());
    assert.ok(connected);
    return connected.signing;
  }

  async id() {
    return (await this.connected()).device;
  }

  async asParty() {
    const { person, device } = await this.connected();
    return { person, device };
  }

  async withKeys() {
    return withItsPublicKeys(await this.connected());
  }

  async kept(company: CompanyOfTheFake) {
    return (await keptCompaniesOf(this.holder()))[company.id];
  }

  async root(company: CompanyOfTheFake) {
    return (await this.kept(company))?.root?.device ?? null;
  }

  async keys(company: CompanyOfTheFake) {
    return (await this.kept(company))?.keys ?? {};
  }

  async told(company: CompanyOfTheFake) {
    const told = companiesToldTo(
      this.session.data.get(STATE_OF_THE_COMPANIES),
      await this.id(),
    ).find((each) => each.company === company.id);
    assert.ok(told, "the session tells nothing of the company");
    return told;
  }

  async standing(company: CompanyOfTheFake) {
    return (await this.told(company)).standing.kind;
  }

  async parts() {
    return partsOfTheCompanies(
      this.session.data.get(STATE_OF_THE_COMPANIES),
      await this.id(),
      new Date(plain(this.fake.now())),
    );
  }

  async part(company: CompanyOfTheFake) {
    const part = (await this.parts()).find(
      (each) => each.company === company.id,
    );
    assert.ok(part, "the page shows no part of the company");
    return part;
  }

  async addressesThatWait(company: CompanyOfTheFake) {
    return (await this.part(company)).waiting.map(
      ({ device }) => device.address,
    );
  }

  async devicesThatWait(company: CompanyOfTheFake) {
    return (await this.part(company)).waiting.map(
      ({ device }) => device.device,
    );
  }

  async linesOfTheCompanies(run: () => Promise<unknown> = () => this.match()) {
    return linesOf(await this.asksIn(run)).filter((line) =>
      line.includes(" /api/companies"),
    );
  }

  async asksBelow(
    company: CompanyOfTheFake,
    run: () => Promise<unknown> = () => this.match(),
  ) {
    const start = `/api/companies/${company.id}/` as const;
    return (await this.linesOfTheCompanies(run))
      .filter((line) => line.includes(start))
      .map((line) => line.replace(start, ""));
  }

  async writesOf(
    company: CompanyOfTheFake,
    run: () => Promise<unknown> = () => this.match(),
  ) {
    return (await this.asksBelow(company, run)).filter(
      (line) => !line.startsWith("GET "),
    );
  }

  async list() {
    const page = this.pages.page();
    return { page, list: listOfDevices(await page.load()) };
  }

  async atTheRowOf(device: MemberDevice) {
    const { page, list } = await this.list();
    const id = await device.id();
    const row = list.rows.find((each) => each.id === id);
    assert.ok(row, "the page lists no such device");
    return {
      ask: async () => questionIn(await page.askForTheEndOf(list, row)),
      end: () => page.endADevice(list, row),
    };
  }

  async questionBeforeTheEndOf(device: MemberDevice) {
    return (await this.atTheRowOf(device)).ask();
  }

  async atTheRowIn(company: CompanyOfTheFake, device: MemberDevice) {
    const { page, list } = await this.list();
    const id = await device.id();
    const { waiting, signed } = await this.part(company);
    const row = [...waiting, ...(signed?.rows ?? [])].find(
      (each) => each.device.device === id,
    );
    assert.ok(row, "the page lists no such device");
    return {
      ask: async () =>
        questionIn(await page.askForTheEndInACompany(company, row.device)),
      end: async () =>
        listOfDevices(await page.endInACompany(list, company.id, row.device)),
    };
  }

  async pressApprove(company: CompanyOfTheFake, waiting: MemberDevice) {
    const { page, list } = await this.list();
    const id = await waiting.id();
    const row = (await this.part(company)).waiting.find(
      ({ device }) => device.device === id,
    );
    assert.ok(row, "the page lists no such device");
    return listOfDevices(await page.approve(list, company.id, row.device));
  }

  async pressApproveOnThisDevice(company: CompanyOfTheFake) {
    const { page, list } = await this.list();
    assert.ok((await this.part(company)).mayBecomeTheRoot);
    return listOfDevices(await page.approveOnThisDevice(list, company.id));
  }

  async pressAccept(company: CompanyOfTheFake) {
    const { page, list } = await this.list();
    const { newRoot } = await this.part(company);
    assert.ok(newRoot, "the page asks to accept no root");
    return listOfDevices(
      await page.acceptTheRoot(list, company.id, newRoot.offered),
    );
  }

  async counts(company: CompanyOfTheFake, device: MemberDevice) {
    const signing = await this.connected();
    const kept = await this.kept(company);
    assert.ok(kept);
    const answer = await stateOf(
      this.pages.server(),
      { ...signing, signedAt: secondsOf(this.pages.server()) },
      company.id,
    );
    assert.ok(answer.kind === "taken");
    const standing = new StandingOfACompany(
      await checkedStateOf(
        { company: company.id, receiver: signing },
        answer.body,
      ),
      kept,
    );
    const id = await device.id();
    const named = answer.body.devices.find((each) => each.device === id);
    return named !== undefined && standing.counts(named);
  }
}

export async function firstDeviceAt(
  fake: ServerOfTheTests,
  address: string,
  name = "PC",
) {
  const device = new MemberDevice(fake, address);
  device.pages.name = name;
  await device.hold([]);
  const { page, screen } = await codeGivenOn(device.pages);
  const shown = keyToKeep(screen);
  listOfDevices(await page.confirmKept(shown, true));
  device.key = shown.key;
  return device;
}

export async function furtherDeviceBeside(first: MemberDevice) {
  const device = new MemberDevice(first.fake, first.pages.address);
  await device.hold([]);
  const { page, screen } = await codeGivenOn(device.pages);
  listOfDevices(
    await page.giveTheConnectionKey(stepOfTheConnectionKey(screen), first.key),
  );
  device.key = first.key;
  return device;
}

export const setMember = (
  fake: ServerOfTheTests,
  company: CompanyOfTheFake,
  member: { address: string; mayManage: boolean },
) =>
  company.members.set(fake.personOf(member.address).id, {
    mayManage: member.mayManage,
  });

export const leaves = (
  fake: ServerOfTheTests,
  company: CompanyOfTheFake,
  address: string,
) => company.members.delete(fake.personOf(address).id);

export function companyWithItsPeople(
  fake = serverOfTheTests(),
  name: string = nameOfTheCompany,
  id: string = randomUUID(),
) {
  const company = fake.companies.add(name, id);
  setMember(fake, company, { address: addresses.p, mayManage: true });
  setMember(fake, company, { address: addresses.q, mayManage: false });
  return { fake, company };
}

export async function endsTheDevice(device: MemberDevice) {
  const id = await device.id();
  const named = device.fake
    .personOf(device.pages.address)
    .devices.find((each) => each.id === id);
  assert.ok(named);
  device.fake.advance(milliseconds.of(1));
  named.endedAt = new Date(plain(device.fake.now()));
}

export const rootsOf = (company: CompanyOfTheFake) =>
  `PUT /api/companies/${company.id}/roots/*` as const;

export async function getsApproved(
  company: CompanyOfTheFake,
  approver: MemberDevice,
  device: MemberDevice,
) {
  await device.match();
  await approver.match();
  await approver.pressApprove(company, device);
  await approver.match();
  await device.match();
}

export async function sharedCompany() {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  const e1 = await firstDeviceAt(fake, addresses.q);
  await d1.match();
  await getsApproved(company, d1, e1);
  return { fake, company, d1, e1 };
}

export async function sharedByThree() {
  const shared = await sharedCompany();
  const { fake, company, d1 } = shared;
  setMember(fake, company, { address: addresses.r, mayManage: false });
  const f1 = await firstDeviceAt(fake, addresses.r);
  await getsApproved(company, d1, f1);
  setMember(fake, company, { address: addresses.r, mayManage: true });
  return { ...shared, f1 };
}

export async function withoutTheFirstRoot() {
  const shared = await sharedByThree();
  await endsTheDevice(shared.d1);
  return shared;
}

export async function withANewRoot() {
  const shared = await withoutTheFirstRoot();
  const { company, f1 } = shared;
  await f1.match();
  await f1.pressApproveOnThisDevice(company);
  return shared;
}

export class Forger {
  readonly company: CompanyOfTheFake;
  readonly fake: ServerOfTheTests;

  constructor(fake: ServerOfTheTests, company: CompanyOfTheFake) {
    this.fake = fake;
    this.company = company;
  }

  moment() {
    this.fake.advance(milliseconds.of(1));
    return new Date(plain(this.fake.now()));
  }

  async enroll(device: MemberDevice, signer: MemberDevice | null = null) {
    const own = await device.withKeys();
    const now = this.moment();
    const enrollment = {
      person: own.person,
      device: own.device,
      enrolledAt: now,
      endedAt: null,
      signer: signer && (await signer.asParty()),
      signature:
        signer &&
        (await enrollmentSignedBy(
          await signer.connected(),
          this.company.id,
          own,
        )),
      signedAt: signer && now,
    };
    const { enrollments } = this.company;
    const at = enrollments.findIndex((each) => each.device === own.device);
    if (at === -1) enrollments.push(enrollment);
    else enrollments.splice(at, 1, enrollment);
  }

  async grant(device: MemberDevice, signer: MemberDevice) {
    const given = await grantBy(
      await signer.connected(),
      this.company.id,
      await device.withKeys(),
    );
    const grant = {
      id: given.grant,
      ...(await device.asParty()),
      signer: await signer.asParty(),
      signature: given.signature,
      addedAt: this.moment(),
      endedAt: null,
    };
    this.company.grants.push(grant);
    return grant;
  }

  async endGrantsOf(device: MemberDevice) {
    const id = await device.id();
    const now = this.moment();
    for (const grant of this.company.grants)
      if (grant.device === id) grant.endedAt ??= now;
  }

  async wrap(
    { generation, key }: { generation: Generation; key: string },
    receiver: MemberDevice,
    writer: MemberDevice,
  ) {
    const { device, ...wrapped } = await wrappingBy(
      await writer.connected(),
      { company: this.company.id, generation, key },
      await receiver.withKeys(),
    );
    const wrapping = {
      generation,
      receiver: device,
      writer: await writer.asParty(),
      ...wrapped,
    };
    this.company.wrappings.push(wrapping);
    return wrapping;
  }

  turn() {
    this.company.generations.push(this.moment());
  }
}
