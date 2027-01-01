import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import type { KeySeen, Use } from "chrome-vault/src/uses-of-a-key";
import type { Entry } from "chrome-vault/src/vault";
import { timeAgo } from "chrome-vault/test/changing-devices";
import { millisecondsMoved } from "chrome-vault/test/fake-server";
import { entryOf } from "chrome-vault/test/match-devices";
import { lineOfTheKeysOfAPerson } from "chrome-vault/test/neon-of-the-tests";
import {
  partsOfTheEditScreen,
  partsOfTheRecord,
  popupAt,
  popupOf,
  textsOfTheEditScreen,
  textsOfTheRecord,
} from "chrome-vault/test/popup-of-uses";
import {
  aServer,
  addressOfNeon,
  alarmAt,
  anotherServer,
  deviceWithNeon,
  givesTheValueOfChatTwo,
  isUsedAt,
  keyOfNeon,
  makerOfNeon,
  oneDay,
  oneHour,
  oneMinute,
  timeOf,
  timeOn,
} from "chrome-vault/test/uses-of-devices";
import type { RunWithNeon } from "chrome-vault/test/uses-of-devices";

const now = new Date("2026-12-26T06:00:00.000Z");
const anHour = timeAgo.of(oneHour);
const changed = "바꾼 때";
const added = "금고에 넣은 때";
const lastUsed = "마지막으로 쓴 때";
const usedFrom = "쓴 곳";
const noUseYet = "아직 쓴 기록이 없어요";
const notReadYet = "아직 Neon에서 읽지 못했어요";
const readTwelveDaysAgo = "12일 전에 Neon에서 읽은 내용이에요";
const howToAddAMaker =
  "마지막으로 쓴 때를 보려면 터미널에서 vault key add --vault --maker로 Neon의 개인 키를 넣어 주세요";
const whatTheRecordHolds =
  "Neon에서 1시간마다 마지막으로 쓴 곳을 읽어요. 그 사이에 다른 곳에서 쓴 것은 남지 않아요";
const noLineYet = "아직 기록이 없어요";
const markup = "<img src=x onerror=alert(1)>";
const chatOne = "org-one/101";

const digestOfTheValue = (value: string) =>
  createHash("sha256").update(value).digest("base64url");

const keySeenOf = (value: string, fields: Partial<KeySeen> = {}) =>
  ({
    service: "neon",
    digest: digestOfTheValue(value),
    id: chatOne,
    name: "chat-1",
    ...fields,
  }) satisfies KeySeen;

const lineOf = (first: string, last: string, fields: Partial<Use> = {}) =>
  ({
    key: chatOne,
    name: "chat-1",
    from: aServer,
    day: last.slice(0, 10),
    first: timeOf(first),
    last: timeOf(last),
    ...fields,
  }) satisfies Use;

const editScreenOf = async (run: RunWithNeon, entry: Entry) =>
  textsOfTheEditScreen(await popupOf(run), entry);

const loginAtNeon = () =>
  ({
    ...entryOf("login at Neon", "password of the login"),
    url: addressOfNeon,
  }) satisfies Entry;

test("the edit screen of a key that is used shows when it was made, when it was last used and from where", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  await run.uses.alarm();
  run.fake.advance(millisecondsMoved.of(57 * oneMinute));
  run.neon.isUsedFrom("key-1", aServer);

  await run.uses.alarmAfter(timeAgo.of(3 * oneMinute));

  assert.deepEqual(await editScreenOf(run, n), [
    changed,
    "10일 전",
    lastUsed,
    "3분 전",
    usedFrom,
    aServer,
  ]);
});

test("the edit screen of a key that got a new value shows the time of that value, and no use of the key before", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  await run.uses.alarm();
  isUsedAt(run, "2026-12-27T09:00");
  await alarmAt(run, "2026-12-27T10:00");
  await givesTheValueOfChatTwo(run, n.id);
  run.fake.advance(millisecondsMoved.of(5 * oneMinute));

  assert.deepEqual(await editScreenOf(run, n), [changed, "5분 전", notReadYet]);
});

test("the edit screen of a key that nobody used says that no use is recorded", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());

  await run.uses.alarm();

  assert.deepEqual(await editScreenOf(run, n), [changed, "10일 전", noUseYet]);
});

for (const [name, value, alarms] of [
  ["before the first alarm", "key-1", 0],
  ["whose value Neon refused", "key-refused", 1],
] as const)
  test(`the edit screen of a key ${name} says that it was not read`, async () => {
    const n = keyOfNeon({ password: value });
    const run = await deviceWithNeon(n, makerOfNeon());
    if (alarms > 0) await run.uses.alarm();

    assert.deepEqual(await editScreenOf(run, n), [
      added,
      "25일 전",
      notReadYet,
    ]);
  });

for (const [name, sentences, stop] of [
  [
    "Neon refuses the maker",
    [readTwelveDaysAgo],
    async ({ neon }: RunWithNeon) =>
      neon.answersWith(lineOfTheKeysOfAPerson, 401),
  ],
  [
    "the maker was taken out",
    [readTwelveDaysAgo, howToAddAMaker],
    async ({ device }: RunWithNeon, maker: Entry) => device.takeOut(maker.id),
  ],
] as const)
  test(`the edit screen says from when its content is 12 days after the last reading, when ${name}`, async () => {
    const n = keyOfNeon();
    const maker = makerOfNeon();
    const run = await deviceWithNeon(n, maker);
    await run.uses.alarm();
    run.fake.advance(millisecondsMoved.of(oneHour));
    run.neon.isUsedFrom("key-1", aServer);
    await run.uses.alarmAfter(anHour);
    await run.uses.alarmAfter(timeAgo.of(oneDay));
    await stop(run, maker);

    await run.uses.alarmAfter(timeAgo.of(12 * oneDay));

    assert.deepEqual(await editScreenOf(run, n), [
      changed,
      "23일 전",
      lastUsed,
      "13일 전",
      usedFrom,
      aServer,
      ...sentences,
    ]);
  });

test("the edit screen of a key with the time of its entry alone shows that time", async () => {
  const key = keyOfNeon({
    url: "https://api.example.com/",
    createdAt: new Date(now.getTime() - 5 * oneDay).toISOString(),
  });

  const popup = await popupAt(now, [key]);

  assert.deepEqual(textsOfTheEditScreen(popup, key), [added, "5일 전"]);
});

test("the edit screen of a key of Neon without a maker says how to add one, and that of a key of another service does not", async () => {
  const { createdAt: _, ...n } = keyOfNeon();
  const { createdAt: __, ...other } = keyOfNeon({
    title: "another service",
    url: "https://api.example.com/",
  });

  const popup = await popupAt(now, [n, other]);

  assert.deepEqual(textsOfTheEditScreen(popup, n), [howToAddAMaker]);
  assert.deepEqual(textsOfTheEditScreen(popup, other), []);
});

for (const makers of [[makerOfNeon()], []])
  test(`the edit screen of a login at the address of Neon shows nothing of uses beside ${makers.length} makers`, async () => {
    const login = loginAtNeon();

    const popup = await popupAt(now, [login, ...makers]);

    assert.deepEqual(textsOfTheEditScreen(popup, login), []);
    assert.deepEqual(popup.marksOnTheRowOf(login), []);
  });

test("the record lists the lines of all keys by their day, the newest first, with the key before named", async () => {
  const n = keyOfNeon({
    password: "key-2",
    keysSeen: [
      keySeenOf("key-1", { replacedAt: timeOf("2026-12-25T09:00") }),
      keySeenOf("key-2", { id: "org-one/103", name: "chat-2" }),
    ],
    uses: [
      lineOf("2026-12-26T13:00", "2026-12-26T13:00", { from: anotherServer }),
      lineOf("2026-12-26T09:12", "2026-12-26T14:40", {
        key: "org-one/103",
        name: "chat-2",
      }),
    ],
  });
  const second = keyOfNeon({
    title: "neon-web",
    password: "key-web",
    keysSeen: [keySeenOf("key-web", { id: "org-one/104", name: "web-1" })],
    uses: [
      lineOf("2026-12-25T23:00", "2026-12-25T23:00", {
        key: "org-one/104",
        name: "web-1",
        from: anotherServer,
      }),
    ],
  });

  const popup = await popupAt(now, [n, second, makerOfNeon()]);

  assert.deepEqual(textsOfTheRecord(popup, null), [
    whatTheRecordHolds,
    "오늘",
    "neon-chat",
    aServer,
    "오전 9시 12분부터 오후 2시 40분까지",
    "neon-chat",
    anotherServer,
    "오후 1시",
    "전에 쓰던 키 chat-1",
    "어제",
    "neon-web",
    anotherServer,
    "오후 11시",
  ]);
  assert.deepEqual(textsOfTheRecord(popup, second), [
    whatTheRecordHolds,
    "어제",
    "neon-web",
    anotherServer,
    "오후 11시",
  ]);
  assert.equal(popup.hasALineOf(n), true);
});

const keyReadAt = (time: string) =>
  keyOfNeon({
    keysSeen: [keySeenOf("key-1", { readAt: timeOf(time) })],
  });

test("the screens say from when their content is from two days after the last reading on", async () => {
  const sentence = "2일 전에 Neon에서 읽은 내용이에요";
  const said = new Array<boolean>();

  for (const time of ["2026-12-24T15:00", "2026-12-24T15:01"]) {
    const n = keyReadAt(time);
    const popup = await popupAt(now, [n, makerOfNeon()]);
    said.push(
      textsOfTheEditScreen(popup, n).includes(sentence),
      textsOfTheRecord(popup, null).includes(sentence),
    );
  }

  assert.deepEqual(said, [true, true, false, false]);
});

for (const [name, readAtOfTheOther, sentences] of [
  ["each key was last read 12 days ago", "2026-12-14T15:00", 1],
  ["one of two keys was read today", "2026-12-26T14:00", 0],
] as const)
  test(`the record says from when its content is when ${name}`, async () => {
    const n = keyOfNeon({
      keysSeen: [keySeenOf("key-1", { readAt: timeOf("2026-12-14T14:00") })],
    });
    const other = keyOfNeon({
      title: "neon-web",
      password: "key-web",
      keysSeen: [keySeenOf("key-web", { readAt: timeOf(readAtOfTheOther) })],
    });

    const popup = await popupAt(now, [n, other, makerOfNeon()]);

    assert.equal(
      textsOfTheRecord(popup, null).filter((text) => text === readTwelveDaysAgo)
        .length,
      sentences,
    );
  });

test("the record of a vault with a key and no line says that nothing is recorded, and a vault of logins holds no key", async () => {
  const withAKey = await popupAt(now, [keyOfNeon(), makerOfNeon()]);
  const withLogins = await popupAt(now, [loginAtNeon()]);

  assert.deepEqual(textsOfTheRecord(withAKey, null), [
    whatTheRecordHolds,
    noLineYet,
  ]);
  assert.equal(withAKey.holdsAKey(), true);
  assert.equal(withAKey.hasALineOf(keyOfNeon()), false);
  assert.equal(withLogins.holdsAKey(), false);
});

for (const [name, tell] of [
  [
    "the name of a key",
    ({ neon }: RunWithNeon) => {
      neon.keyOf("key-1").name = markup;
    },
  ],
  [
    "the address of a use",
    ({ neon }: RunWithNeon) => neon.isUsedFrom("key-2", markup),
  ],
] as const)
  test(`markup that Neon tells as ${name} is shown as text, and no element is made of it`, async () => {
    const n = keyOfNeon();
    const run = await deviceWithNeon(n, makerOfNeon());
    await run.uses.alarm();
    await givesTheValueOfChatTwo(run, n.id);
    run.fake.advance(millisecondsMoved.of(oneHour));
    run.neon.isUsedFrom("key-1", anotherServer);
    run.neon.isUsedFrom("key-2", aServer);
    tell(run);
    await run.uses.alarmAfter(anHour);

    const popup = await popupOf(run);
    const parts = [
      ...partsOfTheEditScreen(popup, n),
      ...partsOfTheRecord(popup, null),
    ];

    assert.ok(
      [
        ...textsOfTheEditScreen(popup, n),
        ...textsOfTheRecord(popup, null),
      ].some((text) => text.includes(markup)),
    );
    assert.deepEqual(
      parts.filter(({ tag }) => tag === "img"),
      [],
    );
    assert.equal(
      parts.every(({ tag }) =>
        ["dl", "dt", "dd", "div", "p", "strong", "span", "small"].includes(tag),
      ),
      true,
    );
  });

test("no text of the row, of the edit screen and of the record holds four characters in a row of a value", async () => {
  const values = ["Zq~7p~Lw~2x~", "Hn~4k~Tr~9s~", "Mc~8j~Rf~3g~"];
  const [present = "", before = "", ofTheMaker = ""] = values;
  const n = keyOfNeon({ password: before });
  const run = await deviceWithNeon(n, makerOfNeon({ password: ofTheMaker }));
  run.neon.takes(before, { organization: "org-one" }, "chat-before");
  run.neon.takes(present, { organization: "org-one" }, "chat-present");
  run.neon.takes(ofTheMaker, { person: "person-u" }, "maker");
  await run.uses.alarm();
  await run.device.change(n.id, {
    password: present,
    passwordChangedAt: timeOn(run.fake).toISOString(),
  });
  run.fake.advance(millisecondsMoved.of(oneHour));
  run.neon.isUsedFrom(before, anotherServer);
  run.neon.isUsedFrom(present, aServer);
  await run.uses.alarmAfter(anHour);

  const popup = await popupOf(run);
  const key = await run.device.entryOf(n.id);
  const shown = [
    ...popup.marksOnTheRowOf(n),
    ...textsOfTheEditScreen(popup, n),
    ...textsOfTheRecord(popup, null),
    ...[...partsOfTheEditScreen(popup, n), ...partsOfTheRecord(popup, n)].map(
      ({ className }) => className,
    ),
    JSON.stringify(key.keysSeen),
    JSON.stringify(key.uses),
  ].join("\n");

  assert.ok(shown.includes("chat-before"));
  assert.ok(shown.includes("chat-present"));
  for (const value of values)
    for (let start = 0; start + 4 <= value.length; start += 1)
      assert.equal(shown.includes(value.slice(start, start + 4)), false);
});
