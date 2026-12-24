import assert from "node:assert/strict";
import { test } from "node:test";

import { countOfEntries } from "chrome-vault/src/kinds-of-numbers";
import {
  messageThatStartsAMatch,
  sentencesOfTheEntries,
  startsAMatch,
} from "chrome-vault/src/state-of-the-match";
import type { StateOfTheMatch } from "chrome-vault/src/state-of-the-match";

const endedWith = (
  ...counts: [kept: 0 | 3 | 12, large: 0 | 1, unread: 0 | 2]
) => {
  const [kept, overTheSize, notRead] = counts;
  return {
    device: "device-1",
    outcome: {
      kind: "ended",
      kept: countOfEntries.of(kept),
      overTheSize: countOfEntries.of(overTheSize),
      notRead: countOfEntries.of(notRead),
    },
  } satisfies StateOfTheMatch;
};

test("the section of the entries says that they are being matched while no match of this device ended", () => {
  for (const stored of [
    undefined,
    { ...endedWith(3, 0, 0), device: "device-2" },
    { device: "device-1", outcome: { kind: "ended", kept: -1 } },
  ])
    assert.deepEqual(sentencesOfTheEntries(stored, "device-1"), [
      "항목을 계정과 맞추고 있어요",
    ]);
});

test("the section of the entries says how many entries the account keeps, and with a sentence each how many are too large and how many were not read", () => {
  assert.deepEqual(sentencesOfTheEntries(endedWith(0, 0, 0), "device-1"), [
    "아직 보관한 항목이 없어요",
  ]);
  assert.deepEqual(sentencesOfTheEntries(endedWith(12, 0, 0), "device-1"), [
    "항목 12개를 계정에 보관하고 있어요",
  ]);
  assert.deepEqual(sentencesOfTheEntries(endedWith(12, 1, 0), "device-1"), [
    "항목 12개를 계정에 보관하고 있어요",
    "항목 1개는 너무 커서 계정에 두지 못했어요. 메모를 줄이면 다음에 올라가요",
  ]);
  assert.deepEqual(sentencesOfTheEntries(endedWith(0, 0, 2), "device-1"), [
    "아직 보관한 항목이 없어요",
    "계정의 항목 2개는 이 기기에서 읽지 못했어요",
  ]);
});

test("the section of the entries says that a match that stopped did not match them", () => {
  assert.deepEqual(
    sentencesOfTheEntries(
      { device: "device-1", outcome: { kind: "stopped" } },
      "device-1",
    ),
    ["항목을 계정과 맞추지 못했어요. 잠시 뒤에 다시 맞춰요"],
  );
});

test("the message that starts a match is told from every other message", () => {
  assert.equal(startsAMatch(messageThatStartsAMatch), true);
  for (const other of [null, "match-entries", {}, { type: "update-check" }])
    assert.equal(startsAMatch(other), false);
});
