import assert from "node:assert/strict";
import { test } from "node:test";

import { base64UrlOf } from "chrome-vault/src/base64url";
import { fingerprintOf, newKeyOfACompany } from "chrome-vault/src/company-keys";
import {
  signedBy,
  textOfAGrant,
  textOfAWrapping,
  textOfAnEnrollment,
} from "chrome-vault/src/company-signatures";
import { withItsPublicKeys } from "chrome-vault/src/company-statements";
import {
  bytesStoredAs,
  isSignedUnder,
  newKeyPairs,
} from "chrome-vault/src/device-keys";
import { generation as generationKind } from "chrome-vault/src/kinds-of-numbers";
import { answeredWith } from "chrome-vault/test/account-pages";
import {
  Forger,
  addresses,
  companyWithItsPeople,
  endsTheDevice,
  firstDeviceAt,
  furtherDeviceBeside,
  leaves,
  setMember,
  sharedCompany,
} from "chrome-vault/test/company-devices";
import type { MemberDevice } from "chrome-vault/test/company-devices";
import { fingerprintByNode } from "chrome-vault/test/company-keys-by-node";
import { isSignedByNode } from "chrome-vault/test/fake-companies";
import type { StateOfTheFake } from "chrome-vault/test/fake-companies";
import { plain } from "code-checks/values/kind";

const company = "00000000-0000-4000-8000-00000000000a";
const anotherCompany = "00000000-0000-4000-8000-00000000000b";
const grant = "00000000-0000-4000-8000-0000000000c1";
const wrappedKey = Buffer.alloc(126, 5).toString("base64url");
const hashOfTheWrappedKey = "3_0M3K1DGVLGJk6qmcYGLPX-LRZZIMgrhLbR4h7oTTU";

const aDevice = async (person: string, device: string) =>
  withItsPublicKeys({
    by: "device",
    person,
    device,
    keyPairs: await newKeyPairs(),
  });

const signerKeys = await newKeyPairs();
const signer = {
  person: "00000000-0000-4000-8000-000000000001",
  device: "00000000-0000-4000-8000-000000000011",
};
const enrolled = await aDevice(
  "00000000-0000-4000-8000-000000000002",
  "00000000-0000-4000-8000-000000000022",
);

const texts = {
  enrollment: textOfAnEnrollment({ company, enrolled, signer }),
  grant: textOfAGrant({ company, grant, granted: enrolled, signer }),
  wrapping: await textOfAWrapping({
    company,
    generation: generationKind.of(12),
    receiver: enrolled,
    writer: signer,
    wrappedKey,
  }),
};

const linesOfTheTable = {
  enrollment: [
    "pleand-vault/company/enrollment/v1",
    company,
    enrolled.person,
    enrolled.device,
    enrolled.encryptionPublicKey,
    enrolled.signaturePublicKey,
    signer.person,
    signer.device,
  ],
  grant: [
    "pleand-vault/company/grant/v1",
    company,
    grant,
    enrolled.person,
    enrolled.device,
    enrolled.encryptionPublicKey,
    enrolled.signaturePublicKey,
    signer.person,
    signer.device,
  ],
  wrapping: [
    "pleand-vault/company/wrapping/v1",
    company,
    "12",
    enrolled.person,
    enrolled.device,
    signer.person,
    signer.device,
    hashOfTheWrappedKey,
  ],
};

for (const kind of ["enrollment", "grant", "wrapping"] as const)
  test(`the signature of an act of the kind ${kind} has 64 bytes and holds, by a computation outside the extension, over the lines of its parties`, async () => {
    const signature = await signedBy(signerKeys, texts[kind]);

    assert.equal(bytesStoredAs(signature).length, 64);
    assert.ok(
      isSignedByNode(
        signerKeys.signature.publicKey,
        signature,
        linesOfTheTable[kind],
      ),
    );
  });

const withAByteChanged = (text: string) => {
  const bytes = bytesStoredAs(text);
  bytes[64] = (bytes[64] ?? 0) ^ 1;
  return base64UrlOf(bytes);
};

for (const [name, signed, checked] of [
  ["an enrollment as a grant", texts.enrollment, texts.grant],
  [
    "a grant for another company",
    texts.grant,
    textOfAGrant({ company: anotherCompany, grant, granted: enrolled, signer }),
  ],
  [
    "a wrapping of another generation",
    texts.wrapping,
    await textOfAWrapping({
      company,
      generation: generationKind.of(13),
      receiver: enrolled,
      writer: signer,
      wrappedKey,
    }),
  ],
  ...(["encryptionPublicKey", "signaturePublicKey"] as const).map(
    (key) =>
      [
        `an enrollment with a byte of its ${key} changed`,
        texts.enrollment,
        textOfAnEnrollment({
          company,
          enrolled: { ...enrolled, [key]: withAByteChanged(enrolled[key]) },
          signer,
        }),
      ] as const,
  ),
] as const)
  test(`a signature does not hold for ${name}`, async () => {
    const signature = await signedBy(signerKeys, signed);
    const { publicKey } = signerKeys.signature;

    assert.equal(await isSignedUnder(publicKey, signature, signed), true);
    assert.equal(await isSignedUnder(publicKey, signature, checked), false);
  });

async function withFurtherPeople() {
  const shared = await sharedCompany();
  const { fake, company: shares, d1 } = shared;
  setMember(fake, shares, { address: addresses.r, mayManage: true });
  setMember(fake, shares, { address: addresses.s, mayManage: false });
  return {
    ...shared,
    forger: new Forger(fake, shares),
    d2: await furtherDeviceBeside(d1),
    f1: await firstDeviceAt(fake, addresses.r),
    g1: await firstDeviceAt(fake, addresses.s),
  };
}

type People = Awaited<ReturnType<typeof withFurtherPeople>>;

async function countedBy(
  device: MemberDevice,
  shared: People,
  names: ("d1" | "d2" | "e1" | "f1" | "g1")[],
) {
  const counted = new Array<string>();
  for (const name of names)
    if (await device.counts(shared.company, shared[name])) counted.push(name);
  return counted;
}

test("a device counts each device as signed whose signatures lead to the root: by the root, by a signed device of the same person, and by one with a grant that leads to the root", async () => {
  const shared = await withFurtherPeople();
  const { company: shares, e1, d1, d2, f1, g1, forger } = shared;
  const e2 = await furtherDeviceBeside(e1);
  await forger.enroll(e2, e1);
  await forger.enroll(d2, d1);
  await forger.grant(d2, d1);
  await forger.enroll(f1, d1);
  await forger.grant(f1, d2);
  await forger.enroll(g1, f1);

  await e1.match();

  assert.deepEqual(
    await countedBy(e1, shared, ["d1", "d2", "e1", "f1", "g1"]),
    ["d1", "d2", "e1", "f1", "g1"],
  );
  assert.equal(await e1.counts(shares, e2), true);
});

const chainsThatDoNotReachTheRoot = {
  "a device that a device of another person without a grant signed": async ({
    forger,
    e1,
    g1,
  }) => {
    await forger.enroll(g1, e1);
    return [g1];
  },
  "two devices that signed each other": async ({ forger, f1, g1 }) => {
    await forger.enroll(f1, g1);
    await forger.enroll(g1, f1);
    await forger.grant(f1, g1);
    await forger.grant(g1, f1);
    return [f1, g1];
  },
  "a device whose encryption public key was replaced after it was signed":
    async ({ company: shares, forger, d1, g1 }) => {
      await forger.enroll(g1, d1);
      const replaced = await g1.id();
      const { encryptionPublicKey } = await aDevice("p", "d");
      shares.shown = (state) => ({
        ...state,
        devices: state.devices.map((each) =>
          each.device === replaced ? { ...each, encryptionPublicKey } : each,
        ),
      });
      return [g1];
    },
  "a device that a stranger with a grant of its own signature signed": async ({
    forger,
    f1,
    g1,
  }) => {
    await forger.enroll(f1, f1);
    await forger.grant(f1, f1);
    await forger.enroll(g1, f1);
    return [f1, g1];
  },
  "a device signed by a signed one whose grant holds no signature of the root":
    async ({ forger, d1, f1, g1 }) => {
      await forger.enroll(f1, d1);
      const grantOfF1 = await forger.grant(f1, f1);
      grantOfF1.signer = await d1.asParty();
      await forger.enroll(g1, f1);
      return [g1];
    },
  "a device whose signature is bytes that are none": async ({
    company: shares,
    forger,
    d1,
    g1,
  }) => {
    await forger.enroll(g1, d1);
    const own = await g1.id();
    for (const each of shares.enrollments)
      if (each.device === own) each.signature = "not base64url!";
    return [g1];
  },
} satisfies Record<string, (shared: People) => Promise<MemberDevice[]>>;

for (const [name, forge] of Object.entries(chainsThatDoNotReachTheRoot))
  test(`the root does not count ${name}, and writes no wrapping for it`, async () => {
    const shared = await withFurtherPeople();
    const { company: shares, d1 } = shared;
    const unsigned = await forge(shared);

    await d1.match();

    for (const device of unsigned) {
      const id = await device.id();
      assert.equal(await d1.counts(shares, device), false);
      assert.ok(shares.wrappings.every(({ receiver }) => receiver !== id));
    }
  });

test("what a device signed counts after the signer ended, and so does what a device with its grant signs", async () => {
  const shared = await withFurtherPeople();
  const { e1, d1, d2, g1, forger } = shared;
  await forger.enroll(d2, d1);
  await forger.grant(d2, d1);
  await endsTheDevice(d1);
  await forger.enroll(g1, d2);

  await e1.match();

  assert.deepEqual(await countedBy(e1, shared, ["d2", "e1", "g1"]), [
    "d2",
    "e1",
    "g1",
  ]);
});

test("what a device signed counts after its grant ended, for a device that read it before and for one whose first match is after it", async () => {
  const shared = await withFurtherPeople();
  const { e1, d1, d2, f1, g1, forger } = shared;
  await forger.enroll(d2, d1);
  await forger.grant(d2, d1);
  await forger.enroll(g1, d2);
  await e1.match();
  await forger.endGrantsOf(d2);

  await e1.match();
  await f1.match();

  assert.deepEqual(await countedBy(e1, shared, ["d2", "g1"]), ["d2", "g1"]);
  assert.deepEqual(await countedBy(f1, shared, ["d2", "g1"]), ["d2", "g1"]);
});

test("a device that was read as ended stays ended when a later state takes the end back", async () => {
  const shared = await withFurtherPeople();
  const { company: shares, e1, d1, d2, forger } = shared;
  await forger.enroll(d2, d1);
  const ended = await d2.id();
  const enrollment = shares.enrollments.find((each) => each.device === ended);
  assert.ok(enrollment);
  enrollment.endedAt = forger.moment();
  await e1.match();
  enrollment.endedAt = null;

  assert.deepEqual(await e1.writesOf(shares), []);
  assert.ok(shares.wrappings.every(({ receiver }) => receiver !== ended));
});

async function whereD2HoldsAGrant() {
  const shared = await withFurtherPeople();
  await shared.forger.enroll(shared.d2, shared.d1);
  await shared.forger.grant(shared.d2, shared.d1);
  await shared.d1.match();
  return shared;
}

test("an enrollment, a grant and a wrapping by a device that was read as ended before count for nothing", async () => {
  const shared = await whereD2HoldsAGrant();
  const { company: shares, e1, d2, f1, g1, forger } = shared;
  await forger.enroll(f1, shared.d1);
  await e1.match();
  await endsTheDevice(d2);
  await e1.match();
  const generation = generationKind.of(shares.generations.length + 1);
  await forger.enroll(g1, d2);
  await forger.grant(f1, d2);
  forger.turn();
  await forger.wrap({ generation, key: newKeyOfACompany() }, e1, d2);

  await e1.match();

  assert.deepEqual(await countedBy(e1, shared, ["f1", "g1"]), ["f1"]);
  assert.equal((await e1.keys(shares))[String(plain(generation))], undefined);
  await forger.enroll(g1, f1);
  await e1.match();
  assert.deepEqual(await countedBy(e1, shared, ["g1"]), []);
});

test("a device that was away takes what a device signed and wrote before that one ended", async () => {
  const shared = await whereD2HoldsAGrant();
  const { company: shares, e1, d2, g1, forger } = shared;
  await forger.enroll(g1, d2);
  forger.turn();
  const key = newKeyOfACompany();
  await forger.wrap({ generation: generationKind.of(2), key }, e1, d2);
  await endsTheDevice(d2);

  await e1.match();

  assert.deepEqual(await countedBy(e1, shared, ["g1"]), ["g1"]);
  assert.equal((await e1.keys(shares))["2"], key);
});

test("an enrollment and a grant that were read before their signer ended go on counting in each later match", async () => {
  const shared = await whereD2HoldsAGrant();
  const { e1, d1, d2, f1, g1, forger } = shared;
  await forger.enroll(f1, d1);
  await forger.grant(f1, d2);
  await e1.match();
  await endsTheDevice(d2);
  await e1.match();
  await forger.enroll(g1, f1);

  for (const _ of ["first", "second", "third"]) {
    await e1.match();
    assert.deepEqual(await countedBy(e1, shared, ["f1", "g1"]), ["f1", "g1"]);
  }
});

test("what a device signs and writes while its person is no member counts for nothing", async () => {
  const shared = await withFurtherPeople();
  const { fake, company: shares, d1, e1, f1, g1, forger } = shared;
  setMember(fake, shares, { address: addresses.r, mayManage: false });
  await forger.enroll(f1, d1);
  const e2 = await furtherDeviceBeside(e1);
  await d1.match();
  leaves(fake, shares, addresses.q);
  shares.shown = (state) => ({
    ...state,
    devices: state.devices.map((each) => ({
      ...each,
      hasTheNewestKey: each.isMember,
    })),
  });
  await d1.match();
  const before = await d1.keys(shares);
  await forger.enroll(e2, e1);
  await forger.grant(f1, e1);
  await forger.enroll(g1, f1);
  forger.turn();
  const generation = generationKind.of(shares.generations.length);
  await forger.wrap({ generation, key: newKeyOfACompany() }, d1, e1);
  setMember(fake, shares, { address: addresses.r, mayManage: true });
  fake.next(`PUT /api/companies/${shares.id}/grants/*`, answeredWith(409));

  await d1.match();

  assert.equal(await d1.counts(shares, e2), false);
  assert.deepEqual(await countedBy(d1, shared, ["f1", "g1"]), ["f1"]);
  assert.deepEqual(
    (await d1.keys(shares))[String(plain(generation))],
    undefined,
  );
  assert.deepEqual(Object.keys(before), ["1"]);
});

test("what a device of a member signed before the member left counts after the member is back, and the member got no wrapping in between", async () => {
  const shared = await withFurtherPeople();
  const { fake, company: shares, d1, e1, forger } = shared;
  const e2 = await furtherDeviceBeside(e1);
  await forger.enroll(e2, e1);
  leaves(fake, shares, addresses.q);
  await d1.match();
  const ids = [await e1.id(), await e2.id()];
  assert.ok(
    shares.wrappings
      .filter(({ generation }) => plain(generation) === 2)
      .every(({ receiver }) => !ids.includes(receiver)),
  );
  setMember(fake, shares, { address: addresses.q, mayManage: false });

  await d1.match();

  assert.equal(await d1.counts(shares, e1), true);
  assert.equal(await d1.counts(shares, e2), true);
});

test("a device whose grant was read as ended signs no device of another person and gives no grant, and goes on signing for its own person and writing wrappings", async () => {
  const shared = await whereD2HoldsAGrant();
  const { company: shares, d1, d2, e1, f1, g1, forger } = shared;
  await forger.enroll(f1, d1);
  await e1.match();
  await forger.endGrantsOf(d2);
  await e1.match();
  const d3 = await furtherDeviceBeside(d1);
  await forger.enroll(g1, d2);
  await forger.grant(f1, d2);
  await forger.enroll(d3, d2);
  forger.turn();
  const key = newKeyOfACompany();
  await forger.wrap({ generation: generationKind.of(2), key }, e1, d2);

  await e1.match();

  assert.deepEqual(await countedBy(e1, shared, ["f1", "g1"]), ["f1"]);
  assert.equal(await e1.counts(shares, d3), true);
  assert.equal((await e1.keys(shares))["2"], key);
  await forger.enroll(g1, f1);
  await e1.match();
  assert.deepEqual(await countedBy(e1, shared, ["g1"]), []);
});

test("a device whose grant ended signs again for others after it got another grant", async () => {
  const shared = await whereD2HoldsAGrant();
  const { e1, d1, d2, g1, forger } = shared;
  await forger.endGrantsOf(d2);
  await e1.match();
  await forger.grant(d2, d1);
  await forger.enroll(g1, d2);

  await e1.match();

  assert.deepEqual(await countedBy(e1, shared, ["g1"]), ["g1"]);
});

test("a device whose grant was read as ended signed nothing for others by another grant that ended before it was read", async () => {
  const shared = await whereD2HoldsAGrant();
  const { e1, d1, d2, g1, forger } = shared;
  await forger.endGrantsOf(d2);
  await e1.match();
  await forger.grant(d2, d1);
  await forger.enroll(g1, d2);
  await forger.endGrantsOf(d2);

  await e1.match();

  assert.deepEqual(await countedBy(e1, shared, ["g1"]), []);
});

test("a device that is not the root and whose grant was read as ended gives itself no grant", async () => {
  const shared = await whereD2HoldsAGrant();
  const { e1, d2, g1, forger } = shared;
  await forger.endGrantsOf(d2);
  await e1.match();
  await forger.grant(d2, d2);
  await forger.enroll(g1, d2);

  await e1.match();

  assert.deepEqual(await countedBy(e1, shared, ["g1"]), []);
});

test("the root whose grant was read as ended signs no device of another person", async () => {
  const shared = await withFurtherPeople();
  const { e1, d1, g1, forger } = shared;
  await forger.endGrantsOf(d1);
  await e1.match();
  await forger.enroll(g1, d1);

  await e1.match();

  assert.deepEqual(await countedBy(e1, shared, ["d1", "g1"]), ["d1"]);
});

test("a device whose person may no longer manage, with a grant that did not end, signs no device of another person and gives no grant, and what it signed before stays", async () => {
  const shared = await whereD2HoldsAGrant();
  const { fake, company: shares, e1, d1, d2, f1, g1, forger } = shared;
  await forger.enroll(f1, d2);
  await e1.match();
  setMember(fake, shares, { address: addresses.p, mayManage: false });
  await e1.match();
  const d3 = await furtherDeviceBeside(d1);
  await forger.enroll(g1, d2);
  await forger.grant(f1, d2);
  await forger.enroll(d3, d2);

  await e1.match();

  assert.deepEqual(await countedBy(e1, shared, ["d2", "f1", "g1"]), [
    "d2",
    "f1",
  ]);
  assert.equal(await e1.counts(shares, d3), true);
  await forger.enroll(g1, f1);
  await e1.match();
  assert.deepEqual(await countedBy(e1, shared, ["g1"]), []);
});

test("a device whose person may manage again signs devices of other persons again", async () => {
  const shared = await whereD2HoldsAGrant();
  const { fake, company: shares, e1, d2, g1, forger } = shared;
  setMember(fake, shares, { address: addresses.p, mayManage: false });
  await e1.match();
  setMember(fake, shares, { address: addresses.p, mayManage: true });
  await forger.enroll(g1, d2);

  await e1.match();

  assert.deepEqual(await countedBy(e1, shared, ["g1"]), ["g1"]);
});

test("the pages of a device that waits and of the root show one fingerprint for it, which a computation outside the extension gives", async () => {
  const { fake, company: waited } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  const e1 = await firstDeviceAt(fake, addresses.q);
  await d1.match();
  await e1.match();
  await d1.match();

  const expected = fingerprintByNode(await e1.withKeys());
  assert.match(expected, /^(?:[0-9A-Z]{4}-){3}[0-9A-Z]{4}$/u);
  assert.equal((await e1.part(waited)).fingerprintOfThisDevice, expected);
  assert.deepEqual(
    (await d1.part(waited)).waiting.map(({ fingerprint }) => fingerprint),
    [expected],
  );
});

for (const key of ["encryptionPublicKey", "signaturePublicKey"] as const)
  test(`a ${key} that the server replaced gives another fingerprint on the page of the root`, async () => {
    const { fake, company: waited } = companyWithItsPeople();
    const d1 = await firstDeviceAt(fake, addresses.p);
    const e1 = await firstDeviceAt(fake, addresses.q);
    await d1.match();
    await e1.match();
    const id = await e1.id();
    const replaced = (await aDevice("p", "d"))[key];
    waited.shown = (state: StateOfTheFake) => ({
      ...state,
      devices: state.devices.map((each) =>
        each.device === id ? { ...each, [key]: replaced } : each,
      ),
    });

    await d1.match();

    const [row] = (await d1.part(waited)).waiting;
    assert.ok(row);
    assert.notEqual(
      row.fingerprint,
      (await e1.part(waited)).fingerprintOfThisDevice,
    );
    assert.equal(
      row.fingerprint,
      await fingerprintOf({ ...(await e1.withKeys()), [key]: replaced }),
    );
  });
