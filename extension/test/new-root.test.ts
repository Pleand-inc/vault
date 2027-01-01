import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import {
  sentencesOfACompany,
  theNewRootIsAccepted,
  thisDeviceApprovesNow,
} from "chrome-vault/src/account-words";
import { thisDeviceBecameARoot } from "chrome-vault/src/parts-of-the-companies";
import { STATE_OF_THE_COMPANIES } from "chrome-vault/src/store";
import {
  answeredWith,
  linesOf,
  lostAfterActing,
} from "chrome-vault/test/account-pages";
import {
  Forger,
  addresses,
  companyWithItsPeople,
  endsTheDevice,
  firstDeviceAt,
  furtherDeviceBeside,
  rootsOf,
  setMember,
  sharedByThree,
  sharedCompany,
  withANewRoot,
  withoutTheFirstRoot,
} from "chrome-vault/test/company-devices";
import type { MemberDevice } from "chrome-vault/test/company-devices";
import { fingerprintByNode } from "chrome-vault/test/company-keys-by-node";
import type { CompanyOfTheFake } from "chrome-vault/test/fake-companies";
import { plain } from "code-checks/values/kind";

const saysThatItBecameTheRoot = async (device: MemberDevice) =>
  thisDeviceBecameARoot(
    device.session.data.get(STATE_OF_THE_COMPANIES),
    await device.id(),
  );

const mayBecomeTheRoot = async (
  device: MemberDevice,
  company: CompanyOfTheFake,
) => (await device.part(company)).mayBecomeTheRoot;

const signatureOfNobody = Buffer.alloc(64, 1).toString("base64url");

test("the page offers to approve on this device to a person who may manage alone, when the only device that may sign is gone", async () => {
  const { company, e1, f1 } = await withoutTheFirstRoot();
  await e1.match();
  await f1.match();

  assert.equal(await mayBecomeTheRoot(f1, company), true);
  assert.equal(await mayBecomeTheRoot(e1, company), false);
});

test("the page offers to approve on this device when the person of the only device that may sign manages no more", async () => {
  const { fake, company, d1, f1 } = await sharedByThree();
  setMember(fake, company, { address: addresses.p, mayManage: false });
  await d1.match();
  await f1.match();

  assert.equal(await mayBecomeTheRoot(f1, company), true);
  assert.equal(await mayBecomeTheRoot(d1, company), false);
});

test("the page lists the devices that wait and offers nothing when another device that may sign is left", async () => {
  const { fake, company, d1, f1 } = await sharedByThree();
  await d1.match();
  await endsTheDevice(d1);
  setMember(fake, company, { address: addresses.s, mayManage: false });
  await (await firstDeviceAt(fake, addresses.s)).match();

  await f1.match();

  assert.equal(await mayBecomeTheRoot(f1, company), false);
  assert.deepEqual(await f1.addressesThatWait(company), [addresses.s]);
});

test("the page offers to approve on this device after a new root ended too", async () => {
  const { fake, company, e1, f1 } = await withANewRoot();
  setMember(fake, company, { address: addresses.q, mayManage: true });
  await endsTheDevice(f1);

  await e1.match();

  assert.equal(await mayBecomeTheRoot(e1, company), true);
  assert.equal((await e1.part(company)).newRoot, null);
});

test("the page of a device that waits shows the offer in the place of the sentence of a device that waits", async () => {
  const { fake, company, d1 } = await sharedByThree();
  setMember(fake, company, { address: addresses.s, mayManage: true });
  const g1 = await firstDeviceAt(fake, addresses.s);
  await g1.match();
  await endsTheDevice(d1);

  await g1.match();

  const part = await g1.part(company);
  assert.equal(part.mayBecomeTheRoot, true);
  assert.equal(part.sentence, null);
  assert.equal(part.fingerprintOfThisDevice, null);
});

test("the page of a device that keeps no root offers nothing", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  await d1.match();
  for (const grant of company.grants) grant.signature = signatureOfNobody;
  await endsTheDevice(d1);
  setMember(fake, company, { address: addresses.r, mayManage: true });
  const f1 = await firstDeviceAt(fake, addresses.r);

  await f1.match();

  const part = await f1.part(company);
  assert.equal(part.mayBecomeTheRoot, false);
  assert.equal(part.newRoot, null);
  assert.equal(part.sentence, sentencesOfACompany["keeps-no-root"]);
});

type WithoutARoot = Awaited<ReturnType<typeof withoutTheFirstRoot>>;

const devicesThatBecomeTheRoot = {
  "a signed device": async ({ f1 }) => f1,
  "a device that waits": async ({ fake, company }) => {
    setMember(fake, company, { address: addresses.s, mayManage: true });
    const g1 = await firstDeviceAt(fake, addresses.s);
    await g1.match();
    return g1;
  },
  "a device that is not enrolled": async ({ f1 }) => furtherDeviceBeside(f1),
} satisfies Record<string, (shared: WithoutARoot) => Promise<MemberDevice>>;

for (const [name, chosen] of Object.entries(devicesThatBecomeTheRoot))
  test(`${name} becomes the new root by one request with signatures of its own and no wrapping, keeps its keys, starts a match and lists the others as devices that wait`, async () => {
    const shared = await withoutTheFirstRoot();
    const { fake, company, d1 } = shared;
    const device = await chosen(shared);
    await device.match();
    const keys = await device.keys(company);
    const grantsBefore = company.grants.map(({ id }) => id);

    const lines = await device.linesOfTheCompanies(async () => {
      const { sentence } = await device.pressApproveOnThisDevice(company);
      assert.equal(sentence, thisDeviceApprovesNow);
    });

    const newest = company.grants.at(-1);
    assert.ok(newest);
    const line = `PUT /api/companies/${company.id}/roots/${newest.id}` as const;
    assert.deepEqual(lines, [line]);
    assert.equal(newest.device, await device.id());
    assert.equal(grantsBefore.includes(newest.id), false);
    assert.match(
      fake.askedOf(line)[0]?.text ?? "",
      /"grant":\{"signature":"[^"]+"\},"wrapping":null\}$/u,
    );
    assert.deepEqual(
      (await device.kept(company))?.root,
      await device.withKeys(),
    );
    assert.deepEqual(await device.keys(company), keys);
    assert.equal(device.pages.matchesStarted, 1);

    await device.match();
    const notWaiting = [await device.id(), await d1.id()];
    assert.deepEqual(
      (await device.devicesThatWait(company)).toSorted(),
      company.enrollments
        .map((each) => each.device)
        .filter((id) => !notWaiting.includes(id))
        .toSorted(),
    );
    assert.equal(await mayBecomeTheRoot(device, company), false);
    assert.equal(await saysThatItBecameTheRoot(device), false);
  });

test("the later of two admins who both make their device the new root is answered 409, keeps the root of before and is asked to accept the first", async () => {
  const { fake, company, d1, f1 } = await sharedByThree();
  setMember(fake, company, { address: addresses.s, mayManage: true });
  const g1 = await firstDeviceAt(fake, addresses.s);
  await g1.match();
  await endsTheDevice(d1);
  await f1.match();
  await g1.match();
  await f1.pressApproveOnThisDevice(company);

  const answered = await g1.pressApproveOnThisDevice(company);

  assert.equal(answered.sentence, null);
  assert.equal(answered.message, null);
  assert.equal(g1.pages.matchesStarted, 1);
  assert.equal(await g1.root(company), await d1.id());
  await g1.match();
  assert.equal(
    (await g1.part(company)).newRoot?.offered.root.device,
    await f1.id(),
  );
});

test("a new root whose answer was lost keeps itself as the root in the next match, and the page says so once", async () => {
  const { fake, company, d1, e1, f1 } = await withoutTheFirstRoot();
  await f1.match();
  fake.next(rootsOf(company), lostAfterActing);
  await f1.pressApproveOnThisDevice(company);
  assert.equal(await f1.root(company), await d1.id());

  const lines = await f1.writesOf(company);

  assert.ok(lines.every((line) => !line.startsWith("PUT roots/")));
  assert.equal(await f1.root(company), await f1.id());
  assert.equal(await saysThatItBecameTheRoot(f1), true);
  assert.deepEqual(await f1.devicesThatWait(company), [await e1.id()]);
  await f1.match();
  assert.equal(await saysThatItBecameTheRoot(f1), false);
});

test("a press whose request reached the server twice and is answered 200 makes the device the root and says so, with one grant to it", async () => {
  const { fake, company, f1 } = await withoutTheFirstRoot();
  await f1.match();
  const own = await f1.id();
  const grantsBefore = company.grants.length;
  const requestsBefore = fake.askedOf(rootsOf(company)).length;
  f1.pages.sendTwiceAt(rootsOf(company));

  const { sentence } = await f1.pressApproveOnThisDevice(company);

  assert.equal(fake.askedOf(rootsOf(company)).length, requestsBefore + 2);
  assert.equal(sentence, thisDeviceApprovesNow);
  assert.equal(await f1.root(company), own);
  assert.equal(company.grants.length, grantsBefore + 1);
  assert.equal(company.grants.at(-1)?.device, own);
});

test("a device does not become the root by a grant to itself that it did not sign", async () => {
  const { company, d1, f1 } = await withoutTheFirstRoot();
  company.grants.push({
    id: randomUUID(),
    ...(await f1.asParty()),
    signer: await f1.asParty(),
    signature: signatureOfNobody,
    addedAt: new Date(plain(f1.fake.now()) + 1),
    endedAt: null,
  });

  await f1.match();

  assert.equal(await f1.root(company), await d1.id());
  assert.equal(await saysThatItBecameTheRoot(f1), false);
});

test("the page asks a member to accept a new root, with the address of its person and its fingerprint, and the member keeps the root of before", async () => {
  const { company, d1, e1, f1 } = await withANewRoot();

  for (const _ of ["first", "second", "third"]) {
    await e1.match();
    const part = await e1.part(company);
    assert.equal(part.sentence, null);
    assert.equal(part.newRoot?.member, addresses.r);
    assert.equal(
      part.newRoot?.fingerprint,
      fingerprintByNode(await f1.withKeys()),
    );
    assert.equal(await e1.root(company), await d1.id());
  }
});

test("the page asks to accept a new root of a person without an address at the server as one of a member without an address, with its fingerprint", async () => {
  const { company, e1, f1 } = await withANewRoot();
  company.shown = (state) => ({
    ...state,
    devices: state.devices.map((each) => ({ ...each, address: null })),
  });

  await e1.match();

  const { newRoot } = await e1.part(company);
  assert.equal(newRoot?.member, "주소를 알 수 없는 멤버");
  assert.equal(newRoot?.fingerprint, fingerprintByNode(await f1.withKeys()));
});

test("the page does not ask to accept another root while a device may sign from the kept one, and that root counts only when signatures lead from it to the kept one", async () => {
  const { fake, company, d1, e1 } = await sharedCompany();
  setMember(fake, company, { address: addresses.s, mayManage: true });
  const g1 = await firstDeviceAt(fake, addresses.s);
  const forger = new Forger(fake, company);
  await forger.enroll(g1, g1);
  await forger.grant(g1, g1);

  await e1.match();

  assert.equal((await e1.part(company)).newRoot, null);
  assert.equal(await e1.counts(company, g1), false);
  await forger.enroll(g1, d1);
  await e1.match();
  assert.equal(await e1.counts(company, g1), true);
});

test("the page asks to accept a new root that ended after it gave a grant, and the device of that grant is counted after the acceptance", async () => {
  const { company, e1, f1 } = await withANewRoot();
  const f2 = await furtherDeviceBeside(f1);
  await f1.match();
  await f2.match();
  await endsTheDevice(f1);
  await e1.match();
  assert.equal(
    (await e1.part(company)).newRoot?.fingerprint,
    fingerprintByNode(await f1.withKeys()),
  );

  await e1.pressAccept(company);
  await f2.match();
  await f2.pressApprove(company, e1);
  await e1.match();

  assert.equal(await e1.counts(company, f2), true);
  assert.equal(await e1.counts(company, e1), true);
});

test("the page asks nothing when the root that the device keeps lost its grant and is the root again, and the devices that it signs from then on count", async () => {
  const { fake, company, d1, e1 } = await sharedCompany();
  setMember(fake, company, { address: addresses.s, mayManage: false });
  const g1 = await firstDeviceAt(fake, addresses.s);
  const forger = new Forger(fake, company);
  await forger.endGrantsOf(d1);
  await e1.match();
  await g1.match();
  await d1.match();
  await d1.pressApproveOnThisDevice(company);
  await d1.match();
  await d1.pressApprove(company, g1);

  await e1.match();

  const part = await e1.part(company);
  assert.equal(part.newRoot, null);
  assert.equal(part.sentence, sentencesOfACompany.shares);
  assert.equal(await e1.root(company), await d1.id());
  assert.equal(await e1.counts(company, g1), true);
});

test("the root that a device keeps is not the root again by a grant that it signed for itself after it ended or while its person may not manage", async () => {
  for (const loses of ["its enrollment", "the right to manage"]) {
    const { fake, company, d1, e1 } = await sharedCompany();
    setMember(fake, company, { address: addresses.s, mayManage: false });
    const g1 = await firstDeviceAt(fake, addresses.s);
    const forger = new Forger(fake, company);
    await forger.endGrantsOf(d1);
    if (loses === "its enrollment") await endsTheDevice(d1);
    else setMember(fake, company, { address: addresses.p, mayManage: false });
    await e1.match();
    await forger.grant(d1, d1);
    await forger.enroll(g1, d1);

    await e1.match();

    assert.equal(await e1.counts(company, g1), false, loses);
  }
});

type WithANewRoot = Awaited<ReturnType<typeof withANewRoot>>;

const rootsThatLeadToNoDeviceThatMaySign = {
  "whose signature of its own grant does not hold": async ({ company }) => {
    const newest = company.grants.at(-1);
    assert.ok(newest);
    newest.signature = signatureOfNobody;
  },
  "that ended without a grant to another device": async ({ f1 }) =>
    endsTheDevice(f1),
  "whose one grant ended": async ({ fake, company, f1 }) =>
    new Forger(fake, company).endGrantsOf(f1),
  "whose person may no longer manage": async ({ fake, company }) => {
    setMember(fake, company, { address: addresses.r, mayManage: false });
  },
} satisfies Record<string, (shared: WithANewRoot) => Promise<unknown>>;

for (const [name, change] of Object.entries(rootsThatLeadToNoDeviceThatMaySign))
  test(`the page does not ask to accept a new root ${name}`, async () => {
    const shared = await withANewRoot();
    await change(shared);

    await shared.e1.match();

    assert.equal((await shared.e1.part(shared.company)).newRoot, null);
  });

test("a member who accepts the new root keeps it with the keys that the member held, sends nothing for the press but the match, and waits to be signed", async () => {
  const { fake, company, e1, f1 } = await withANewRoot();
  await e1.match();
  const keys = await e1.keys(company);
  const { page, list } = await e1.list();
  const { newRoot } = await e1.part(company);
  assert.ok(newRoot);
  const before = fake.asked.length;

  const answered = await page.acceptTheRoot(list, company.id, newRoot.offered);

  assert.ok(answered?.kind === "devices");
  assert.equal(answered.sentence, theNewRootIsAccepted);
  assert.deepEqual(linesOf(fake.asked.slice(before)), []);
  assert.equal(e1.pages.matchesStarted, 1);
  assert.equal(await e1.root(company), await f1.id());
  assert.deepEqual(await e1.keys(company), keys);

  await e1.match();
  await f1.match();
  const part = await e1.part(company);
  assert.equal(part.sentence, sentencesOfACompany.waits);
  assert.equal(
    part.fingerprintOfThisDevice,
    fingerprintByNode(await e1.withKeys()),
  );
  assert.ok((await f1.devicesThatWait(company)).includes(await e1.id()));
});

test("a member keeps the keys of the new root that the page showed, and refuses a state with others", async () => {
  const { company, e1, f1 } = await withANewRoot();
  await e1.match();
  const shown = await f1.withKeys();
  const { encryptionPublicKey } = await e1.withKeys();
  company.shown = (state) => ({
    ...state,
    devices: state.devices.map((each) =>
      each.device === shown.device ? { ...each, encryptionPublicKey } : each,
    ),
  });

  await e1.pressAccept(company);
  await e1.match();

  assert.deepEqual((await e1.kept(company))?.root, shown);
  assert.equal(await e1.standing(company), "refuses-the-state");
});

test("a device that did not accept the new root sends no signature for a further device, no wrapping that is missing and no generation that is due", async () => {
  const { fake, company, d1, e1, f1 } = await sharedByThree();
  setMember(fake, company, { address: addresses.s, mayManage: false });
  const g1 = await firstDeviceAt(fake, addresses.s);
  await g1.match();
  setMember(fake, company, { address: addresses.r, mayManage: false });
  await d1.match();
  await d1.pressApprove(company, g1);
  setMember(fake, company, { address: addresses.r, mayManage: true });
  await endsTheDevice(d1);
  for (const line of ["wrappings", "generations"] as const)
    fake.next(`POST /api/companies/${company.id}/${line}`, answeredWith(409));
  await f1.match();
  await f1.pressApproveOnThisDevice(company);
  await furtherDeviceBeside(e1);

  assert.deepEqual(await e1.writesOf(company), []);
  assert.equal(await e1.standing(company), "asks-to-accept");
});

test("a further device that keeps the root of before sends no enrollment after the first one ended, until its person accepts the new root", async () => {
  const { fake, company, d1, e1, f1 } = await sharedByThree();
  const e2 = await furtherDeviceBeside(e1);
  await e2.match();
  assert.equal(await e2.root(company), await d1.id());
  await endsTheDevice(d1);
  await f1.match();
  await f1.pressApproveOnThisDevice(company);
  await endsTheDevice(e1);

  assert.deepEqual(await e2.writesOf(company), []);
  assert.equal(fake.personOf(addresses.q).devices.length, 2);
  await e2.pressAccept(company);
  assert.deepEqual(await e2.writesOf(company), [
    `PUT devices/${await e2.id()}`,
  ]);
});

test("both devices of a member that the root before signed are signed again by the new root alone, one press each, and stay connected with their keys", async () => {
  const { fake, company, d1, e1, f1 } = await sharedByThree();
  const e2 = await furtherDeviceBeside(e1);
  await new Forger(fake, company).enroll(e2, d1);
  await e1.match();
  await e2.match();
  await endsTheDevice(d1);
  await f1.match();
  await f1.pressApproveOnThisDevice(company);
  const key = (await e2.keys(company))["1"];
  assert.ok(key);
  for (const device of [e1, e2]) {
    await device.match();
    await device.pressAccept(company);
    await device.match();
  }
  await f1.match();

  await f1.pressApprove(company, e1);
  assert.ok(
    (await e1.writesOf(company)).every((line) => !line.startsWith("PUT")),
  );
  await f1.match();
  assert.deepEqual(await f1.devicesThatWait(company), [await e2.id()]);
  await f1.pressApprove(company, e2);

  const signer = await f1.asParty();
  for (const device of [e1, e2]) {
    const id = await device.id();
    assert.deepEqual(
      company.enrollments.find((each) => each.device === id)?.signer,
      signer,
    );
    assert.equal(await f1.counts(company, device), true);
    assert.equal((await device.pages.held()).state.kind, "connected");
    assert.equal((await device.keys(company))["1"], key);
  }
});

test("a device that was signed under the new root before its person accepted it counts as signed in its first match after the acceptance", async () => {
  const { company, e1, f1 } = await withANewRoot();
  await f1.match();
  await f1.pressApprove(company, e1);
  await e1.match();
  assert.equal(await e1.standing(company), "asks-to-accept");
  await e1.pressAccept(company);

  await e1.match();

  assert.equal(await e1.counts(company, e1), true);
  assert.equal(await e1.standing(company), "holds-no-key");
});

test("a device that sees a company for the first time after a new root keeps the new one", async () => {
  const { fake, company, f1 } = await withANewRoot();
  setMember(fake, company, { address: addresses.s, mayManage: false });
  const g1 = await firstDeviceAt(fake, addresses.s);

  await g1.match();

  assert.equal(await g1.root(company), await f1.id());
});
