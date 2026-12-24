import assert from "node:assert/strict";
import { test } from "node:test";

import {
  keyIn,
  keyWrappedFor,
  newKeyOfACompany,
} from "chrome-vault/src/company-keys";
import { signedBy, textOfAWrapping } from "chrome-vault/src/company-signatures";
import { firstGeneration } from "chrome-vault/src/company-statements";
import { bytesStoredAs, newKeyPairs } from "chrome-vault/src/device-keys";
import { generation as generationKind } from "chrome-vault/src/kinds-of-numbers";
import { answeredWith, lostAfterActing } from "chrome-vault/test/account-pages";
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
  sharedByThree,
  sharedCompany,
  withoutTheFirstRoot,
} from "chrome-vault/test/company-devices";
import type { MemberDevice } from "chrome-vault/test/company-devices";
import {
  keyUnwrappedByNode,
  versionOfALayout,
  wrappedByNode,
} from "chrome-vault/test/company-keys-by-node";
import type { VersionOfALayout } from "chrome-vault/test/company-keys-by-node";
import type { CompanyOfTheFake } from "chrome-vault/test/fake-companies";
import { plain } from "code-checks/values/kind";

const place = {
  company: "00000000-0000-4000-8000-00000000000a",
  generation: generationKind.of(3),
  person: "00000000-0000-4000-8000-000000000001",
  device: "00000000-0000-4000-8000-000000000011",
};

const receiver = (await newKeyPairs()).encryption;

type GenerationOfTheTests = 1 | 2;

const receiversOf = (
  company: CompanyOfTheFake,
  generation: GenerationOfTheTests,
) =>
  company.wrappings
    .filter((each) => plain(each.generation) === generation)
    .map((each) => each.receiver)
    .toSorted();

const idsOf = async (...devices: MemberDevice[]) =>
  (await Promise.all(devices.map((device) => device.id()))).toSorted();

test("a wrapping that the root wrote for a member has 126 bytes, starts with the byte 1 and opens outside the extension to the key that the root holds", async () => {
  const { company, d1, e1 } = await sharedCompany();
  const own = await e1.id();
  const wrapping = company.wrappings.find((each) => each.receiver === own);
  assert.ok(wrapping);

  const bytes = bytesStoredAs(wrapping.wrappedKey);
  const { keyPairs } = await e1.connected();
  const key = keyUnwrappedByNode(
    wrapping.wrappedKey,
    {
      company: company.id,
      generation: firstGeneration,
      ...(await e1.asParty()),
    },
    keyPairs.encryption,
  );

  assert.equal(bytes.length, 126);
  assert.equal(bytes[0], 1);
  assert.deepEqual(await d1.keys(company), {
    "1": Buffer.from(key).toString("base64url"),
  });
});

test("the extension opens a wrapping that a computation outside of it wrote", async () => {
  const key = newKeyOfACompany();
  const wrapped = wrappedByNode(bytesStoredAs(key), place, {
    encryptionPublicKey: receiver.publicKey,
  });

  assert.equal(await keyIn(wrapped, place, receiver), key);
});

for (const [name, change] of [
  ["another company", { company: "00000000-0000-4000-8000-00000000000b" }],
  ["another generation", { generation: generationKind.of(4) }],
  ["another person", { person: "00000000-0000-4000-8000-000000000002" }],
  ["another device", { device: "00000000-0000-4000-8000-000000000012" }],
] as const)
  test(`a wrapping does not open for ${name}`, async () => {
    const wrapped = await keyWrappedFor(
      receiver.publicKey,
      place,
      newKeyOfACompany(),
    );

    assert.equal(await keyIn(wrapped, { ...place, ...change }, receiver), null);
  });

test("a wrapping does not open with the private key of another device", async () => {
  const wrapped = await keyWrappedFor(
    receiver.publicKey,
    place,
    newKeyOfACompany(),
  );

  assert.equal(
    await keyIn(wrapped, place, (await newKeyPairs()).encryption),
    null,
  );
});

test("two wrappings of one key hold another public key and another vector", async () => {
  const key = newKeyOfACompany();
  const [one, other] = await Promise.all([
    keyWrappedFor(receiver.publicKey, place, key),
    keyWrappedFor(receiver.publicKey, place, key),
  ]);
  const [first, second] = [bytesStoredAs(one), bytesStoredAs(other)];

  assert.notDeepEqual(first.slice(1, 66), second.slice(1, 66));
  assert.notDeepEqual(first.slice(66, 78), second.slice(66, 78));
});

test("the storages of a device that wrote a wrapping hold no private key but its own two", async () => {
  const { company, d1 } = await sharedCompany();
  const { keyPairs } = await d1.connected();
  const texts = [
    JSON.stringify(await d1.pages.held()),
    JSON.stringify(await d1.kept(company)),
    JSON.stringify([...d1.session.data]),
    JSON.stringify([...d1.pages.session.data]),
  ].join("\n");

  const startOfAPrivateKey = keyPairs.encryption.privateKey.slice(0, 30);
  const found = texts.split(startOfAPrivateKey).length - 1;
  assert.equal(
    found,
    [keyPairs.encryption.privateKey, keyPairs.signature.privateKey].filter(
      (each) => each.startsWith(startOfAPrivateKey),
    ).length,
  );
});

async function aSignedMemberWithoutAWrapping() {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  const e1 = await firstDeviceAt(fake, addresses.q);
  await d1.match();
  await e1.match();
  await d1.match();
  await d1.pressApprove(company, e1);
  return { fake, company, d1, e1, forger: new Forger(fake, company) };
}

test("a device takes the key from a wrapping of a signed device", async () => {
  const { company, d1, e1, forger } = await aSignedMemberWithoutAWrapping();
  await e1.match();
  assert.equal(await e1.standing(company), "holds-no-key");
  const key = (await d1.keys(company))["1"];
  assert.ok(key);
  await forger.wrap({ generation: firstGeneration, key }, e1, d1);

  await e1.match();

  assert.deepEqual(await e1.keys(company), { "1": key });
  assert.equal(await e1.standing(company), "shares");
});

type WithoutAWrapping = Awaited<
  ReturnType<typeof aSignedMemberWithoutAWrapping>
>;

async function wrapsByNode(
  { company, d1, e1, forger }: WithoutAWrapping,
  layout: { key: Buffer; version: VersionOfALayout },
) {
  const { encryptionPublicKey, ...party } = await e1.withKeys();
  const written = {
    company: company.id,
    generation: firstGeneration,
    receiver: party,
    writer: await d1.asParty(),
    wrappedKey: wrappedByNode(
      new Uint8Array(layout.key),
      {
        company: company.id,
        generation: firstGeneration,
        ...(await e1.asParty()),
      },
      { encryptionPublicKey, version: layout.version },
    ),
  };
  const wrapping = await forger.wrap(
    { generation: firstGeneration, key: newKeyOfACompany() },
    e1,
    d1,
  );
  wrapping.wrappedKey = written.wrappedKey;
  wrapping.signature = await signedBy(
    (await d1.connected()).keyPairs,
    await textOfAWrapping(written),
  );
}

const key = newKeyOfACompany();

const wrappingsThatAreNotTaken = {
  "by a device without a signature": async ({ fake, company, e1, forger }) => {
    setMember(fake, company, { address: addresses.s, mayManage: false });
    const g1 = await firstDeviceAt(fake, addresses.s);
    await g1.match();
    await forger.wrap({ generation: firstGeneration, key }, e1, g1);
  },
  "by a device that is not in the state": async ({ fake, e1, forger }) => {
    const stranger = await firstDeviceAt(fake, addresses.s);
    await forger.wrap({ generation: firstGeneration, key }, e1, stranger);
  },
  "whose signature was made for another generation": async ({
    d1,
    e1,
    forger,
  }) => {
    const wrapping = await forger.wrap(
      { generation: generationKind.of(2), key },
      e1,
      d1,
    );
    wrapping.generation = firstGeneration;
  },
  "whose wrapped key was changed after it was signed": async ({
    d1,
    e1,
    forger,
  }) => {
    const wrapping = await forger.wrap(
      { generation: firstGeneration, key },
      e1,
      d1,
    );
    const { wrappedKey } = await forger.wrap(
      { generation: firstGeneration, key },
      e1,
      d1,
    );
    forger.company.wrappings.pop();
    wrapping.wrappedKey = wrappedKey;
  },
  "whose first byte is 2": (shared) =>
    wrapsByNode(shared, {
      key: Buffer.alloc(32, 9),
      version: versionOfALayout.of(2),
    }),
  "that opens to 16 bytes": (shared) =>
    wrapsByNode(shared, {
      key: Buffer.alloc(16, 9),
      version: versionOfALayout.of(1),
    }),
} satisfies Record<string, (shared: WithoutAWrapping) => Promise<unknown>>;

for (const [name, write] of Object.entries(wrappingsThatAreNotTaken))
  test(`a device takes no key from a wrapping ${name}, and goes on without one`, async () => {
    const shared = await aSignedMemberWithoutAWrapping();
    await write(shared);
    const file = shared.e1.file();

    await shared.e1.match();

    assert.deepEqual(await shared.e1.keys(shared.company), {});
    assert.equal(await shared.e1.standing(shared.company), "holds-no-key");
    assert.equal(shared.e1.file(), file);
  });

test("a device keeps the key that it holds when a signed wrapping gives another one of the same generation", async () => {
  const { fake, company, d1, e1 } = await sharedCompany();
  const keys = await e1.keys(company);
  await new Forger(fake, company).wrap(
    { generation: firstGeneration, key },
    e1,
    d1,
  );

  await e1.match();

  assert.deepEqual(await e1.keys(company), keys);
});

test("a signed device writes the wrapping that another one left out, in one request, and none for a device that waits, that ended or whose person left", async () => {
  const { fake, company, d1, e1 } = await sharedCompany();
  const forger = new Forger(fake, company);
  setMember(fake, company, { address: addresses.r, mayManage: false });
  setMember(fake, company, { address: addresses.s, mayManage: false });
  const signed = await firstDeviceAt(fake, addresses.r);
  const ended = await furtherDeviceBeside(signed);
  const waits = await firstDeviceAt(fake, addresses.s);
  const left = await firstDeviceAt(fake, "t@company.example");
  for (const device of [signed, ended, left]) await forger.enroll(device, d1);
  await waits.match();
  await endsTheDevice(ended);

  assert.deepEqual(await e1.writesOf(company), ["POST wrappings"]);

  assert.deepEqual(receiversOf(company, 1), await idsOf(d1, e1, signed));
});

test("a match with no wrapping missing sends no POST for the company", async () => {
  const { company, d1 } = await sharedCompany();

  assert.deepEqual(await d1.writesOf(company), []);
  assert.deepEqual(await d1.writesOf(company), []);
});

test("a waiting device that became the new root gets the keys of both generations from a member who accepted it and was approved", async () => {
  const { fake, company, d1, e1 } = await sharedCompany();
  setMember(fake, company, { address: addresses.r, mayManage: true });
  const f1 = await firstDeviceAt(fake, addresses.r);
  await f1.match();
  await endsTheDevice(d1);
  await f1.match();
  await f1.pressApproveOnThisDevice(company);
  await e1.match();
  await e1.pressAccept(company);
  await e1.match();
  await f1.match();
  await f1.pressApprove(company, e1);

  assert.deepEqual(await e1.writesOf(company), [
    "POST wrappings",
    "POST generations",
  ]);

  await f1.match();
  assert.deepEqual(Object.keys(await f1.keys(company)), ["1", "2"]);
  assert.deepEqual(await f1.keys(company), await e1.keys(company));
});

test("the key turns when a member left, with one wrapping for the device that is left, and the device holds both keys", async () => {
  const { fake, company, d1 } = await sharedCompany();
  leaves(fake, company, addresses.q);

  assert.deepEqual(await d1.writesOf(company), ["POST generations"]);

  assert.deepEqual(receiversOf(company, 2), await idsOf(d1));
  const keys = await d1.keys(company);
  assert.deepEqual(Object.keys(keys), ["1", "2"]);
  assert.notEqual(keys["1"], keys["2"]);
  assert.equal(await d1.standing(company), "shares");
});

test("a device that turns the key twice from one state draws two keys", async () => {
  const { fake, company, d1 } = await sharedCompany();
  leaves(fake, company, addresses.q);
  const stored = new Map(d1.pages.storage.data);
  const wrappings = [...company.wrappings];
  await d1.match();
  const first = (await d1.keys(company))["2"];
  company.generations.length = 1;
  company.wrappings.splice(0, company.wrappings.length, ...wrappings);
  for (const [name, value] of stored) d1.pages.storage.data.set(name, value);

  await d1.match();

  const second = (await d1.keys(company))["2"];
  assert.ok(first && second);
  assert.notEqual(first, second);
});

test("a turn writes no wrapping for a device that waits", async () => {
  const { fake, company, d1 } = await sharedCompany();
  setMember(fake, company, { address: addresses.s, mayManage: false });
  await (await firstDeviceAt(fake, addresses.s)).match();
  leaves(fake, company, addresses.q);

  await d1.match();

  assert.deepEqual(receiversOf(company, 2), await idsOf(d1));
});

const waysToLeave = {
  "a device that its person ended": async ({ e1, e2 }) => {
    const { page, list } = await e1.list();
    const id = await e2.id();
    const row = list.rows.find((each) => each.id === id);
    assert.ok(row);
    await page.endADevice(list, row);
  },
  "a device whose enrollment ended alone": async ({ company, e2, forger }) => {
    const id = await e2.id();
    const enrollment = company.enrollments.find((each) => each.device === id);
    assert.ok(enrollment);
    enrollment.endedAt = forger.moment();
  },
} satisfies Record<
  string,
  (shared: {
    company: CompanyOfTheFake;
    e1: MemberDevice;
    e2: MemberDevice;
    forger: Forger;
  }) => Promise<unknown>
>;

for (const [name, leave] of Object.entries(waysToLeave))
  test(`the key turns after ${name}, with wrappings for the others alone`, async () => {
    const { fake, company, d1, e1 } = await sharedCompany();
    const e2 = await furtherDeviceBeside(e1);
    await e1.match();
    await e2.match();
    const forger = new Forger(fake, company);
    await leave({ company, e1, e2, forger });

    assert.deepEqual(await e1.writesOf(company), ["POST generations"]);
    assert.deepEqual(receiversOf(company, 2), await idsOf(d1, e1));
  });

test("the key does not turn when a device leaves that never had it", async () => {
  const { fake, company, d1 } = await sharedCompany();
  setMember(fake, company, { address: addresses.s, mayManage: false });
  const g1 = await firstDeviceAt(fake, addresses.s);
  await g1.match();
  await endsTheDevice(g1);

  assert.deepEqual(await d1.writesOf(company), []);
  assert.equal(company.generations.length, 1);
});

test("no device turns the key again after a turn", async () => {
  const { fake, company, d1, e1 } = await sharedCompany();
  setMember(fake, company, { address: addresses.s, mayManage: false });
  const g1 = await firstDeviceAt(fake, addresses.s);
  await getsApproved(company, d1, g1);
  leaves(fake, company, addresses.s);
  await d1.match();

  for (const device of [d1, e1, d1, e1]) await device.match();

  assert.equal(company.generations.length, 2);
  assert.deepEqual(await e1.keys(company), await d1.keys(company));
});

test("a turn whose answer was lost gives the device its key from its own wrapping in the next match, and no further generation", async () => {
  const { fake, company, d1 } = await sharedCompany();
  leaves(fake, company, addresses.q);
  fake.next(`POST /api/companies/${company.id}/generations`, lostAfterActing);
  await d1.match();
  assert.equal((await d1.keys(company))["2"], undefined);

  assert.deepEqual(await d1.writesOf(company), []);

  assert.ok((await d1.keys(company))["2"]);
  assert.equal(company.generations.length, 2);
});

test("a new root that holds the key turns it once, with a wrapping for itself alone", async () => {
  const { fake, company, f1 } = await sharedByThree();
  setMember(fake, company, { address: addresses.p, mayManage: false });
  await f1.match();
  await f1.pressApproveOnThisDevice(company);

  assert.deepEqual(await f1.writesOf(company), ["POST generations"]);
  assert.deepEqual(receiversOf(company, 2), await idsOf(f1));
  assert.deepEqual(await f1.writesOf(company), []);
});

test("the first root does not turn its first key", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  await d1.match();

  assert.deepEqual(await d1.writesOf(company), []);
  assert.equal(company.generations.length, 1);
});

async function whereAWaitingDeviceBecameTheRoot() {
  const { fake, company } = companyWithItsPeople();
  setMember(fake, company, { address: addresses.r, mayManage: true });
  const d1 = await firstDeviceAt(fake, addresses.p);
  const f1 = await firstDeviceAt(fake, addresses.r);
  await d1.match();
  await f1.match();
  return { fake, company, d1, f1 };
}

test("a new root makes a key when the only device with the newest one is gone", async () => {
  const { company, d1, f1 } = await whereAWaitingDeviceBecameTheRoot();
  await endsTheDevice(d1);
  await f1.match();
  await f1.pressApproveOnThisDevice(company);

  assert.deepEqual(await f1.writesOf(company), ["POST generations"]);

  assert.deepEqual(Object.keys(await f1.keys(company)), ["2"]);
  assert.deepEqual(receiversOf(company, 2), await idsOf(f1));
  assert.equal(await f1.standing(company), "shares");
});

test("a device with a grant that is not the root makes a key when no device holds the newest one, and a member without a grant makes none", async () => {
  const { fake, company, d1 } = await whereAWaitingDeviceBecameTheRoot();
  const f1 = await firstDeviceAt(fake, "u@company.example");
  setMember(fake, company, { address: "u@company.example", mayManage: true });
  const e1 = await firstDeviceAt(fake, addresses.q);
  const forger = new Forger(fake, company);
  await forger.enroll(e1, d1);
  await forger.enroll(f1, d1);
  await forger.grant(f1, d1);
  await endsTheDevice(d1);

  assert.deepEqual(await e1.writesOf(company), []);
  assert.deepEqual(await f1.writesOf(company), ["POST generations"]);
  assert.deepEqual(receiversOf(company, 2), await idsOf(e1, f1));
  assert.equal((await f1.part(company)).mayBecomeTheRoot, false);
  await e1.match();
  assert.equal(await e1.standing(company), "shares");
});

test("a new root without the key makes none while a member who did not accept it holds the newest one", async () => {
  const { fake, company, f1 } = await withoutTheFirstRoot();
  setMember(fake, company, { address: addresses.s, mayManage: true });
  const g1 = await firstDeviceAt(fake, addresses.s);
  await g1.match();
  fake.next(`POST /api/companies/${company.id}/generations`, answeredWith(409));
  await g1.pressApproveOnThisDevice(company);

  assert.deepEqual(await g1.writesOf(company), []);
  assert.equal(company.generations.length, 1);
  assert.equal(await g1.standing(company), "holds-no-key");
  assert.ok((await f1.keys(company))["1"]);
});
