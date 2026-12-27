import assert from "node:assert/strict";
import { test } from "node:test";

import { keysSeenIn } from "chrome-vault/src/uses-of-a-key";
import { timeAgo } from "chrome-vault/test/changing-devices";
import { millisecondsMoved } from "chrome-vault/test/fake-server";
import {
  lineOfOrgOne,
  lineOfTheKeysOfAPerson,
  ofTheProject,
  ofU,
  ofW,
} from "chrome-vault/test/neon-of-the-tests";
import type { NeonOfTheTests } from "chrome-vault/test/neon-of-the-tests";
import {
  aServer,
  anotherServer,
  deviceWithNeon,
  keyOfNeon,
  makerOfNeon,
  moveTo,
  oneDay,
  oneHour,
  oneMinute,
  alarmAt,
  givesTheValueOfChatTwo,
  inSeoul,
  isUsedAt,
  timeOf,
  timeOn,
  whileTheTimersRun,
} from "chrome-vault/test/uses-of-devices";
import type { RunWithNeon } from "chrome-vault/test/uses-of-devices";

const anHour = timeAgo.of(oneHour);
const chatOne = "org-one/101";
const chatTwo = "org-one/103";

type Run = RunWithNeon;

async function afterAUseOfTheKeyBefore(id: string, run: Run) {
  await run.uses.alarm();
  await givesTheValueOfChatTwo(run, id);
  isUsedAt(run, "2026-12-27T09:00");
  await alarmAt(run, "2026-12-27T10:00");
}

test("two uses from one address on one day are one line with the first and the last time", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  await run.uses.alarm();
  isUsedAt(run, "2026-12-27T09:12");
  await alarmAt(run, "2026-12-27T10:00");
  isUsedAt(run, "2026-12-27T15:40");

  await alarmAt(run, "2026-12-27T16:00");

  assert.deepEqual(await run.uses.lines(n.id), [
    {
      key: chatOne,
      name: "chat-1",
      from: aServer,
      day: "2026-12-27",
      first: timeOf("2026-12-27T09:12"),
      last: timeOf("2026-12-27T15:40"),
    },
  ]);
});

test("a use from another address and one on another day are lines of their own", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  await run.uses.alarm();
  isUsedAt(run, "2026-12-27T09:00");
  await alarmAt(run, "2026-12-27T10:00");
  isUsedAt(run, "2026-12-27T10:30", anotherServer);
  await alarmAt(run, "2026-12-27T11:00");
  isUsedAt(run, "2026-12-28T09:00");

  await alarmAt(run, "2026-12-28T10:00");

  assert.deepEqual(
    (await run.uses.lines(n.id)).map(({ from, day }) => [from, day]),
    [
      [aServer, "2026-12-27"],
      [anotherServer, "2026-12-27"],
      [aServer, "2026-12-28"],
    ],
  );
});

test("two uses on one day of the device that are on two days in UTC are one line of the day of the device", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  await run.uses.alarm();
  isUsedAt(run, "2026-12-27T08:00");
  await alarmAt(run, "2026-12-27T08:30");
  isUsedAt(run, "2026-12-27T10:00");

  await alarmAt(run, "2026-12-27T10:30");

  assert.deepEqual(
    (await run.uses.lines(n.id)).map(({ day, first }) => [day, first]),
    [["2026-12-27", "2026-12-26T23:00:00.000Z"]],
  );
});

test("the question of the vault about a key that nobody used becomes no line", async () => {
  const n = keyOfNeon();
  const { uses } = await deviceWithNeon(n, makerOfNeon());

  await uses.alarm();
  await uses.alarmAfter(anHour);

  assert.deepEqual(await uses.lines(n.id), []);
});

for (const [minutes, lines] of [
  [9, 0],
  [11, 1],
] as const)
  test(`a use ${minutes} minutes after the question of the vault gives ${lines} lines`, async () => {
    const n = keyOfNeon();
    const { uses, fake, neon } = await deviceWithNeon(n, makerOfNeon());
    await uses.alarm();
    fake.advance(millisecondsMoved.of(minutes * oneMinute));
    neon.isUsedFrom("key-1", aServer);

    await uses.alarmAfter(anHour);

    assert.equal((await uses.lines(n.id)).length, lines);
  });

test("a use of the key before and one of the present key from one address on one day are two lines", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  await run.uses.alarm();
  await givesTheValueOfChatTwo(run, n.id);
  isUsedAt(run, "2026-12-27T09:00");
  run.neon.isUsedFrom("key-2", aServer);

  await alarmAt(run, "2026-12-27T10:00");

  assert.deepEqual(
    (await run.uses.lines(n.id)).map(({ key, from, day }) => [key, from, day]),
    [
      [chatOne, aServer, "2026-12-27"],
      [chatTwo, aServer, "2026-12-27"],
    ],
  );
});

for (const from of [aServer, anotherServer])
  test(`a use from ${from} that is older than the last one of the line of ${aServer} changes nothing`, async () => {
    const n = keyOfNeon();
    const run = await deviceWithNeon(n, makerOfNeon());
    await run.uses.alarm();
    isUsedAt(run, "2026-12-27T15:40");
    await alarmAt(run, "2026-12-27T16:00");
    const before = await run.uses.lines(n.id);
    run.neon.wasUsed("key-1", {
      from,
      at: new Date(inSeoul("2026-12-27T15:10")),
    });

    await alarmAt(run, "2026-12-27T17:00");

    assert.equal(before.length, 1);
    assert.deepEqual(await run.uses.lines(n.id), before);
  });

test("a second alarm after one use leaves the file unwritten", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  await run.uses.alarm();
  isUsedAt(run, "2026-12-27T09:00");
  await alarmAt(run, "2026-12-27T10:00");
  const { writes } = run.device;

  await alarmAt(run, "2026-12-27T11:00");

  assert.equal(run.device.writes, writes);
});

test("the time of a reading is written at the first alarm and then once a day", async () => {
  const n = keyOfNeon();
  const { uses, fake, neon } = await deviceWithNeon(n, makerOfNeon());
  neon.isUsedFrom("key-1", aServer);
  moveTo(fake, inSeoul("2027-01-01T09:00"));
  const written = new Set<string | undefined>();

  for (let hour = 0; hour <= 48; hour += 1) {
    await uses.alarm();
    written.add((await uses.seen(n.id)).at(0)?.readAt);
    fake.advance(millisecondsMoved.of(oneHour));
  }

  assert.deepEqual(
    [...written],
    ["2027-01-01T09:00", "2027-01-02T09:00", "2027-01-03T09:00"].map(timeOf),
  );
});

for (const [name, changeNeon] of [
  [
    "answers the list with 503",
    (neon: NeonOfTheTests) => neon.answersWith(lineOfOrgOne, 503),
  ],
  [
    "tells no last use of the key",
    (neon: NeonOfTheTests) =>
      Object.assign(neon.keyOf("key-1"), { lastUsedAt: null }),
  ],
] as const)
  test(`the time of a reading of two days ago stays when Neon ${name}`, async () => {
    const n = keyOfNeon();
    const { uses, neon } = await deviceWithNeon(n, makerOfNeon());
    neon.isUsedFrom("key-1", aServer);
    await uses.alarm();
    const before = await uses.seen(n.id);
    changeNeon(neon);

    await uses.alarmAfter(timeAgo.of(2 * oneDay));

    assert.notEqual(before.at(0)?.readAt, undefined);
    assert.deepEqual(await uses.seen(n.id), before);
  });

for (const [name, answer] of [
  ["with 503", async () => new Response("{}", { status: 503 })],
  [
    "not at all",
    async () => {
      throw new TypeError("fetch failed");
    },
  ],
  ["with an object in the place of the list", async () => new Response("{}")],
] as const)
  test(`a list that Neon answers ${name} leaves the file as it was, and the alarm after the next answer adds the use`, async () => {
    const n = keyOfNeon();
    const run = await deviceWithNeon(n, makerOfNeon());
    await run.uses.alarm();
    isUsedAt(run, "2026-12-27T09:00");
    await alarmAt(run, "2026-12-27T10:00");
    isUsedAt(run, "2026-12-27T10:30", anotherServer);
    const { writes } = run.device;
    run.neon.at(lineOfOrgOne, answer);

    await alarmAt(run, "2026-12-27T11:00");
    const writesWithoutAnAnswer = run.device.writes;
    run.neon.at(lineOfOrgOne, null);
    await alarmAt(run, "2026-12-27T12:00");

    assert.equal(writesWithoutAnAnswer, writes);
    assert.deepEqual(
      (await run.uses.lines(n.id)).map(({ from }) => from),
      [aServer, anotherServer],
    );
  });

for (const [name, told] of [
  ["a text that is no time", { last_used_at: "yesterday" }],
  ["null", { last_used_at: null }],
  ["nothing", { last_used_at: undefined }],
  ["no address", { last_used_from_addr: undefined }],
  ["an empty address", { last_used_from_addr: "" }],
] as const)
  test(`an item with ${name} for its last use tells of no use, and the key is known`, async () => {
    const n = keyOfNeon();
    const { uses, neon } = await deviceWithNeon(n, makerOfNeon());
    neon.isUsedFrom("key-1", aServer);
    neon.keyOf("key-1").toldInItsList = told;

    await uses.alarm();

    assert.deepEqual(await uses.lines(n.id), []);
    assert.deepEqual(
      (await uses.seen(n.id)).map(({ id }) => id),
      [chatOne],
    );
  });

for (const [seconds, lines] of [
  [29, [aServer, anotherServer]],
  [31, [aServer]],
] as const)
  test(`a list that Neon answers after ${seconds} seconds gives the lines of ${lines.join(" and ")}`, async (t) => {
    const n = keyOfNeon();
    const run = await deviceWithNeon(n, makerOfNeon());
    await run.uses.alarm();
    isUsedAt(run, "2026-12-27T09:00");
    await alarmAt(run, "2026-12-27T10:00");
    isUsedAt(run, "2026-12-27T10:30", anotherServer);
    const { writes } = run.device;
    t.mock.timers.enable({ apis: ["setTimeout"] });
    run.neon.at(
      lineOfOrgOne,
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve(undefined), seconds * 1_000);
        }),
    );

    await whileTheTimersRun(t, alarmAt(run, "2026-12-27T11:00"));

    assert.deepEqual(
      (await run.uses.lines(n.id)).map(({ from }) => from),
      lines,
    );
    assert.equal(run.device.writes === writes, seconds > 30);
  });

test("no request of a reading carries a cookie of the browser", async () => {
  const { uses, neon } = await deviceWithNeon(keyOfNeon(), makerOfNeon());

  await uses.alarm();

  assert.equal(neon.asked.length, 4);
  for (const { request } of neon.asked) {
    assert.equal(request.credentials, "omit");
    assert.equal(request.headers.get("cookie"), null);
  }
});

test("a key that got a new value holds both keys, the one before with the time of the new value, and the line of a later use of the key before", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  await run.uses.alarm();
  await givesTheValueOfChatTwo(run, n.id);
  const changed = timeOn(run.fake).toISOString();
  run.fake.advance(millisecondsMoved.of(2 * oneHour));
  run.neon.isUsedFrom("key-1", aServer);

  await run.uses.alarmAfter(anHour);

  assert.deepEqual(
    (await run.uses.seen(n.id)).map(({ id, replacedAt }) => [id, replacedAt]),
    [
      [chatOne, changed],
      [chatTwo, undefined],
    ],
  );
  assert.deepEqual(
    (await run.uses.lines(n.id)).map(({ key, from }) => [key, from]),
    [[chatOne, aServer]],
  );
});

test("a key that got a new value without its time holds the time of the next alarm for the key before", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  await run.uses.alarm();
  run.neon.takes("key-2", ofTheProject, "chat-2");
  await run.device.change(n.id, { password: "key-2" });

  await alarmAt(run, "2026-12-27T10:00");

  assert.deepEqual(
    (await run.uses.seen(n.id)).map(({ id, replacedAt }) => [id, replacedAt]),
    [
      [chatOne, timeOf("2026-12-27T10:00")],
      [chatTwo, undefined],
    ],
  );
});

test("a value that the entry got and lost between two alarms is not watched", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  await run.uses.alarm();
  await givesTheValueOfChatTwo(run, n.id);
  run.neon.takes("key-3", ofTheProject, "chat-3");
  await run.device.change(n.id, { password: "key-3" });
  moveTo(run.fake, inSeoul("2026-12-27T09:00"));
  for (const value of ["key-1", "key-2", "key-3"])
    run.neon.isUsedFrom(value, aServer);

  await alarmAt(run, "2026-12-27T10:00");

  assert.deepEqual(
    (await run.uses.seen(n.id)).map(({ name }) => name),
    ["chat-1", "chat-3"],
  );
  assert.deepEqual(
    (await run.uses.lines(n.id)).map(({ name }) => name),
    ["chat-1", "chat-3"],
  );
});

test("a value before whose number was never told leaves the keys that are known", async () => {
  const n = keyOfNeon({ password: "key-refused" });
  const run = await deviceWithNeon(n, makerOfNeon());
  await run.uses.alarm();
  const before = await run.uses.seen(n.id);
  await givesTheValueOfChatTwo(run, n.id);

  await run.uses.alarmAfter(anHour);

  assert.deepEqual(
    before.map(({ id }) => id),
    [undefined],
  );
  assert.deepEqual(
    (await run.uses.seen(n.id)).map(({ name }) => name),
    ["chat-2"],
  );
});

test("a key before that was deleted at Neon leaves the keys that are known, and its lines stay", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  await afterAUseOfTheKeyBefore(n.id, run);
  const lines = await run.uses.lines(n.id);
  run.neon.deletes("key-1");

  await run.uses.alarmAfter(anHour);

  assert.deepEqual(
    (await run.uses.seen(n.id)).map(({ name }) => name),
    ["chat-2"],
  );
  assert.equal(lines.length, 1);
  assert.deepEqual(await run.uses.lines(n.id), lines);
});

for (const status of [503, 403] as const)
  test(`a key before stays among the keys that are known when Neon answers the list of its organization with ${status}`, async () => {
    const n = keyOfNeon();
    const run = await deviceWithNeon(n, makerOfNeon());
    await afterAUseOfTheKeyBefore(n.id, run);
    run.neon.deletes("key-1");
    run.neon.answersWith(lineOfOrgOne, status);

    await run.uses.alarmAfter(anHour);

    assert.deepEqual(
      (await run.uses.seen(n.id)).map(({ name }) => name),
      ["chat-1", "chat-2"],
    );
  });

for (const [name, refusesTheMaker, kept] of [
  ["each maker gave the list of its person", false, ["own-2"]],
  ["Neon refuses one of the makers", true, ["own-1", "own-2"]],
] as const)
  test(`a key before of a person that was deleted at Neon gives the keys ${kept.join(" and ")} when ${name}`, async () => {
    const n = keyOfNeon({ password: "key-u-1" });
    const run = await deviceWithNeon(
      n,
      makerOfNeon(),
      makerOfNeon({ password: "maker-key-w" }),
    );
    run.neon.takes("key-u-1", ofU, "own-1");
    run.neon.takes("key-u-2", ofU, "own-2");
    run.neon.takes("maker-key-w", ofW, "maker of W");
    await run.uses.alarm();
    await run.device.change(n.id, { password: "key-u-2" });
    await run.uses.alarmAfter(anHour);
    run.neon.deletes("key-u-1");
    if (refusesTheMaker)
      run.neon.at(lineOfTheKeysOfAPerson, async ({ value }) =>
        value === "maker-key-1"
          ? new Response("{}", { status: 401 })
          : undefined,
      );

    await run.uses.alarmAfter(anHour);

    assert.deepEqual(
      (await run.uses.seen(n.id)).map(({ name: told }) => told),
      kept,
    );
  });

test("the present key that was deleted at Neon stays among the keys that are known", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  await run.uses.alarm();
  isUsedAt(run, "2026-12-27T09:00");
  await alarmAt(run, "2026-12-27T10:00");
  const before = await run.device.entryOf(n.id);
  run.neon.deletes("key-1");

  await run.uses.alarmAfter(anHour);

  assert.equal(keysSeenIn(before).length, 1);
  assert.deepEqual(await run.device.entryOf(n.id), before);
});

test("a key whose value the entry has again loses the time at which it was replaced, and the other key gets one", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  await run.uses.alarm();
  await givesTheValueOfChatTwo(run, n.id);
  await run.uses.alarmAfter(anHour);
  const changedBack = timeOn(run.fake).toISOString();
  await run.device.change(n.id, {
    password: "key-1",
    passwordChangedAt: changedBack,
  });

  await run.uses.alarmAfter(anHour);

  assert.deepEqual(
    (await run.uses.seen(n.id)).map(({ id, replacedAt }) => [id, replacedAt]),
    [
      [chatOne, undefined],
      [chatTwo, changedBack],
    ],
  );
});
