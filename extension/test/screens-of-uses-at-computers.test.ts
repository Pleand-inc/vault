import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import { countOfUses } from "chrome-vault/src/kinds-of-numbers";
import type { CountOfUses } from "chrome-vault/src/kinds-of-numbers";
import type {
  UseAtAComputer,
  UsesAtTheComputers,
} from "chrome-vault/src/messages-of-the-uses";
import type { Use } from "chrome-vault/src/uses-of-a-key";
import type { Entry } from "chrome-vault/src/vault";
import { keyOf } from "chrome-vault/test/popup-of-a-device";
import {
  popupAt,
  textsOfTheEditScreen,
  textsOfTheRecord,
} from "chrome-vault/test/popup-of-uses";
import {
  aServer,
  keyOfNeon,
  makerOfNeon,
  timeOf,
} from "chrome-vault/test/uses-of-devices";

const now = new Date(timeOf("2026-12-26T15:00"));
const atHome = "집 맥";
const atWork = "작업실 맥";
const lastUsed = "마지막으로 쓴 때";
const usedFrom = "쓴 곳";
const noUseYet = "아직 쓴 기록이 없어요";
const noLineYet = "아직 기록이 없어요";
const whatTheComputersTell =
  "컴퓨터에 허용한 키는 그 컴퓨터가 금고에서 받을 때마다 남아요. 서버에 연결하지 못한 동안 쓴 것은 남지 않아요";
const whatNeonTells =
  "Neon에서 1시간마다 마지막으로 쓴 곳을 읽어요. 그 사이에 다른 곳에서 쓴 것은 남지 않아요";
const reading = "컴퓨터에서 쓴 기록을 불러오는 중이에요";
const notRead =
  "컴퓨터에서 쓴 기록을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요";

const digestOfTheValue = (value: string) =>
  createHash("sha256").update(value).digest("base64url");

const keyOfNeonUsedAt = (time: string) =>
  keyOfNeon({
    keysSeen: [
      {
        service: "neon",
        digest: digestOfTheValue("key-1"),
        id: "org-one/101",
        name: "chat-1",
      },
    ],
    uses: [
      {
        key: "org-one/101",
        name: "chat-1",
        from: aServer,
        day: time.slice(0, 10),
        first: timeOf(time),
        last: timeOf(time),
      } satisfies Use,
    ],
  });

const useAt = (
  { id }: Pick<Entry, "id">,
  from: string,
  [first, last = first, times = countOfUses.of(1)]: [
    string,
    string?,
    CountOfUses?,
  ],
) =>
  ({
    entry: id,
    from,
    first: timeOf(first),
    last: timeOf(last),
    times,
  }) satisfies UseAtAComputer;

async function popupWith(
  entries: Entry[],
  stand: Parameters<Awaited<ReturnType<typeof popupAt>>["takeTheComputers"]>[0],
) {
  const popup = await popupAt(now, entries);
  popup.takeTheComputers(stand);
  return popup;
}

const read = (...lines: UseAtAComputer[]) =>
  ({ kind: "read", lines }) satisfies UsesAtTheComputers;

const claude = keyOf("claude-api", "value of claude-api");

test("the edit screen of a key that computers used shows the newest use with the name of its computer", async () => {
  const popup = await popupWith(
    [claude],
    read(
      useAt(claude, atWork, ["2026-12-25T11:05"]),
      useAt(claude, atHome, [
        "2026-12-26T09:00",
        "2026-12-26T12:00",
        countOfUses.of(3),
      ]),
    ),
  );

  const texts = textsOfTheEditScreen(popup, claude);

  assert.deepEqual(texts.slice(texts.indexOf(lastUsed)), [
    lastUsed,
    "3시간 전",
    usedFrom,
    atHome,
  ]);
});

for (const [name, timeAtTheComputer, when, from] of [
  ["a computer after the address", "2026-12-26T14:55", "5분 전", atHome],
  ["the address after a computer", "2026-12-25T12:00", "3시간 전", aServer],
] as const)
  test(`the edit screen of a key of Neon that was used at ${name} shows the later of the two`, async () => {
    const n = keyOfNeonUsedAt("2026-12-26T12:00");
    const popup = await popupWith(
      [n, makerOfNeon()],
      read(useAt(n, atHome, [timeAtTheComputer])),
    );

    const texts = textsOfTheEditScreen(popup, n);

    assert.deepEqual(texts.slice(texts.indexOf(lastUsed)), [
      lastUsed,
      when,
      usedFrom,
      from,
    ]);
  });

test("the edit screen of a key of Neon that a computer alone used does not say that no use is recorded", async () => {
  const n = { ...keyOfNeonUsedAt("2026-12-26T12:00"), uses: [] };
  const popup = await popupWith([n, makerOfNeon()], read());
  assert.ok(textsOfTheEditScreen(popup, n).includes(noUseYet));

  popup.takeTheComputers(read(useAt(n, atHome, ["2026-12-26T14:55"])));

  const texts = textsOfTheEditScreen(popup, n);
  assert.ok(texts.includes(atHome));
  assert.equal(texts.includes(noUseYet), false);
});

test("the record lists the uses at computers and the lines of Neon by their day, the newest first, with how often a computer used a key", async () => {
  const n = keyOfNeonUsedAt("2026-12-25T12:30");
  const gemini = keyOf("gemini-api", "value of gemini-api");
  const popup = await popupWith(
    [claude, gemini, n, makerOfNeon()],
    read(
      useAt(claude, atHome, ["2026-12-24T18:00"]),
      useAt(claude, atWork, ["2026-12-25T11:05"]),
      useAt(claude, atHome, [
        "2026-12-25T09:12",
        "2026-12-25T14:40",
        countOfUses.of(14),
      ]),
      useAt(gemini, atHome, [
        "2026-12-25T08:30",
        "2026-12-25T08:30",
        countOfUses.of(3),
      ]),
    ),
  );

  assert.deepEqual(textsOfTheRecord(popup, null), [
    whatTheComputersTell,
    whatNeonTells,
    "어제",
    "claude-api",
    atHome,
    "오전 9시 12분부터 오후 2시 40분까지 14번",
    "neon-chat",
    aServer,
    "오후 12시 30분",
    "claude-api",
    atWork,
    "오전 11시 5분",
    "gemini-api",
    atHome,
    "오전 8시 30분 3번",
    "12월 24일",
    "claude-api",
    atHome,
    "오후 6시",
  ]);
});

test("the record of a connected account says what the computers tell, and that of a key of Neon alone what Neon tells", async () => {
  const n = keyOfNeonUsedAt("2026-12-25T08:30");
  const withoutALine = { ...n, uses: [] };
  const ofAll = await popupWith([claude, withoutALine], read());
  const ofOne = await popupWith(
    [claude, n],
    read(useAt(claude, atHome, ["2026-12-25T09:12"])),
  );
  const ofNeonAtAComputer = await popupWith(
    [n],
    read(useAt(n, atHome, ["2026-12-25T09:12"])),
  );
  const sentencesOf = (texts: string[]) =>
    texts.filter((text) =>
      [whatTheComputersTell, whatNeonTells, noLineYet].includes(text),
    );

  assert.deepEqual(
    [
      textsOfTheRecord(ofAll, null),
      textsOfTheRecord(ofOne, claude),
      textsOfTheRecord(ofOne, n),
      textsOfTheRecord(ofNeonAtAComputer, n),
    ].map(sentencesOf),
    [
      [whatTheComputersTell, noLineYet],
      [whatTheComputersTell],
      [whatNeonTells],
      [whatTheComputersTell, whatNeonTells],
    ],
  );
});

for (const [kind, sentence] of [
  ["reading", reading],
  ["unread", notRead],
] as const)
  test(`the record says that the uses at the computers are ${kind}, keeps the lines of Neon, and does not say that nothing is recorded`, async () => {
    const n = keyOfNeonUsedAt("2026-12-25T08:30");

    const withALine = await popupWith([claude, n], { kind });
    const withoutALine = await popupWith([claude], { kind });

    assert.deepEqual(textsOfTheRecord(withALine, null), [
      whatTheComputersTell,
      sentence,
      whatNeonTells,
      "어제",
      "neon-chat",
      aServer,
      "오전 8시 30분",
    ]);
    assert.deepEqual(textsOfTheRecord(withoutALine, null), [
      whatTheComputersTell,
      sentence,
    ]);
    assert.ok(textsOfTheRecord(withALine, n).includes(sentence));
  });

test("the edit screen does not say that no use is recorded before the uses at the computers were read, and says when they were not read", async () => {
  const n = { ...keyOfNeonUsedAt("2026-12-26T12:00"), uses: [] };
  const entries = [claude, n, makerOfNeon()];

  const whileReading = await popupWith(entries, { kind: "reading" });
  const withoutAnAnswer = await popupWith(entries, { kind: "unread" });

  const ofBoth = (popup: typeof whileReading) =>
    [claude, n].map((entry) =>
      textsOfTheEditScreen(popup, entry).filter((text) =>
        [noUseYet, notRead].includes(text),
      ),
    );
  assert.deepEqual(ofBoth(whileReading), [[], []]);
  assert.deepEqual(ofBoth(withoutAnAnswer), [[notRead], [notRead]]);
});

test("a use at a computer from before the value of a key was changed is a use of the key", async () => {
  const changed = { ...claude, passwordChangedAt: timeOf("2026-12-26T14:00") };

  const popup = await popupWith(
    [changed],
    read(useAt(claude, atHome, ["2026-12-25T14:00"])),
  );

  assert.deepEqual(textsOfTheEditScreen(popup, changed), [
    "바꾼 때",
    "1시간 전",
    lastUsed,
    "1일 전",
    usedFrom,
    atHome,
  ]);
});

test("the record shows no use of a key that the vault does not hold in use", async () => {
  const deleted = keyOf("second", "value of second");

  const moved = { ...keyOf("third", "value of third"), movedTo: claude.id };

  const popup = await popupWith(
    [claude, moved],
    read(
      useAt(claude, atHome, ["2026-12-25T09:12"]),
      useAt(deleted, atHome, ["2026-12-25T10:00"]),
      useAt(moved, atHome, ["2026-12-25T11:00"]),
    ),
  );

  assert.deepEqual(textsOfTheRecord(popup, null), [
    whatTheComputersTell,
    "어제",
    "claude-api",
    atHome,
    "오전 9시 12분",
  ]);
});

test("the record of two accounts holds the lines of both and says each sentence once", async () => {
  const other = keyOf("other", "value of other");
  const one = await popupWith(
    [claude],
    read(useAt(claude, atWork, ["2026-12-26T11:05"])),
  );
  const two = await popupWith(
    [other],
    read(useAt(other, atHome, ["2026-12-26T09:12"])),
  );

  assert.deepEqual(textsOfTheRecord(one.with([two]), null), [
    whatTheComputersTell,
    "오늘",
    "claude-api",
    atWork,
    "오전 11시 5분",
    "other",
    atHome,
    "오전 9시 12분",
  ]);
  two.takeTheComputers({ kind: "unread" });
  assert.deepEqual(textsOfTheRecord(one.with([two]), null).slice(0, 3), [
    whatTheComputersTell,
    notRead,
    "오늘",
  ]);
});

test("a key with a use at a computer has a record of its own, and another key has none", async () => {
  const other = keyOf("other", "value of other");

  const popup = await popupWith(
    [claude, other],
    read(useAt(claude, atHome, ["2026-12-25T09:12"])),
  );

  assert.deepEqual(
    [claude, other].map((entry) => popup.hasALineOf(entry)),
    [true, false],
  );
});
