import assert from "node:assert/strict";
import { test } from "node:test";

import type { ReasonOfAFailure } from "chrome-vault/src/fields-of-a-key-change";
import { isOverTheSize } from "chrome-vault/src/match-plan";
import type { Entry } from "chrome-vault/src/vault";
import { answeredWith } from "chrome-vault/test/account-pages";
import {
  agoFromTheStart,
  oneDay,
  oneHour,
  startOfTheTests,
  timeAgo,
} from "chrome-vault/test/changing-devices";
import {
  KeyChangesOfADevice,
  issuerOfKAndM,
  keyThatIsDue,
  makerOfTheTests,
  oneDeviceWithKeys,
  twoDevicesWithKeys,
} from "chrome-vault/test/changing-keys";
import { sharedCompany } from "chrome-vault/test/company-devices";
import { saveInThePopupOf } from "chrome-vault/test/entries-in-a-company";
import {
  lineOfThePutOf,
  openedOnTheAccount,
} from "chrome-vault/test/match-devices";
import { shopsOfTheTests } from "chrome-vault/test/recipes-of-the-tests";
import { anotherAccount, statusAlone } from "chrome-vault/test/test-issuer";
import type { TestIssuer } from "chrome-vault/test/test-issuer";
import { milliseconds } from "code-checks/values/time";

const timeOfTheStart = new Date(startOfTheTests).toISOString();
const oneMinute = 60_000;

const makings = (issuer: TestIssuer) => issuer.linesOf("POST /keys").length;

const withNothingLeft = {
  password: "old-key-1",
  being: null,
  failure: null,
  listed: new Array<string>(),
};

const failedOnce = (why?: ReasonOfAFailure) => ({
  ...withNothingLeft,
  failure: {
    at: timeOfTheStart,
    count: 1,
    ...(why !== undefined && { why }),
  },
});

test("a change makes the new key the present one, keeps the replaced one for seven days and leaves every other field", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const kept = {
    id,
    environment: "development",
    level: "asked",
    notes: "for the reports",
  } satisfies Partial<Entry>;
  const k = keyThatIsDue({
    ...kept,
    changeFailure: { at: agoFromTheStart(timeAgo.of(2 * oneDay)), count: 3 },
    passwordToChangeSince: agoFromTheStart(timeAgo.of(2 * oneDay)),
  });
  const { changes, changesOfD2, d1, d2, issuer } = await twoDevicesWithKeys(
    k,
    makerOfTheTests(),
  );

  await changes.alarm();

  const changed = await d1.entryOf(id);
  assert.deepEqual(changed, {
    ...keyThatIsDue(kept),
    password: "new-key-1",
    passwordChangedAt: timeOfTheStart,
    updatedAt: timeOfTheStart,
    keysAtTheIssuer: [
      { issuer: "test-issuer", password: "new-key-1", id: "id-of-new-key-1" },
      {
        issuer: "test-issuer",
        password: "old-key-1",
        until: new Date(startOfTheTests + 7 * oneDay).toISOString(),
      },
    ],
  });
  assert.deepEqual(
    issuer.asked.map(({ line, value }) => [line, value]),
    [
      ["GET /about", "old-key-1"],
      ["GET /about", "maker-key-1"],
      ["POST /keys", "maker-key-1"],
      ["GET /about", "new-key-1"],
    ],
  );
  await changesOfD2.match();
  assert.deepEqual(await d2.entryOf(id), changed);
});

test("the account holds the name at the request for the new key, and the new value beside the present one at the first try", async () => {
  const k = keyThatIsDue();
  const { changes, d1, fake, issuer } = await twoDevicesWithKeys(
    k,
    makerOfTheTests(),
  );
  const inTheAccount = new Array<string>();
  const reads = async () => {
    const key = await d1.pages.keyOfTheAccount();
    inTheAccount.push(openedOnTheAccount(fake, key, k.id));
    return undefined;
  };
  issuer.at("POST /keys", reads);
  issuer.at("GET /about", reads, "new-key-1");

  await changes.alarm();

  const [name] = issuer.names();
  const being = `"keyBeingMade":{"issuer":"test-issuer","name":"${name}","since":"${timeOfTheStart}"`;
  assert.equal(inTheAccount.length, 2);
  assert.ok(inTheAccount[0]?.includes(`${being}}`));
  assert.ok(
    inTheAccount[1]?.includes(
      `${being},"id":"id-of-new-key-1","password":"new-key-1"}`,
    ),
  );
  for (const text of inTheAccount)
    assert.ok(text.includes('"password":"old-key-1"'));
});

test("the name of a new key holds the date in UTC and eight bytes of the random source, and nothing of the entry", async (t) => {
  const drawn = new Array<string>();
  const { crypto } = globalThis;
  const drawsFrom = crypto.getRandomValues.bind(crypto);
  t.mock.method(crypto, "getRandomValues", (bytes: Uint8Array<ArrayBuffer>) => {
    const filled = drawsFrom(bytes);
    if (filled.length === 8) drawn.push(Buffer.from(filled).toString("hex"));
    return filled;
  });
  const zone = process.env["TZ"];
  process.env["TZ"] = "Asia/Seoul";
  t.after(() => {
    if (zone === undefined) delete process.env["TZ"];
    else process.env["TZ"] = zone;
  });
  const { changes, fake, issuer } = await oneDeviceWithKeys(
    keyThatIsDue(),
    keyThatIsDue({ title: "운영 DB", password: "old-key-2" }),
    makerOfTheTests(),
  );
  issuer.takes("old-key-2");
  fake.advance(
    milliseconds.of(Date.parse("2026-12-26T23:00:00Z") - startOfTheTests),
  );

  await changes.alarm();

  assert.equal(new Set(drawn).size, 2);
  assert.deepEqual(
    issuer.names(),
    drawn.map((digits) => `vault-20261226-${digits}`),
  );
});

test("the first maker that the issuer takes and that is of the account of the key makes the new one", async () => {
  const k = keyThatIsDue();
  const { changes, device, issuer } = await oneDeviceWithKeys(
    makerOfTheTests({ password: "maker-that-is-refused" }),
    makerOfTheTests({ password: "maker-of-another" }),
    makerOfTheTests(),
    makerOfTheTests({ password: "maker-key-2" }),
    k,
  );
  issuer.takes("maker-of-another", anotherAccount);
  issuer.takes("maker-key-2");

  await changes.alarm();

  assert.deepEqual(
    issuer.linesOf("POST /keys").map(({ value }) => value),
    ["maker-key-1"],
  );
  assert.equal((await device.entryOf(k.id)).password, "new-key-1");
});

const failures = {
  "whose one maker is of another account": {
    why: "no-maker",
    arrange: (issuer) => {
      issuer.refuses("maker-key-1");
      issuer.takes("maker-key-1", anotherAccount);
    },
  },
  "whose one maker the issuer refuses": {
    why: "no-maker",
    arrange: (issuer) => issuer.refuses("maker-key-1"),
  },
  "whose maker may not make a key": {
    why: "no-maker",
    arrange: (issuer) => issuer.at("POST /keys", statusAlone(403)),
  },
  "that the issuer refuses": {
    why: "key-refused",
    arrange: (issuer) => issuer.refuses("old-key-1"),
  },
  "about whose maker the issuer gives no answer": {
    arrange: (issuer) =>
      issuer.at("GET /about", statusAlone(503), "maker-key-1"),
  },
  "about whose value the issuer answers in another form": {
    arrange: (issuer) =>
      issuer.at("GET /about", async () => new Response("ok"), "old-key-1"),
  },
  "about whose value the issuer answers with a redirect": {
    arrange: (issuer) => issuer.at("GET /about", statusAlone(302), "old-key-1"),
  },
  "whose new key the issuer refuses to make": {
    arrange: (issuer) => issuer.at("POST /keys", statusAlone(422)),
  },
} satisfies Record<
  string,
  { why?: ReasonOfAFailure; arrange: (issuer: TestIssuer) => void }
>;

for (const [what, { arrange, ...rest }] of Object.entries(failures))
  test(`the change of a key ${what} fails with its reason and makes no key`, async () => {
    const k = keyThatIsDue();
    const { changes, issuer } = await oneDeviceWithKeys(k, makerOfTheTests());
    arrange(issuer);

    await changes.alarm();

    assert.equal(
      issuer.keys.some(({ value }) => value === "new-key-1"),
      false,
    );
    assert.deepEqual(
      await changes.stands(k.id),
      failedOnce("why" in rest ? rest.why : undefined),
    );
  });

const answersToTheName = {
  503: withNothingLeft,
  400: failedOnce(),
} as const;

for (const [status, stands] of Object.entries(answersToTheName))
  test(`a change whose name the server answers with ${status} asks for no key and takes the name out`, async () => {
    const k = keyThatIsDue();
    const { changes, fake, issuer } = await oneDeviceWithKeys(
      k,
      makerOfTheTests(),
    );
    fake.next(lineOfThePutOf(k.id), answeredWith(status === "400" ? 400 : 503));

    await changes.alarm();

    assert.deepEqual(issuer.asked, []);
    assert.deepEqual(await changes.stands(k.id), stands);
  });

test("a key that is over the size with the name of the new one is not changed and counts a failure", async () => {
  let k = keyThatIsDue({ notes: "a".repeat(65_536) });
  while (isOverTheSize(k)) k = { ...k, notes: k.notes?.slice(1) };
  const { changes, issuer } = await oneDeviceWithKeys(k, makerOfTheTests());

  await changes.alarm();

  assert.deepEqual(issuer.asked, []);
  assert.deepEqual(await changes.stands(k.id), failedOnce());
});

test("of two devices with one alarm the one whose name the account took makes the key", async () => {
  const k = keyThatIsDue();
  const { changes, changesOfD2, d2, issuer } = await twoDevicesWithKeys(
    k,
    makerOfTheTests(),
  );
  const { disk } = d2.pages;
  d2.pages.disk = {
    ...disk,
    write: async (...written) => {
      d2.pages.disk = disk;
      await disk.write(...written);
      await changes.alarm();
    },
  };
  issuer.at("POST /keys", async (asked) => {
    issuer.answerTo(asked);
    return new Response(null, { status: 500 });
  });

  await changesOfD2.alarm();

  const { being, failure, password } = await changesOfD2.stands(k.id);
  assert.equal(makings(issuer), 1);
  assert.deepEqual(
    { being: being?.name, failure, password },
    { being: issuer.names()[0], failure: null, password: "old-key-1" },
  );
  assert.equal(
    (await d2.entries()).filter(({ title }) => title === "db-dev").length,
    1,
  );
});

test("a device that slept until 15 minutes after the name asks for no key and counts no failure", async () => {
  const k = keyThatIsDue();
  const { changes, fake, issuer } = await oneDeviceWithKeys(
    k,
    makerOfTheTests(),
  );
  issuer.at(
    "GET /about",
    async () => {
      fake.advance(milliseconds.of(15 * oneMinute));
      return undefined;
    },
    "maker-key-1",
  );

  await changes.alarm();

  assert.equal(makings(issuer), 0);
  assert.deepEqual(await changes.stands(k.id), withNothingLeft);
});

test("a vault that locks during the match asks for no key and holds the name alone at the next opening", async () => {
  const k = keyThatIsDue();
  const { changes, device, issuer } = await oneDeviceWithKeys(
    k,
    makerOfTheTests(),
  );
  device.afterAWrite = () => {
    device.isLocked = true;
  };

  await changes.alarm();

  assert.deepEqual(issuer.asked, []);
  const { being } = await changes.stands(k.id);
  assert.ok(being);
  assert.deepEqual(Object.keys(being), ["issuer", "name", "since"]);
});

test("a change that a person turns off before the request for the new key asks for none", async () => {
  const k = keyThatIsDue();
  const { changes, device, issuer } = await oneDeviceWithKeys(
    k,
    makerOfTheTests(),
  );
  issuer.at(
    "GET /about",
    async () => {
      await device.change(k.id, { change: undefined });
      return undefined;
    },
    "maker-key-1",
  );

  await changes.alarm();

  assert.equal(makings(issuer), 0);
  assert.deepEqual(await changes.stands(k.id), withNothingLeft);
});

const unclearAnswers = {
  "an error after the making": () => new Response(null, { status: 500 }),
  "an answer of another form": () => new Response("ok"),
};

for (const [what, answer] of Object.entries(unclearAnswers))
  test(`${what} leaves the name of the new key alone and counts no failure`, async () => {
    const k = keyThatIsDue();
    const { changes, issuer } = await oneDeviceWithKeys(k, makerOfTheTests());
    issuer.at("POST /keys", async (asked) => {
      issuer.answerTo(asked);
      return answer();
    });

    await changes.alarm();

    const { being, ...stands } = await changes.stands(k.id);
    assert.deepEqual({ ...stands, being: null }, withNothingLeft);
    assert.deepEqual(being, {
      issuer: "test-issuer",
      name: issuer.names()[0],
      since: timeOfTheStart,
    });
  });

test("a server that goes away after the making keeps the present value until an alarm 15 minutes later, which makes no further key", async () => {
  const k = keyThatIsDue();
  const { changes, fake, issuer } = await oneDeviceWithKeys(
    k,
    makerOfTheTests(),
  );
  issuer.at("POST /keys", async () => {
    fake.next(lineOfThePutOf(k.id), answeredWith(503));
    return undefined;
  });

  await changes.alarm();
  const atFirst = await changes.stands(k.id);
  await changes.alarmAfter(timeAgo.of(15 * oneMinute));

  assert.equal(atFirst.password, "old-key-1");
  assert.equal(atFirst.being?.password, "new-key-1");
  assert.equal((await changes.stands(k.id)).password, "new-key-1");
  assert.equal(makings(issuer), 1);
});

test("a new key that the issuer takes after a minute is asked about every five seconds and becomes the present one", async () => {
  const k = keyThatIsDue();
  const { changes, fake, issuer } = await oneDeviceWithKeys(
    k,
    makerOfTheTests(),
  );
  const times = new Array<string>();
  issuer.at(
    "GET /about",
    async () => {
      const passed = Number(fake.now()) - startOfTheTests;
      times.push(`${passed / 1_000}`);
      return passed < oneMinute
        ? new Response(null, { status: 401 })
        : undefined;
    },
    "new-key-1",
  );

  await changes.alarm();

  assert.deepEqual(
    times,
    Array.from({ length: 13 }, (_, at) => `${at * 5}`),
  );
  assert.equal((await changes.stands(k.id)).password, "new-key-1");
});

test("a new key that never works, and one of another account, end as a failure and stay in the file until they are ended", async () => {
  for (const answer of [
    () => new Response(null, { status: 401 }),
    () => Response.json({ account: anotherAccount }),
  ]) {
    const k = keyThatIsDue();
    const { changes, fake, issuer } = await oneDeviceWithKeys(
      k,
      makerOfTheTests(),
    );
    issuer.at("GET /about", async () => answer(), "new-key-1");

    await changes.alarm();

    const { failure, ...stands } = await changes.stands(k.id);
    assert.deepEqual(stands, {
      password: "old-key-1",
      being: null,
      listed: ["new-key-1"],
    });
    assert.deepEqual(failure, {
      at: new Date(Number(fake.now())).toISOString(),
      count: 1,
    });
  }
});

test("each version of the file from the making of a key that did not work until its end holds its value", async () => {
  const k = keyThatIsDue();
  const { changes, device, issuer } = await oneDeviceWithKeys(
    k,
    makerOfTheTests(),
  );
  const written = new Array<Promise<Entry>>();
  issuer.at(
    "GET /about",
    async () => {
      device.afterAWrite = () => written.push(device.entryOf(k.id));
      return new Response(null, { status: 401 });
    },
    "new-key-1",
  );
  await changes.alarm();
  issuer.at("GET /about", null, "new-key-1");
  device.afterAWrite = () => undefined;

  const texts = (await Promise.all(written)).map((entry) =>
    JSON.stringify(entry),
  );
  assert.ok(texts.length > 0);
  assert.ok(texts.every((text) => text.includes('"password":"new-key-1"')));
  assert.equal(issuer.doesItTake("new-key-1"), true);

  await changes.alarmAfter(timeAgo.of(10 * oneMinute));

  assert.equal(issuer.doesItTake("new-key-1"), false);
  assert.deepEqual((await changes.stands(k.id)).listed, []);
});

test("a change leaves an earlier key of the list as it was", async () => {
  const earlier = {
    issuer: "test-issuer",
    password: "older-key",
    until: agoFromTheStart(timeAgo.of(oneDay)),
    triedAt: agoFromTheStart(timeAgo.of(oneHour)),
  };
  const k = keyThatIsDue({ keysAtTheIssuer: [earlier] });
  const { changes, device } = await oneDeviceWithKeys(k, makerOfTheTests());

  await changes.alarm();

  const { keysAtTheIssuer } = await device.entryOf(k.id);
  assert.ok(Array.isArray(keysAtTheIssuer));
  assert.deepEqual(keysAtTheIssuer[0], earlier);
  assert.deepEqual((await changes.stands(k.id)).listed, [
    "older-key",
    "new-key-1",
    "old-key-1",
  ]);
});

test("a note that is saved while the key is made stays beside the new value", async () => {
  const k = keyThatIsDue();
  const { changes, device, issuer } = await oneDeviceWithKeys(
    k,
    makerOfTheTests(),
  );
  issuer.at("POST /keys", async () => {
    await device.change(k.id, { notes: "another note" });
    return undefined;
  });

  await changes.alarm();

  const { notes, password } = await device.entryOf(k.id);
  assert.deepEqual(
    { notes, password },
    {
      notes: "another note",
      password: "new-key-1",
    },
  );
});

test("a key that is moved to a company while its new one is made gets the new value there, and the old entry keeps the old one", async () => {
  const { fake, company, d1 } = await sharedCompany();
  fake.giveTheWords(shopsOfTheTests);
  const k = keyThatIsDue();
  await d1.add(k, makerOfTheTests());
  await d1.match();
  const issuer = issuerOfKAndM();
  const changes = new KeyChangesOfADevice(d1, issuer);
  issuer.at("POST /keys", async () => {
    await saveInThePopupOf(d1, k.id, { company: company.id });
    return undefined;
  });
  const written = new Array<Promise<Entry[]>>();
  issuer.at(
    "GET /about",
    async () => {
      written.push(d1.entries());
      d1.afterAWrite = () => written.push(d1.entries());
      return undefined;
    },
    "new-key-1",
  );

  await changes.alarm();

  const versions = (await Promise.all(written)).map((entries) =>
    entries.filter(({ title }) => title === "db-dev"),
  );
  const valuesAt = (place: string | undefined) =>
    versions.flatMap((entries) =>
      entries
        .filter((entry) => entry.company === place)
        .map(({ password }) => password),
    );
  assert.deepEqual(new Set(valuesAt(undefined)), new Set(["old-key-1"]));
  assert.equal(valuesAt(company.id).at(0), "old-key-1");
  assert.equal(valuesAt(company.id).at(-1), "new-key-1");
});

test("a mark that comes during a change stays, and the next alarm changes the key again", async () => {
  const k = keyThatIsDue();
  const { changes, device, fake, issuer } = await oneDeviceWithKeys(
    k,
    makerOfTheTests(),
  );
  const mark = new Date(startOfTheTests + oneMinute).toISOString();
  issuer.at("POST /keys", async () => {
    issuer.at("POST /keys", null);
    fake.advance(milliseconds.of(oneMinute));
    await device.change(k.id, { passwordToChangeSince: mark });
    return undefined;
  });

  await changes.alarm();
  const { password, passwordToChangeSince } = await device.entryOf(k.id);
  await changes.alarmAfter(timeAgo.of(10 * oneMinute));

  assert.deepEqual(
    { password, passwordToChangeSince },
    {
      password: "new-key-1",
      passwordToChangeSince: mark,
    },
  );
  const after = await device.entryOf(k.id);
  assert.equal(after.password, "new-key-2");
  assert.equal(after.passwordToChangeSince, undefined);
});

const acts = {
  "is turned off": {
    fields: { change: undefined },
    password: "old-key-1",
  },
  "gets another value from a person": {
    fields: {
      password: "key-of-the-person",
      passwordChangedAt: new Date(startOfTheTests + 1_000).toISOString(),
    },
    password: "key-of-the-person",
  },
} satisfies Record<string, { fields: Partial<Entry>; password: string }>;

for (const [what, { fields, password }] of Object.entries(acts))
  test(`a key that ${what} while its new one is tried keeps its value, counts no failure and has the new one ended`, async () => {
    const k = keyThatIsDue();
    const { changes, device, issuer } = await oneDeviceWithKeys(
      k,
      makerOfTheTests(),
    );
    issuer.takes("key-of-the-person");
    issuer.at(
      "GET /about",
      async () => {
        issuer.at("GET /about", null, "new-key-1");
        await device.change(k.id, fields);
        return undefined;
      },
      "new-key-1",
    );

    await changes.alarm();
    const { listed, ...stands } = await changes.stands(k.id);
    await changes.alarmAfter(timeAgo.of(10 * oneMinute));

    assert.deepEqual(stands, { password, being: null, failure: null });
    assert.deepEqual(listed, ["new-key-1"]);
    assert.equal(issuer.doesItTake("new-key-1"), false);
    assert.equal((await device.entryOf(k.id)).password, password);
  });

test("the new key of an entry that was deleted meanwhile is ended at once, also when the issuer first gives no answer", async () => {
  const k = keyThatIsDue();
  const m = makerOfTheTests();
  const { changes, device, issuer } = await oneDeviceWithKeys(k, m);
  issuer.at("POST /keys", async () => {
    await device.takeOut(k.id);
    return undefined;
  });
  issuer.at("DELETE /keys", async () => {
    issuer.at("DELETE /keys", null);
    return new Response(null, { status: 503 });
  });

  await changes.alarm();

  assert.equal(issuer.doesItTake("new-key-1"), false);
  assert.equal(issuer.doesItTake("old-key-1"), true);
  assert.deepEqual(
    (await device.entries()).map(({ id }) => id),
    [m.id],
  );
});

test("a failure counts one more than the one before, and the next try comes 24 hours after it", async () => {
  const k = keyThatIsDue({
    changeFailure: {
      at: agoFromTheStart(timeAgo.of(oneDay)),
      count: 1,
      why: "no-maker",
    },
  });
  const { changes, issuer } = await oneDeviceWithKeys(k, makerOfTheTests());
  issuer.at("GET /about", statusAlone(500), "old-key-1");

  await changes.alarm();
  const failed = await changes.stands(k.id);
  issuer.at("GET /about", null, "old-key-1");
  await changes.alarmAfter(timeAgo.of(23 * oneHour));
  const madeBefore = makings(issuer);
  await changes.alarmAfter(timeAgo.of(oneHour));

  assert.deepEqual(failed, {
    ...withNothingLeft,
    failure: { at: timeOfTheStart, count: 2 },
  });
  assert.equal(madeBefore, 0);
  assert.equal(makings(issuer), 1);
});

test("a maker that is put in anew ends the wait after a failure for want of one", async () => {
  const k = keyThatIsDue();
  const m = makerOfTheTests({ password: "maker-that-is-refused" });
  const { changes, device, issuer } = await oneDeviceWithKeys(k, m);
  await changes.alarm();
  const { failure } = await changes.stands(k.id);
  await device.change(m.id, {
    password: "maker-key-1",
    updatedAt: new Date(startOfTheTests + oneHour).toISOString(),
  });

  await changes.alarmAfter(timeAgo.of(oneHour));

  assert.equal(failure?.why, "no-maker");
  assert.deepEqual(await changes.stands(k.id), {
    password: "new-key-1",
    being: null,
    failure: null,
    listed: ["new-key-1", "old-key-1"],
  });
  assert.equal(makings(issuer), 1);
});

test("the third failure in a row marks the key, the fourth leaves the mark, and the change that is taken takes it out", async () => {
  const k = keyThatIsDue();
  const { changes, device, issuer } = await oneDeviceWithKeys(
    k,
    makerOfTheTests(),
  );
  issuer.at("POST /keys", statusAlone(422));
  const marks = new Array<string | undefined>();
  while (marks.length < 4) {
    await changes.alarm();
    marks.push((await device.entryOf(k.id)).passwordToChangeSince);
    device.fake.advance(milliseconds.of(oneDay));
  }
  issuer.at("POST /keys", null);

  await changes.alarm();

  const third = new Date(startOfTheTests + 2 * oneDay).toISOString();
  assert.deepEqual(marks, [undefined, undefined, third, third]);
  const { passwordToChangeSince, changeFailure, password } =
    await device.entryOf(k.id);
  assert.deepEqual(
    { passwordToChangeSince, changeFailure, password },
    {
      passwordToChangeSince: undefined,
      changeFailure: undefined,
      password: "new-key-1",
    },
  );
});
