import assert from "node:assert/strict";
import { test } from "node:test";

import type { StandOfAKey } from "chrome-vault/src/services-of-uses";
import {
  afterAReading,
  digestOfAValue,
  usesIn,
} from "chrome-vault/src/uses-of-a-key";
import type { KeySeen, Use } from "chrome-vault/src/uses-of-a-key";
import { timeAgo } from "chrome-vault/test/changing-devices";
import type { TimeAgo } from "chrome-vault/test/changing-devices";
import {
  aServer,
  anotherServer,
  keyOfNeon,
  oneDay,
  oneHour,
  oneMinute,
} from "chrome-vault/test/uses-of-devices";
import { plain } from "code-checks/values/kind";

const now = new Date("2026-12-26T06:00:00.000Z");
const chatOne = "org-one/101";
const chatTwo = "org-one/103";
const aNewAddress = "192.0.2.50";

const before = (length: TimeAgo) =>
  new Date(now.getTime() - plain(length)).toISOString();

const aMinuteBefore = before(timeAgo.of(oneMinute));

const lineOf = (last: string, fields: Partial<Use> = {}) =>
  ({
    key: chatOne,
    name: "chat-1",
    from: aServer,
    day: last.slice(0, 10),
    first: last,
    last,
    ...fields,
  }) satisfies Use;

const ofChatTwo = { key: chatTwo, name: "chat-2" };

const ofChatTwoAsAKey = { id: chatTwo, name: "chat-2" };

const keySeenOf = async (value: string, fields: Partial<KeySeen>) =>
  ({
    service: "neon",
    digest: await digestOfAValue(value),
    ...fields,
  }) satisfies KeySeen;

const chatOneBefore = () =>
  keySeenOf("key-1", {
    id: chatOne,
    name: "chat-1",
    replacedAt: before(timeAgo.of(120 * oneDay)),
  });

const heldAs = (id: string, name: string) =>
  ({ kind: "held", key: { id, name } }) satisfies StandOfAKey;

const usedJustNow = (id: string, name: string) =>
  ({
    kind: "held",
    key: {
      id,
      name,
      lastUse: { at: aMinuteBefore, from: aNewAddress },
    },
  }) satisfies StandOfAKey;

async function afterAUseOfChatTwo(lines: Use[]) {
  const entry = keyOfNeon({
    password: "key-2",
    keysSeen: [
      await chatOneBefore(),
      await keySeenOf("key-2", ofChatTwoAsAKey),
    ],
    uses: lines,
  });
  return usesIn(
    afterAReading(entry, {
      service: "neon",
      digest: await digestOfAValue("key-2"),
      standOf: (id) =>
        id === chatTwo
          ? usedJustNow(chatTwo, "chat-2")
          : heldAs(chatOne, "chat-1"),
      asked: [],
      at: now,
    }),
  );
}

test("a write of the record takes out the line of 90 days ago and keeps that of 89 days ago", async () => {
  const lines = [
    lineOf(before(timeAgo.of(89 * oneDay))),
    lineOf(before(timeAgo.of(90 * oneDay)), { from: anotherServer }),
    lineOf(before(timeAgo.of(2 * oneHour))),
  ];
  const entry = keyOfNeon({
    keysSeen: [await keySeenOf("key-1", { id: chatOne, name: "chat-1" })],
    uses: lines,
  });

  const read = afterAReading(entry, {
    service: "neon",
    digest: await digestOfAValue("key-1"),
    standOf: () => usedJustNow(chatOne, "chat-1"),
    asked: [],
    at: now,
  });

  assert.deepEqual(
    usesIn(read).map(({ last }) => last),
    [
      before(timeAgo.of(89 * oneDay)),
      before(timeAgo.of(2 * oneHour)),
      aMinuteBefore,
    ],
  );
});

test("a new line above 100 takes out the oldest one, which is not the newest of its key", async () => {
  const lines = Array.from({ length: 100 }, (_, place) =>
    lineOf(
      before(timeAgo.of((place + 1) * oneHour)),
      place < 60 ? ofChatTwo : {},
    ),
  );

  const written = await afterAUseOfChatTwo(lines);

  assert.equal(written.length, 100);
  assert.deepEqual(written.at(-1)?.from, aNewAddress);
  assert.deepEqual(
    lines.filter((line) => !written.some((kept) => kept.last === line.last)),
    lines.slice(-1),
  );
});

test("the one line of the key before stays after 90 days", async () => {
  const lines = [lineOf(before(timeAgo.of(109 * oneDay)))];

  const written = await afterAUseOfChatTwo(lines);

  assert.deepEqual(
    written.map(({ key }) => key),
    [chatOne, chatTwo],
  );
});

test("a new line above 100 takes out the second oldest one when the oldest is the one line of the key before", async () => {
  const lines = Array.from({ length: 100 }, (_, place) =>
    lineOf(
      before(timeAgo.of((place + 1) * oneHour)),
      place < 99 ? ofChatTwo : {},
    ),
  );

  const written = await afterAUseOfChatTwo(lines);

  assert.equal(written.length, 100);
  assert.deepEqual(written.at(-1)?.from, aNewAddress);
  assert.deepEqual(
    lines.filter((line) => !written.some((kept) => kept.last === line.last)),
    lines.slice(98, 99),
  );
});
