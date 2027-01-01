import assert from "node:assert/strict";
import { test } from "node:test";

import { firstGeneration } from "chrome-vault/src/company-statements";
import { oneAtATime } from "chrome-vault/src/match-turns";
import {
  answeredWith,
  linesOf,
  lost,
  lostAfterActing,
} from "chrome-vault/test/account-pages";
import {
  Forger,
  addresses,
  companyWithItsPeople,
  endsTheDevice,
  firstDeviceAt,
  furtherDeviceBeside,
  getsApproved,
  leaves,
  rootsOf,
  setMember,
  sharedCompany,
} from "chrome-vault/test/company-devices";
import type { MemberDevice } from "chrome-vault/test/company-devices";
import { keyUnwrappedByNode } from "chrome-vault/test/company-keys-by-node";
import {
  isSignedByNode,
  linesOfAGrant,
  linesOfAWrapping,
  linesOfAnEnrollment,
} from "chrome-vault/test/fake-companies";
import type {
  CompanyOfTheFake,
  StateOfTheFake,
} from "chrome-vault/test/fake-companies";
import type { Plan, ServerOfTheTests } from "chrome-vault/test/fake-server";
import { entryOf } from "chrome-vault/test/match-devices";
import { plain } from "code-checks/values/kind";

const lowerId = "00000000-0000-4000-8000-000000000001";
const higherId = "ffffffff-ffff-4fff-bfff-fffffffffff1";

const lineOfTheState = (company: CompanyOfTheFake) =>
  `GET /api/companies/${company.id}` as const;

const listOfTheCompanies = "GET /api/companies";

const rootRequestsOf = (fake: ServerOfTheTests, company: CompanyOfTheFake) =>
  fake.askedOf(rootsOf(company));

async function inTwoCompanies() {
  const { fake, company: second } = companyWithItsPeople(
    undefined,
    "가나상사",
    higherId,
  );
  const { company: first } = companyWithItsPeople(fake, undefined, lowerId);
  return { fake, first, second };
}

async function aMemberOfTwoCompanies() {
  const { fake, first, second } = await inTwoCompanies();
  const e1 = await firstDeviceAt(fake, addresses.q);
  return { fake, first, second, e1 };
}

test("the company matches follow the requests for the entries, one company after the other in the order of the identifiers, and the requests for the offered keys and for the words of the shops follow them", async () => {
  const { fake, first, second } = await inTwoCompanies();
  const d1 = await firstDeviceAt(fake, addresses.p);
  await d1.match();
  const e1 = await firstDeviceAt(fake, addresses.q);
  const enrollment = `devices/${await e1.id()}` as const;

  const lines = linesOf(await e1.asksIn(() => e1.match()));

  assert.deepEqual(lines, [
    "GET /api/entries",
    listOfTheCompanies,
    lineOfTheState(first),
    `PUT /api/companies/${first.id}/${enrollment}`,
    lineOfTheState(first),
    lineOfTheState(second),
    `PUT /api/companies/${second.id}/${enrollment}`,
    lineOfTheState(second),
    "GET /api/offered-keys",
    "GET /api/words-of-the-shops",
  ]);
});

test("a device of a person in no company asks for the list of the companies alone, in each match", async () => {
  const { fake } = companyWithItsPeople();
  const device = await firstDeviceAt(fake, addresses.s);
  const before = [...device.pages.storage.data.keys()];

  for (const entries of [
    [entryOf("one", "a")],
    [entryOf("another", "b"), entryOf("third", "c")],
    [],
  ]) {
    await device.hold(entries);
    assert.deepEqual(await device.linesOfTheCompanies(), [listOfTheCompanies]);
  }

  assert.deepEqual(
    [...device.pages.storage.data.keys()].filter(
      (name) => !before.includes(name),
    ),
    [
      `account-agreements/${device.file().id}`,
      `words-of-the-shops/${device.file().id}`,
    ],
  );
  assert.deepEqual(await device.parts(), []);
});

test("a match of the entries that stopped is followed by no company match", async () => {
  const { fake } = companyWithItsPeople();
  const e1 = await firstDeviceAt(fake, addresses.q);
  fake.next("GET /api/entries", answeredWith(503));

  assert.deepEqual(await e1.linesOfTheCompanies(), []);
});

test("a match whose entry the server does not take goes on with the companies", async () => {
  const { fake, company } = companyWithItsPeople();
  const e1 = await firstDeviceAt(fake, addresses.q);
  await e1.hold([entryOf("one", "a")]);
  fake.next("PUT /api/entries/*", answeredWith(400));

  assert.deepEqual(await e1.linesOfTheCompanies(), [
    listOfTheCompanies,
    lineOfTheState(company),
  ]);
});

test("a start during a company match begins no second run beside it, and gives one further run after it", async () => {
  const { fake, company } = companyWithItsPeople();
  const e1 = await firstDeviceAt(fake, addresses.q);
  const start = oneAtATime(() => e1.match());
  const held = e1.pages.holdAt(lineOfTheState(company));
  const readings = () => fake.askedOf("GET /api/entries").length;

  const run = start();
  await held.arrived;
  const further = [start(), start()];
  assert.equal(readings(), 1);
  held.release();
  await Promise.all([run, ...further]);

  assert.equal(readings(), 2);
});

for (const [name, plan] of [
  ["404", answeredWith(404)],
  ["418", answeredWith(418)],
  ["503", answeredWith(503)],
  [
    "a company without a name",
    answeredWith(200, { companies: [{ id: lowerId, mayManage: false }] }),
  ],
  ["no answer", lost],
] satisfies [string, Plan][])
  test(`a list of the companies answered with ${name} starts no company match and changes nothing that the device keeps`, async () => {
    const { fake, company, e1 } = await sharedCompany();
    const file = e1.file();
    const stored = e1.pages.textOfTheStorage();
    const kept = await e1.kept(company);
    const outcome = e1.outcome();
    fake.next(listOfTheCompanies, plan);

    assert.deepEqual(await e1.linesOfTheCompanies(), [listOfTheCompanies]);
    assert.equal(e1.file(), file);
    assert.equal(e1.pages.textOfTheStorage(), stored);
    assert.deepEqual(await e1.kept(company), kept);
    assert.deepEqual(e1.outcome(), outcome);
  });

const lockAfter = (device: MemberDevice, line: string) => {
  device.pages.afterARequest = async (request) => {
    if (`${request.method} ${new URL(request.url).pathname}` === line)
      device.isLocked = true;
  };
};

test("a vault that locks in a company match sends no further request and keeps nothing of the answer", async () => {
  const { first, e1 } = await aMemberOfTwoCompanies();
  lockAfter(e1, lineOfTheState(first));

  assert.deepEqual(await e1.linesOfTheCompanies(), [
    listOfTheCompanies,
    lineOfTheState(first),
  ]);
  assert.equal(await e1.kept(first), undefined);
});

for (const [name, plan] of [
  ["503", answeredWith(503)],
  ["no answer", lost],
] satisfies [string, Plan][])
  test(`a company match answered with ${name} is followed by no other one in that run, and the page says of both that they were not matched`, async () => {
    const { fake, first, second, e1 } = await aMemberOfTwoCompanies();
    fake.next(lineOfTheState(first), plan);

    assert.deepEqual(await e1.linesOfTheCompanies(), [
      listOfTheCompanies,
      lineOfTheState(first),
    ]);
    assert.equal(await e1.standing(first), "stopped");
    assert.equal(await e1.standing(second), "stopped");
  });

test("a company match that the server does not recognize marks the connection as ended and sends nothing further", async () => {
  const { fake, first, e1 } = await aMemberOfTwoCompanies();
  fake.next(
    lineOfTheState(first),
    answeredWith(401, {
      reason: "not-recognized",
      time: Math.floor(plain(fake.now()) / 1000),
    }),
  );

  assert.deepEqual(await e1.linesOfTheCompanies(), [
    listOfTheCompanies,
    lineOfTheState(first),
  ]);
  assert.equal((await e1.pages.held()).state.kind, "ended");
});

test("the requests of a company match are signed with the clock that the match moved, and each is sent once", async () => {
  const { fake, company, d1 } = await sharedCompany();
  await d1.match();
  const e2 = await firstDeviceAt(fake, addresses.r);
  setMember(fake, company, { address: addresses.r, mayManage: false });
  e2.pages.millisecondsAhead = 600_000;

  const asked = (await e2.asksIn(() => e2.match())).filter(({ path }) =>
    path.startsWith("/api/companies"),
  );

  assert.deepEqual(linesOf(asked), [
    listOfTheCompanies,
    lineOfTheState(company),
    `PUT /api/companies/${company.id}/devices/${await e2.id()}`,
    lineOfTheState(company),
  ]);
  assert.deepEqual(
    [...new Set(asked.map(({ headers }) => headers.get("vault-time")))],
    [String(Math.floor(plain(fake.now()) / 1000))],
  );
});

const withAKeyOf64Bytes = (state: StateOfTheFake) => ({
  ...state,
  devices: state.devices.map((each) => ({
    ...each,
    encryptionPublicKey: Buffer.alloc(64, 4).toString("base64url"),
  })),
});

for (const [name, fails] of [
  [
    "404",
    (fake, company) => fake.next(lineOfTheState(company), answeredWith(404)),
  ],
  [
    "418",
    (fake, company) => fake.next(lineOfTheState(company), answeredWith(418)),
  ],
  [
    "a public key of 64 bytes",
    (_, company) => {
      company.shown = withAKeyOf64Bytes;
    },
  ],
  [
    "one device named twice",
    (_, company) => {
      company.shown = (state) => ({
        ...state,
        devices: [...state.devices, ...state.devices],
      });
    },
  ],
] satisfies [
  string,
  (fake: ServerOfTheTests, company: CompanyOfTheFake) => void,
][])
  test(`a state of one company answered with ${name} leaves that company for the next match and goes on with the other`, async () => {
    const { fake, first, second } = await inTwoCompanies();
    const d1 = await firstDeviceAt(fake, addresses.p);
    await d1.match();
    const e1 = await firstDeviceAt(fake, addresses.q);
    fails(fake, first);

    assert.deepEqual(await e1.writesOf(first), []);
    assert.equal(await e1.standing(first), "stopped");
    assert.equal(await e1.root(second), await d1.id());
    assert.equal(await e1.standing(second), "waits");
  });

interface OccasionInTwoCompanies {
  fake: ServerOfTheTests;
  first: CompanyOfTheFake;
}

type Occasion = (shared: OccasionInTwoCompanies) => Promise<MemberDevice>;

async function aSignedMember({ fake, first }: OccasionInTwoCompanies) {
  const d1 = await firstDeviceAt(fake, addresses.p);
  const e1 = await firstDeviceAt(fake, addresses.q);
  await d1.match();
  await getsApproved(first, d1, e1);
  return e1;
}

const occasions = {
  root: ({ fake }) => firstDeviceAt(fake, addresses.p),
  enrollment: async ({ fake }) => {
    const d1 = await firstDeviceAt(fake, addresses.p);
    await d1.match();
    return firstDeviceAt(fake, addresses.q);
  },
  signature: async (shared) => {
    const e1 = await aSignedMember(shared);
    await furtherDeviceBeside(e1);
    return e1;
  },
  grant: async ({ fake, first }) => {
    setMember(fake, first, { address: addresses.q, mayManage: true });
    const d1 = await firstDeviceAt(fake, addresses.p);
    const e1 = await firstDeviceAt(fake, addresses.q);
    await d1.match();
    await e1.match();
    await d1.match();
    await d1.pressApprove(first, e1);
    return d1;
  },
  wrappings: async ({ fake, first }) => {
    const d1 = await firstDeviceAt(fake, addresses.p);
    const e1 = await firstDeviceAt(fake, addresses.q);
    await d1.match();
    await e1.match();
    await d1.match();
    await d1.pressApprove(first, e1);
    return d1;
  },
  generation: async (shared) => {
    const e1 = await aSignedMember(shared);
    leaves(shared.fake, shared.first, addresses.p);
    return e1;
  },
} satisfies Record<string, Occasion>;

const startOfTheLine = {
  root: "PUT roots/",
  enrollment: "PUT devices/",
  signature: "PUT devices/",
  grant: "PUT grants/",
  wrappings: "POST wrappings",
  generation: "POST generations",
} satisfies Record<keyof typeof occasions, string>;

const kindsOfARequest = [
  "root",
  "enrollment",
  "signature",
  "grant",
  "wrappings",
  "generation",
] as const;

const planned = (
  company: CompanyOfTheFake,
  kind: (typeof kindsOfARequest)[number],
) =>
  `${startOfTheLine[kind].replace(" ", ` /api/companies/${company.id}/`)}*` as const;

for (const [kind, plan, name] of [
  ...kindsOfARequest.map((each) => [each, answeredWith(418), "418"] as const),
  ["generation", answeredWith(201, {}), "a body that does not fit"] as const,
])
  test(`the request for the ${kind} of a company answered with ${name} is the last one for that company in that match, and the other company is matched`, async () => {
    const { fake, first, second } = await inTwoCompanies();
    const device = await occasions[kind]({ fake, first });
    fake.next(planned(first, kind), plan);

    const lines = await device.linesOfTheCompanies();

    const last = lines.indexOf(lineOfTheState(second)) - 1;
    assert.ok(
      lines[last]
        ?.replace(`/api/companies/${first.id}/`, "")
        .startsWith(startOfTheLine[kind]),
    );
    assert.ok(lines.slice(last + 1).every((line) => !line.includes(first.id)));
    assert.equal(await device.standing(first), "stopped");
  });

test("a match keeps the generation that it added when the reading after it fails, and the next match adds none", async () => {
  const { fake, company, d1 } = await sharedCompany();
  leaves(fake, company, addresses.q);
  d1.pages.afterARequest = async (request) => {
    if (!request.url.endsWith("/generations")) return;
    d1.pages.afterARequest = async () => undefined;
    fake.next(lineOfTheState(company), answeredWith(418));
  };

  assert.deepEqual(await d1.writesOf(company), ["POST generations"]);
  assert.equal(await d1.standing(company), "stopped");
  assert.deepEqual(Object.keys(await d1.keys(company)), ["1", "2"]);
  assert.deepEqual(await d1.writesOf(company), []);
  assert.equal(await d1.standing(company), "shares");
});

test("the first device of a person who may manage adds itself as the root, with three signatures of its own and a key of 32 bytes wrapped for itself", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);

  const writes = await d1.writesOf(company);

  const own = await d1.withKeys();
  const { keyPairs } = await d1.connected();
  const [enrollment] = company.enrollments;
  const [grant] = company.grants;
  const [wrapping] = company.wrappings;
  assert.ok(enrollment?.signature && grant && wrapping);
  assert.deepEqual(writes, [`PUT roots/${grant.id}`]);
  assert.deepEqual(JSON.parse(rootRequestsOf(fake, company)[0]?.text ?? ""), {
    signature: enrollment.signature,
    grant: { signature: grant.signature },
    wrapping: {
      wrappedKey: wrapping.wrappedKey,
      signature: wrapping.signature,
    },
  });
  const isSignedOver = (signature: string, lines: string[]) =>
    isSignedByNode(own.signaturePublicKey, signature, lines);
  const device = {
    person: own.person,
    device: {
      id: own.device,
      ...own,
      description: "",
      seal: "",
      createdAt: new Date(),
      endedAt: null,
    },
  };
  assert.ok(
    isSignedOver(
      enrollment.signature,
      linesOfAnEnrollment(company.id, device, own),
    ),
  );
  assert.ok(
    isSignedOver(
      grant.signature,
      linesOfAGrant({ company: company.id, id: grant.id }, device, own),
    ),
  );
  assert.ok(
    isSignedOver(
      wrapping.signature,
      linesOfAWrapping({ company: company.id, ...wrapping }, own, own),
    ),
  );
  const key = keyUnwrappedByNode(
    wrapping.wrappedKey,
    {
      company: company.id,
      generation: firstGeneration,
      ...(await d1.asParty()),
    },
    keyPairs.encryption,
  );
  assert.equal(key.length, 32);
  assert.deepEqual(await d1.keys(company), {
    "1": Buffer.from(key).toString("base64url"),
  });
  assert.equal(await d1.root(company), own.device);
  assert.equal(await d1.standing(company), "shares");
});

test("a device whose root was taken keeps itself as the root and the key of the generation 1 when the reading after it fails", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  d1.pages.afterARequest = async (request) => {
    if (!request.url.includes("/roots/")) return;
    d1.pages.afterARequest = async () => undefined;
    fake.next(lineOfTheState(company), answeredWith(418));
  };

  await d1.match();

  assert.equal(await d1.standing(company), "stopped");
  assert.equal(await d1.root(company), await d1.id());
  assert.deepEqual(Object.keys(await d1.keys(company)), ["1"]);
});

test("a device that becomes the root of two companies draws a key and an identifier of the grant for each", async () => {
  const { fake, first, second } = await inTwoCompanies();
  const d1 = await firstDeviceAt(fake, addresses.p);

  await d1.match();

  const ofTheFirst = await d1.keys(first);
  const ofTheSecond = await d1.keys(second);
  assert.ok(ofTheFirst["1"] && ofTheSecond["1"]);
  assert.notEqual(ofTheFirst["1"], ofTheSecond["1"]);
  assert.ok(first.grants[0] && second.grants[0]);
  assert.notEqual(first.grants[0].id, second.grants[0].id);
});

test("the second of two devices that ask to be the root at once keeps the first one as the root, waits, and holds no key", async () => {
  const { fake, company } = companyWithItsPeople();
  setMember(fake, company, { address: addresses.q, mayManage: true });
  const d1 = await firstDeviceAt(fake, addresses.p);
  const e1 = await firstDeviceAt(fake, addresses.q);
  const held = e1.pages.holdAt(rootsOf(company));

  const slower = e1.writesOf(company);
  await held.arrived;
  await d1.match();
  held.release();

  assert.deepEqual(
    (await slower).filter((line) => !line.startsWith("PUT roots/")),
    [`PUT devices/${await e1.id()}`],
  );
  assert.equal(await e1.root(company), await d1.id());
  assert.equal(await e1.standing(company), "waits");
  assert.deepEqual(await e1.keys(company), {});
});

test("a root whose answer was lost keeps itself as the root and takes the key from its own wrapping in the next match", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  fake.next(rootsOf(company), lostAfterActing);
  await d1.match();
  assert.equal(await d1.root(company), null);

  assert.deepEqual(await d1.writesOf(company), []);
  assert.equal(await d1.root(company), await d1.id());
  assert.equal(await d1.standing(company), "shares");
});

test("a root request that reached the server twice and is answered 200 makes the device the root in that same match, with one grant and one generation", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  d1.pages.sendTwiceAt(rootsOf(company));

  await d1.match();

  assert.equal(rootRequestsOf(fake, company).length, 2);
  assert.equal(await d1.root(company), await d1.id());
  assert.equal(await d1.standing(company), "shares");
  assert.equal(company.grants.length, 1);
  assert.equal(company.generations.length, 1);
});

test("the first device of a member enrolls itself once, without a signature, and waits", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  const e1 = await firstDeviceAt(fake, addresses.q);
  await d1.match();

  const line = `PUT devices/${await e1.id()}` as const;
  assert.deepEqual(await e1.writesOf(company), [line]);
  assert.deepEqual(await e1.writesOf(company), []);

  const [asked] = fake.askedOf(
    `PUT /api/companies/${company.id}/devices/${await e1.id()}`,
  );
  assert.equal(asked?.text, '{"signature":null}');
  assert.equal(await e1.standing(company), "waits");
});

test("a further device of a person does not enroll itself while another one stands, waiting or signed", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  const e1 = await firstDeviceAt(fake, addresses.q);
  const e2 = await furtherDeviceBeside(e1);
  await d1.match();
  await e1.match();

  assert.deepEqual(await e2.writesOf(company), []);
  assert.equal(await e2.standing(company), "not-enrolled");
  await d1.match();
  await d1.pressApprove(company, e1);
  assert.deepEqual(await e2.writesOf(company), []);
});

test("a further device enrolls itself after the one that waited ended", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  const e1 = await firstDeviceAt(fake, addresses.q);
  const e2 = await furtherDeviceBeside(e1);
  await d1.match();
  await e1.match();
  const { page, list } = await e2.list();
  const row = list.rows.find((each) => !each.isThisDevice);
  assert.ok(row);
  await page.endADevice(list, row);

  assert.deepEqual(await e2.writesOf(company), [
    `PUT devices/${await e2.id()}`,
  ]);
  assert.equal(await e2.standing(company), "waits");
});

test("a member before the admin reads the state alone, and enrolls after the admin became the root", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  const e1 = await firstDeviceAt(fake, addresses.q);

  assert.deepEqual(await e1.linesOfTheCompanies(), [
    listOfTheCompanies,
    lineOfTheState(company),
  ]);
  assert.equal(await e1.standing(company), "keeps-no-root");
  await d1.match();
  assert.deepEqual(await e1.writesOf(company), [
    `PUT devices/${await e1.id()}`,
  ]);
});

test("a device keeps the root that it sees first, with its two public keys", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  const e1 = await firstDeviceAt(fake, addresses.q);
  await d1.match();

  await e1.match();

  assert.deepEqual((await e1.kept(company))?.root, await d1.withKeys());
});

const withGrantsThatDoNotHold = (state: StateOfTheFake) => ({
  ...state,
  grants: state.grants.map((each) => ({
    ...each,
    signature: Buffer.alloc(64, 1).toString("base64url"),
  })),
});

for (const [name, change] of [
  [
    "a root whose signature of its own grant does not hold",
    withGrantsThatDoNotHold,
  ],
  ["a generation and no grant", (state) => ({ ...state, grants: [] })],
  [
    "a grant whose signature does not hold and no generation",
    (state) => ({ ...withGrantsThatDoNotHold(state), newest: null }),
  ],
] satisfies [string, (state: StateOfTheFake) => StateOfTheFake][])
  test(`a device that keeps no root and reads ${name} keeps none, takes no key and sends nothing`, async () => {
    const { fake, company } = companyWithItsPeople();
    setMember(fake, company, { address: addresses.q, mayManage: true });
    const d1 = await firstDeviceAt(fake, addresses.p);
    await d1.match();
    const f1 = await firstDeviceAt(fake, addresses.q);
    const forger = new Forger(fake, company);
    const key = (await d1.keys(company))["1"];
    assert.ok(key);
    await forger.wrap({ generation: firstGeneration, key }, f1, d1);
    company.shown = change;

    assert.deepEqual(await f1.writesOf(company), []);
    assert.equal(await f1.root(company), null);
    assert.deepEqual(await f1.keys(company), {});
    assert.equal(await f1.standing(company), "keeps-no-root");
  });

const anotherKey = Buffer.concat([
  Uint8Array.of(4),
  Buffer.alloc(64, 7),
]).toString("base64url");

test("a device refuses a state without the root that it keeps, and one with another key of that root, and goes on when the root is back", async () => {
  const { company, d1, e1 } = await sharedCompany();
  const root = await d1.id();
  const kept = await e1.kept(company);
  const file = e1.file();
  const withKeysOfTheRoot = (keys: object) => (state: StateOfTheFake) => ({
    ...state,
    devices: state.devices.map((each) =>
      each.device === root ? { ...each, ...keys } : each,
    ),
  });

  for (const shown of [
    (state: StateOfTheFake) => ({
      ...state,
      devices: state.devices.filter((each) => each.device !== root),
    }),
    withKeysOfTheRoot({ signaturePublicKey: anotherKey }),
    withKeysOfTheRoot({ encryptionPublicKey: anotherKey }),
  ]) {
    company.shown = shown;
    assert.deepEqual(await e1.writesOf(company), []);
    assert.equal(await e1.standing(company), "refuses-the-state");
    assert.deepEqual(await e1.kept(company), kept);
    assert.equal(e1.file(), file);
  }

  company.shown = (state) => state;
  await e1.match();
  assert.equal(await e1.standing(company), "shares");
});

test("a person who left a company and came back refuses a state with another root", async () => {
  const { fake, company, d1, e1 } = await sharedCompany();
  leaves(fake, company, addresses.q);
  await e1.match();
  assert.deepEqual(await e1.parts(), []);
  setMember(fake, company, { address: addresses.q, mayManage: false });
  setMember(fake, company, { address: addresses.r, mayManage: true });
  const f1 = await firstDeviceAt(fake, addresses.r);
  const forger = new Forger(fake, company);
  await forger.enroll(f1, f1);
  await forger.grant(f1, f1);
  const root = await d1.id();
  company.shown = (state) => ({
    ...state,
    devices: state.devices.filter((each) => each.device !== root),
  });

  await e1.match();

  assert.equal(await e1.standing(company), "refuses-the-state");
  assert.equal(await e1.root(company), root);
});

test("a connection that ended keeps the root and drops the keys", async () => {
  const { company, d1, e1 } = await sharedCompany();
  await endsTheDevice(e1);

  await e1.match();

  assert.equal((await e1.pages.held()).state.kind, "ended");
  assert.equal(await e1.root(company), await d1.id());
  assert.deepEqual(await e1.keys(company), {});
});

for (const kind of kindsOfARequest)
  test(`the request for the ${kind} of a company answered with 409 is followed by one reading of the state and no second one of its kind, in each match`, async () => {
    const { fake, first } = await inTwoCompanies();
    const device = await occasions[kind]({ fake, first });
    const before = await device.keys(first);

    for (const _ of ["first match", "second match"]) {
      fake.next(planned(first, kind), answeredWith(409));
      const again = new Array<boolean>();
      const lines = (
        await device.linesOfTheCompanies(async () => {
          again.push((await device.match()).again);
        })
      ).filter((line) => line.includes(first.id));
      const isOfTheKind = (line: string) =>
        line
          .replace(`/api/companies/${first.id}/`, "")
          .startsWith(startOfTheLine[kind]);
      assert.equal(lines.filter(isOfTheKind).length, 1);
      assert.equal(
        lines[lines.findIndex(isOfTheKind) + 1],
        lineOfTheState(first),
      );
      assert.deepEqual(again, [false]);
      assert.deepEqual(await device.keys(first), before);
    }
  });

test("the second of two devices that turn the key at once drops the key that it drew and takes that of the first", async () => {
  const { fake, company, d1, e1 } = await sharedCompany();
  setMember(fake, company, { address: addresses.r, mayManage: false });
  const third = await firstDeviceAt(fake, addresses.r);
  await getsApproved(company, d1, third);
  leaves(fake, company, addresses.r);
  const held = e1.pages.holdAt(`POST /api/companies/${company.id}/generations`);

  const slower = e1.writesOf(company);
  await held.arrived;
  await d1.match();
  held.release();
  await slower;

  assert.equal(company.generations.length, 2);
  assert.equal(
    fake.askedOf(`POST /api/companies/${company.id}/generations`).length,
    2,
  );
  assert.ok((await d1.keys(company))["2"]);
  assert.deepEqual(await e1.keys(company), await d1.keys(company));
});

test("a device refuses a newest generation that is older than one it saw, and none, and goes on when the newer one is back", async () => {
  const { fake, company, d1, e1 } = await sharedCompany();
  setMember(fake, company, { address: addresses.r, mayManage: false });
  const third = await firstDeviceAt(fake, addresses.r);
  await getsApproved(company, d1, third);
  leaves(fake, company, addresses.r);
  await d1.match();
  await e1.match();
  const e2 = await furtherDeviceBeside(e1);
  const kept = await e1.kept(company);
  const file = e1.file();
  const [first] = company.generations;
  assert.ok(first);

  for (const newest of [{ generation: 1, addedAt: first }, null]) {
    company.shown = (state) => ({ ...state, newest });
    assert.deepEqual(await e1.writesOf(company), []);
    assert.equal(await e1.standing(company), "stopped");
    assert.deepEqual(await e1.kept(company), kept);
    assert.equal(e1.file(), file);
  }

  company.shown = (state) => state;
  assert.deepEqual(await e1.writesOf(company), [
    `PUT devices/${await e2.id()}`,
    "POST wrappings",
  ]);
});
