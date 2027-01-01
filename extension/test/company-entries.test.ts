import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import { titleOfAChangeOn } from "chrome-vault/src/account-words";
import { firstGeneration } from "chrome-vault/src/company-statements";
import {
  bytesOfTheCiphertextOf,
  keyOfTheEntriesOfACompany,
  openedCiphertext,
} from "chrome-vault/src/entry-ciphertext";
import {
  generation as generationKind,
  version as versionKind,
} from "chrome-vault/src/kinds-of-numbers";
import { oneAtATime } from "chrome-vault/src/match-turns";
import { z } from "chrome-vault/src/schemas";
import type { Entry } from "chrome-vault/src/vault";
import { answeredWith, linesOf, lost } from "chrome-vault/test/account-pages";
import {
  addresses,
  endsTheDevice,
  firstDeviceAt,
  getsApproved,
  setMember,
  sharedCompany,
} from "chrome-vault/test/company-devices";
import {
  aThirdMemberIn,
  contentsOf,
  entryIn,
  forgeIn,
  inASecondCompany,
  keptIn,
  lastingIn,
  linesOfThePutsIn,
  linesOfTheReadsIn,
  openedIn,
  putThatDoesNotOpen,
  sharedWith,
  sharedWithAThird,
  signedDeviceBeside,
  thirdLeaves,
} from "chrome-vault/test/entries-in-a-company";
import { bytesAskedAs } from "chrome-vault/test/fake-server";
import {
  accountOf,
  entryOf,
  identifiersOf,
} from "chrome-vault/test/match-devices";
import { plain } from "code-checks/values/kind";

test("an entry of a company and one of the person stand in the one list of a file of the version 1, the first with the identifier of the company", async () => {
  const { company, e1, entries } = await sharedWith("GitHub");
  await e1.add(entryOf("of the person", "a"));

  const { format, version } = e1.file();

  assert.deepEqual({ format, version }, { format: "chrome-vault", version: 1 });
  assert.deepEqual(contentsOf(await e1.entries()), [
    { title: "GitHub", password: entries[0]?.password, company: company.id },
    { title: "of the person", password: "a", company: undefined },
  ]);
});

test("an entry whose ciphertext names another company belongs to the company that lists it", async () => {
  const { company, e1 } = await sharedCompany();
  const id = randomUUID();
  await forgeIn(company, e1, {
    id,
    version: versionKind.of(1),
    deleted: false,
    generation: firstGeneration,
    entry: { title: "GitHub", password: "a", company: randomUUID() },
  });

  await e1.match();

  assert.equal((await e1.entryOf(id)).company, company.id);
});

test("an entry of a company goes to that company alone and one of the person to the account alone, another member takes the first, and a further match of each reads no ciphertext and sends no entry", async () => {
  const { fake, company, d1, e1 } = await sharedCompany();
  const shared = entryIn(company, "GitHub", "a");
  const own = entryOf("of the person", "b");
  await d1.add(shared, own);

  const lines = linesOf(await d1.asksIn(() => d1.match()));

  assert.deepEqual(
    lines.filter((line) => line.startsWith("PUT ")),
    [
      `PUT /api/entries/${own.id}`,
      `PUT /api/companies/${company.id}/entries/${shared.id}`,
    ],
  );
  assert.equal(keptIn(company, shared.id).version, 1);
  await e1.match();
  assert.deepEqual(await e1.entries(), [shared]);
  for (const device of [d1, e1])
    assert.deepEqual(
      linesOf(await device.asksIn(() => device.match())).filter(
        (line) => line.startsWith("PUT ") || line.includes("?"),
      ),
      [],
    );
  assert.equal(fake.personOf(addresses.q).entries.size, 0);
});

test("an entry of a company that two members changed stays on both with the change that came first and with the other one under the name of its device", async () => {
  const { company, d1, e1, entries } = await sharedWith("GitHub");
  const [entry] = entries;
  assert.ok(entry);
  await e1.change(entry.id, { password: "of E1" });
  await e1.match();
  await d1.change(entry.id, { password: "of D1" });

  await d1.match();
  await e1.match();

  for (const device of [d1, e1])
    assert.deepEqual(contentsOf(await device.entries()), [
      { title: "GitHub", password: "of E1", company: company.id },
      {
        title: titleOfAChangeOn("GitHub", d1.pages.name),
        password: "of D1",
        company: company.id,
      },
    ]);
});

test("a deletion of an entry of a company reaches the other members, with a ciphertext that holds nothing of the entry", async () => {
  const { company, d1, e1, entries } = await sharedWith("GitHub");
  const id = entries[0]?.id ?? "";
  await e1.takeOut(id);

  await e1.match();
  await d1.match();

  assert.equal(keptIn(company, id).deleted, true);
  assert.equal(await openedIn(company, d1, id), "{}");
  assert.deepEqual(await d1.entries(), []);
});

test("a device that was just signed reads the 41 entries of a company in two requests, of 40 identifiers and of one", async () => {
  const { company, d1, e1 } = await sharedCompany();
  await d1.add(
    ...Array.from({ length: 41 }, (_, index) =>
      entryIn(company, `entry ${index}`, String(index)),
    ),
  );
  await d1.match();

  const reads = linesOfTheReadsIn(await e1.asksBelow(company));

  assert.deepEqual(
    reads.map((line) => line.split("id=").length - 1),
    [40, 1],
  );
  assert.equal((await e1.entries()).length, 41);
});

test("an entry of a company that one member deleted and another changed stays once, under a new identifier and in the company", async () => {
  const { company, d1, e1, entries } = await sharedWith("GitHub");
  const id = entries[0]?.id ?? "";
  await e1.takeOut(id);
  await e1.match();
  await d1.change(id, { password: "of D1" });

  await d1.match();
  await e1.match();

  const [stays] = lastingIn(company);
  assert.ok(stays);
  assert.equal(keptIn(company, id).deleted, true);
  assert.notEqual(stays, id);
  assert.equal(keptIn(company, stays).version, 1);
  for (const device of [d1, e1]) {
    assert.deepEqual(identifiersOf(await device.entries()), [stays]);
    assert.deepEqual(contentsOf(await device.entries()), [
      { title: "GitHub", password: "of D1", company: company.id },
    ]);
  }
});

test("equal entries that two members sent at once are joined under the lower identifier", async () => {
  const { company, d1, e1 } = await sharedCompany();
  const ofD1 = entryIn(company, "GitHub", "a");
  const ofE1 = { ...ofD1, id: randomUUID() };
  await d1.add(ofD1);
  await e1.add(ofE1);
  const held = e1.pages.holdAt(
    `PUT /api/companies/${company.id}/entries/${ofE1.id}`,
  );
  const slower = e1.match();
  await held.arrived;
  await d1.match();
  held.release();
  await slower;

  for (const device of [d1, e1, d1, e1]) await device.match();

  const [lower = ""] = [ofD1.id, ofE1.id].toSorted();
  assert.deepEqual(lastingIn(company), [lower]);
  assert.equal(company.entries.size, 2);
  for (const device of [d1, e1])
    assert.deepEqual(identifiersOf(await device.entries()), [lower]);
});

test("an entry of a company over the size and one whose later version does not open are not sent, stay as they were and are counted on the page", async () => {
  const { company, e1, entries } = await sharedWith("GitHub", "GitLab");
  const id = entries[0]?.id ?? "";
  const large = { ...entryIn(company, "large", "a"), notes: "" };
  const missing = 65_537 - bytesOfTheCiphertextOf(large);
  await e1.add({ ...large, notes: "0".repeat(missing) });
  putThatDoesNotOpen(company, {
    id,
    version: versionKind.of(2),
    deleted: false,
    generation: firstGeneration,
  });
  const before = await e1.entries();

  assert.deepEqual(linesOfThePutsIn(await e1.asksBelow(company)), []);

  assert.deepEqual(await e1.entries(), before);
  assert.deepEqual((await e1.told(company)).entries, {
    kept: 2,
    overTheSize: 1,
    notRead: 1,
  });
});

test("an entry of each of two companies goes to its own company alone, and so does a deletion", async () => {
  const { fake, company, d1, e1 } = await sharedCompany();
  const second = await inASecondCompany(fake, d1, e1);
  const one = entryIn(company, "GitHub", "a");
  const other = entryIn(second, "GitLab", "b");
  await e1.add(one, other);
  const puts = async () =>
    linesOf(await e1.asksIn(() => e1.match())).filter((line) =>
      line.startsWith("PUT "),
    );
  const ofTheFirst = `PUT /api/companies/${company.id}/entries/${one.id}`;

  assert.deepEqual(
    (await puts()).toSorted(),
    [
      ofTheFirst,
      `PUT /api/companies/${second.id}/entries/${other.id}`,
    ].toSorted(),
  );
  await e1.takeOut(one.id);
  assert.deepEqual(await puts(), [ofTheFirst]);
  assert.deepEqual(await puts(), []);
  assert.equal(keptIn(second, other.id).deleted, false);
  assert.equal(fake.personOf(addresses.q).entries.size, 0);
});

test("a match in a shared company with nothing new asks for seven lists, once each, and writes nothing", async () => {
  const { company, e1 } = await sharedWith("GitHub");
  const { writes } = e1;

  assert.deepEqual(linesOf(await e1.asksIn(() => e1.match())), [
    "GET /api/entries",
    "GET /api/companies",
    `GET /api/companies/${company.id}`,
    "GET /api/devices",
    `GET /api/companies/${company.id}/entries`,
    "GET /api/offered-keys",
    "GET /api/words-of-the-shops",
  ]);
  assert.equal(e1.writes, writes);
});

test("a device that waits for the wrapping of the newest key asks for no entry of the company and keeps a change until it got the key", async () => {
  const { fake, company, d1, e1, entries } = await sharedWithAThird("GitHub");
  const id = entries[0]?.id ?? "";
  thirdLeaves(fake, company);
  await d1.match();
  const own = await e1.id();
  const wrappings = company.wrappings.splice(0);
  company.wrappings.push(
    ...wrappings.filter(
      ({ generation, receiver }) => plain(generation) === 1 || receiver !== own,
    ),
  );
  await e1.change(id, { password: "of E1" });

  const lines = await e1.asksBelow(company);

  assert.ok(lines.every((line) => !line.includes("entries")));
  assert.equal((await e1.told(company)).standing.kind, "holds-no-key");
  assert.equal((await e1.entryOf(id)).password, "of E1");
  await d1.match();
  const [sent, ...further] = linesOfThePutsIn(await e1.asksBelow(company));
  assert.ok(sent);
  assert.deepEqual(further, []);
  assert.match(
    await openedIn(company, e1, sent.replace("PUT entries/", "")),
    /"password":"of E1"/u,
  );
});

const bodyOfAnEntry = z.strictObject({
  version: z.unknown().refine(versionKind.is),
  deleted: z.boolean(),
  generation: z.unknown().refine(generationKind.is),
  ciphertext: z.string(),
});

test("each ciphertext of an entry of a company, a deletion too, names the newest generation, begins with its own vector and opens outside the extension to the entry without its identifier and its company", async () => {
  const { fake, company, d1, entries } = await sharedWithAThird("deleted");
  thirdLeaves(fake, company);
  await d1.match();
  const added = ["GitHub", "GitLab"].map((title) => ({
    ...entryIn(company, title, "a"),
    unknownToTheExtension: { of: title },
  }));
  const gone = entries[0]?.id ?? "";
  await d1.add(...added);
  await d1.takeOut(gone);

  const puts = (await d1.asksIn(() => d1.match())).filter(
    ({ method, path }) => method === "PUT" && path.includes("/entries/"),
  );

  const bodies = puts.map(({ text }) => bodyOfAnEntry.parse(JSON.parse(text)));
  assert.deepEqual(
    bodies.map(({ generation }) => generation),
    [2, 2, 2],
  );
  assert.equal(
    new Set(
      bodies.map(({ ciphertext }) =>
        Buffer.from(bytesAskedAs(ciphertext).slice(1, 13)).toString("hex"),
      ),
    ).size,
    3,
  );
  for (const { id, company: _, ...rest } of added)
    assert.deepEqual(JSON.parse(await openedIn(company, d1, id)), rest);
  assert.equal(await openedIn(company, d1, gone), "{}");
});

test("a ciphertext of an entry of a company opens under no other company, generation, identifier, version or mark of deletion", async () => {
  const { company, d1, entries } = await sharedWith("GitHub");
  const id = entries[0]?.id ?? "";
  const { ciphertext, version, deleted } = keptIn(company, id);
  const key = (await d1.keys(company))["1"] ?? "";
  const place = { company: company.id, generation: firstGeneration };
  const at = { id, version, deleted };
  const opened = async (generation: typeof place, listed: typeof at) =>
    (
      await openedCiphertext(
        await keyOfTheEntriesOfACompany(generation, key),
        listed,
        bytesAskedAs(ciphertext),
      )
    ).kind;

  assert.equal(await opened(place, at), "entry");
  assert.deepEqual(
    [
      await opened({ ...place, company: randomUUID() }, at),
      await opened({ ...place, generation: generationKind.of(2) }, at),
      await opened(place, { ...at, id: randomUUID() }),
      await opened(place, { ...at, version: versionKind.of(2) }),
      await opened(place, { ...at, deleted: true }),
    ],
    Array.from({ length: 5 }, () => "not-read"),
  );
});

test("a device without the key of an older generation takes an entry once another device wrote it again", async () => {
  const { fake, company, d1, e1, entries } = await sharedWithAThird("GitHub");
  const id = entries[0]?.id ?? "";
  thirdLeaves(fake, company);
  fake.next(`GET /api/companies/${company.id}/entries`, answeredWith(418));
  await d1.match();
  setMember(fake, company, { address: addresses.s, mayManage: false });
  const g1 = await firstDeviceAt(fake, addresses.s);
  await g1.match();
  fake.next(`GET /api/companies/${company.id}/entries`, answeredWith(418));
  await d1.match();
  await d1.pressApprove(company, g1);
  fake.next(`GET /api/companies/${company.id}/entries`, answeredWith(418));
  await d1.match();

  assert.deepEqual(linesOfThePutsIn(await g1.asksBelow(company)), []);
  assert.deepEqual(await g1.entries(), []);
  assert.deepEqual(Object.keys(await g1.keys(company)), ["2"]);
  await d1.match();
  await g1.match();

  assert.deepEqual(identifiersOf(await g1.entries()), [id]);
  await e1.match();
});

test("an entry that meets a turn is decided again in one further run, under the new generation, and each entry is sent once more alone when it was not taken", async () => {
  const { fake, company, d1, e1 } = await sharedWithAThird();
  const added = ["1", "2", "3"].map((title) => entryIn(company, title, "a"));
  await d1.add(...added);
  let sent = 0;
  d1.pages.afterARequest = async (request) => {
    if (request.method !== "PUT") return;
    sent += 1;
    if (sent !== 1) return;
    thirdLeaves(fake, company);
    await e1.match();
  };

  const runs = new Array<boolean>();
  const start = oneAtATime(async () => {
    const run = await d1.match();
    runs.push(run.again);
    return run;
  });
  const own = await d1.id();
  const puts = (await d1.asksIn(start)).filter(
    ({ method, headers }) =>
      method === "PUT" && headers.get("vault-device") === own,
  );

  assert.deepEqual(runs, [true, false]);
  const generations = puts.map(({ text }) =>
    bodyOfAnEntry.parse(JSON.parse(text)),
  );
  assert.deepEqual(
    generations.map(({ version, generation }) => [version, generation]),
    [
      [1, 1],
      [1, 1],
      [1, 1],
      [1, 2],
      [1, 2],
    ],
  );
  assert.deepEqual(
    added.map(({ id }) => keptIn(company, id).generation),
    [2, 2, 2],
  );
});

test("an entry of which the company got another version meanwhile keeps the change of the device until the further run, and the other entry goes on", async () => {
  const { fake, company, d1, e1, entries } = await sharedWith("GitHub");
  const id = entries[0]?.id ?? "";
  const added = entryIn(company, "new", "b");
  await d1.change(id, { password: "of D1" });
  await d1.add(added);
  await e1.change(id, { password: "of E1" });
  const held = d1.pages.holdAt(
    `PUT /api/companies/${company.id}/entries/${id}`,
  );
  const running = d1.match();
  await held.arrived;
  await e1.match();
  held.release();

  assert.equal((await running).again, true);
  assert.equal((await d1.entryOf(id)).password, "of D1");
  assert.equal(keptIn(company, added.id).version, 1);
  assert.equal((await d1.match()).again, false);

  assert.deepEqual(contentsOf(await d1.entries()), [
    { title: "GitHub", password: "of E1", company: company.id },
    {
      title: titleOfAChangeOn("GitHub", d1.pages.name),
      password: "of D1",
      company: company.id,
    },
    { title: "new", password: "b", company: company.id },
  ]);
  assert.equal(accountOf(fake).size, 0);
});

for (const [name, stop] of [
  [
    "after the vault locked",
    ({ e1 }) => {
      e1.pages.afterARequest = async (request) => {
        if (new URL(request.url).search !== "") e1.isLocked = true;
      };
    },
  ],
  [
    "whose read was answered 503",
    ({ fake, line }) => fake.next(line, answeredWith(503)),
  ],
  ["whose read got no answer", ({ fake, line }) => fake.next(line, lost)],
] satisfies [
  string,
  (shared: {
    fake: Awaited<ReturnType<typeof sharedCompany>>["fake"];
    e1: Awaited<ReturnType<typeof sharedCompany>>["e1"];
    line: string;
  }) => void,
][])
  test(`a new entry of a company ${name} is not written into the file`, async () => {
    const { fake, company, d1, e1 } = await sharedCompany();
    await d1.add(entryIn(company, "GitHub", "a"));
    await d1.match();
    const { writes } = e1;
    const line = `GET /api/companies/${company.id}/entries?*` as const;
    stop({ fake, e1, line });

    const lines = await e1.asksBelow(company);

    assert.equal(linesOfTheReadsIn(lines).length, 1);
    assert.equal(e1.writes, writes);
    assert.deepEqual(await e1.entries(), []);
  });

test("an entry that the person adds while a company match runs stays in the file, and the next match has both", async () => {
  const { company, d1, e1 } = await sharedCompany();
  const ofD1 = entryIn(company, "GitHub", "a");
  const added = entryOf("added", "b");
  await d1.add(ofD1);
  await d1.match();
  e1.pages.beforeARequest = async (request) => {
    if (new URL(request.url).search === "") return;
    e1.pages.beforeARequest = async () => undefined;
    await e1.add(added);
  };

  await e1.match();
  assert.ok((await e1.entries()).some(({ id }) => id === added.id));
  await e1.match();

  assert.deepEqual(
    identifiersOf(await e1.entries()),
    identifiersOf([ofD1, added]),
  );
});

test("an entry of a company that the person changes while the match reads it is taken in by the next match, after a turn too", async () => {
  const { fake, company, d1, e1, entries } = await sharedWithAThird("GitHub");
  const id = entries[0]?.id ?? "";
  await d1.change(id, { password: "of D1" });
  await d1.match();
  thirdLeaves(fake, company);
  fake.next(`GET /api/companies/${company.id}/entries`, answeredWith(418));
  await d1.match();
  e1.pages.beforeARequest = async (request) => {
    if (new URL(request.url).search === "") return;
    e1.pages.beforeARequest = async () => undefined;
    await e1.change(id, { password: "of E1" });
  };

  await e1.match();
  assert.equal((await e1.entryOf(id)).password, "of E1");
  await e1.match();

  assert.deepEqual(
    (await e1.entries()).map(({ password }) => password).toSorted(),
    ["of D1", "of E1"],
  );
});

for (const [name, request, plan] of [
  ["list of the entries answered with 418", "", answeredWith(418)],
  ["list of the entries that does not fit", "", answeredWith(200, {})],
  ["read of the ciphertexts answered with 418", "?*", answeredWith(418)],
  ["read of the ciphertexts that does not fit", "?*", answeredWith(200, {})],
] as const)
  test(`a ${name} ends the match of that company, and the other company is matched`, async () => {
    const { fake, company, d1, e1 } = await sharedCompany();
    const second = await inASecondCompany(fake, d1, e1);
    await d1.add(entryIn(company, "1", "a"), entryIn(second, "2", "b"));
    await d1.match();
    await e1.add(entryIn(company, "3", "c"));
    fake.next(`GET /api/companies/${company.id}/entries${request}`, plan);

    const lines = await e1.linesOfTheCompanies();

    const last = lines.findLastIndex((line) => line.includes(company.id));
    assert.ok(lines[last]?.includes(`/entries${request.slice(0, 1)}`));
    assert.equal(await e1.standing(company), "stopped");
    assert.equal(await e1.standing(second), "shares");
    assert.ok((await e1.entries()).some(({ title }) => title === "2"));
  });

test("a device keeps the generation that it added when the list of the entries after it fails, and the next match writes the entries again under it", async () => {
  const { fake, company, d1, entries } = await sharedWithAThird("GitHub");
  thirdLeaves(fake, company);
  fake.next(`GET /api/companies/${company.id}/entries`, answeredWith(418));
  assert.deepEqual(await d1.writesOf(company), ["POST generations"]);

  assert.deepEqual(await d1.writesOf(company), [
    `PUT entries/${entries[0]?.id}`,
  ]);
  assert.equal(keptIn(company, entries[0]?.id ?? "").generation, 2);
});

test("a device that refuses the newest generation sends no entry until a state names the newer one again", async () => {
  const { fake, company, d1, e1 } = await sharedWithAThird("GitHub", "GitLab");
  thirdLeaves(fake, company);
  await d1.match();
  await e1.match();
  await signedDeviceBeside(e1);
  const [one = ""] = lastingIn(company);
  await d1.change(one, { password: "later" });
  await d1.match();
  const added = entryIn(company, "added", "a");
  await e1.add(added);
  const file = e1.file();
  const [first] = company.generations;
  assert.ok(first);

  for (const newest of [{ generation: 1, addedAt: first }, null]) {
    company.shown = (state) => ({ ...state, newest });
    assert.deepEqual(await e1.asksBelow(company), []);
    assert.equal(e1.file(), file);
  }
  company.shown = (state) => state;

  assert.deepEqual(linesOfThePutsIn(await e1.asksBelow(company)), [
    `PUT entries/${added.id}`,
  ]);
});

test("a write of an entry of a company answered with 400 lets the other entries go on, and the page says that the match stopped", async () => {
  const { fake, company, e1 } = await sharedCompany();
  const [one, other] = [entryIn(company, "1", "a"), entryIn(company, "2", "b")];
  await e1.add(one, other);
  fake.next(
    `PUT /api/companies/${company.id}/entries/${one.id}`,
    answeredWith(400),
  );

  await e1.match();

  assert.deepEqual(lastingIn(company), [other.id]);
  assert.equal(await e1.standing(company), "stopped");
});

test("a change before the turn of a new root that was not accepted is sent, and one after it stays on the device", async () => {
  const { fake, company, d1, e1, entries } = await sharedWith("GitHub");
  const id = entries[0]?.id ?? "";
  const f1 = await aThirdMemberIn(fake, company, d1);
  setMember(fake, company, { address: addresses.r, mayManage: true });
  await endsTheDevice(d1);
  fake.next(`POST /api/companies/${company.id}/generations`, answeredWith(503));
  await f1.match();
  await f1.pressApproveOnThisDevice(company);
  await e1.change(id, { password: "before" });

  assert.deepEqual(await e1.writesOf(company), [`PUT entries/${id}`]);
  await f1.match();
  assert.equal(company.generations.length, 2);
  await e1.change(id, { password: "after" });
  assert.deepEqual(await e1.writesOf(company), []);
  assert.equal((await e1.entryOf(id)).password, "after");
});

test("no request and no storage of a company match holds a field of an entry in clear, in base64 or in base64url, and each entry is sent under the identifiers of the company and its own with four fields alone", async () => {
  const { fake, company, d1 } = await sharedWithAThird();
  const known = {
    title: "title that is known",
    url: "https://known.example.com",
    username: "user that is known",
    password: "password that is known",
    notes: "note that is known",
    environment: "environment that is known",
    level: "asked",
    createdAt: "2026-12-03T01:02:03.004Z",
    updatedAt: "2026-12-04T05:06:07.008Z",
    passwordToChangeSince: "2026-12-05T09:10:11.012Z",
  } as const;
  const login = { ...known, id: randomUUID(), company: company.id };
  const key = {
    ...login,
    id: randomUUID(),
    kind: "key",
    scheme: "bearer",
  } satisfies Entry;
  await d1.add(login, key);
  const asked = await d1.asksIn(async () => {
    await d1.match();
    thirdLeaves(fake, company);
    await d1.match();
  });

  const texts = [
    ...asked.map(({ path, text }) => `${decodeURIComponent(path)}\n${text}`),
    d1.pages.textOfTheStorage(),
    JSON.stringify([...d1.session.data]),
  ].join("\n");
  for (const value of Object.values(known))
    for (const encoding of ["utf8", "base64", "base64url"] as const)
      assert.equal(
        texts.includes(
          Buffer.from(value).toString(encoding).replace(/=+$/u, ""),
        ),
        false,
      );
  const puts = asked.filter(({ path }) => path.includes("/entries/"));
  assert.equal(puts.length, 4);
  assert.deepEqual(
    new Set(puts.map(({ path }) => path)),
    new Set(
      [login, key].map(
        ({ id }) => `/api/companies/${company.id}/entries/${id}` as const,
      ),
    ),
  );
  for (const { text } of puts)
    assert.ok(bodyOfAnEntry.safeParse(JSON.parse(text)).success);
});

test("a device that got its first key takes the entries of a company in the match that gives it the key", async () => {
  const { fake, company, d1 } = await sharedWith("GitHub");
  setMember(fake, company, { address: addresses.s, mayManage: false });
  const g1 = await firstDeviceAt(fake, addresses.s);
  await getsApproved(company, d1, g1);

  assert.equal((await g1.entries()).length, 1);
  assert.equal(fake.personOf(addresses.s).entries.size, 0);
});
