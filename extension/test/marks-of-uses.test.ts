import assert from "node:assert/strict";
import { test } from "node:test";

import type { Entry } from "chrome-vault/src/vault";
import { timeAgo } from "chrome-vault/test/changing-devices";
import type { TimeAgo } from "chrome-vault/test/changing-devices";
import { keyThatIsDue } from "chrome-vault/test/changing-keys";
import { millisecondsMoved } from "chrome-vault/test/fake-server";
import { entryOf } from "chrome-vault/test/match-devices";
import {
  lineOfOrgOne,
  ofTheProject,
} from "chrome-vault/test/neon-of-the-tests";
import {
  popupAt,
  popupOf,
  textsOfTheEditScreen,
} from "chrome-vault/test/popup-of-uses";
import {
  addressOfNeon,
  alarmAt,
  anotherServer,
  deviceWithNeon,
  givesTheValueOfChatTwo,
  inSeoul,
  isUsedAt,
  keyOfAnotherService,
  keyOfNeon,
  makerOfNeon,
  moveTo,
  oneDay,
  oneHour,
  timeOn,
} from "chrome-vault/test/uses-of-devices";
import type { RunWithNeon } from "chrome-vault/test/uses-of-devices";
import { plain } from "code-checks/values/kind";

const now = new Date("2026-12-26T06:00:00.000Z");
const anHour = timeAgo.of(oneHour);
const changeTheKey = "키를 바꿔 주세요";
const stillUsed = "전에 쓰던 키를 아직 쓰는 곳이 있어요";
const deleteTheKey = "전에 쓰던 키를 지워 주세요";
const howToChange =
  "서비스에서 새 키를 만들어 '비밀번호'에 입력해 주세요. 전에 쓰던 키는 쓰는 곳이 없을 때까지 지우지 말고 두세요";
const changedLongAgo = `바꾼 지 90일이 지났어요. ${howToChange}` as const;
const addedLongAgo = `금고에 넣은 지 90일이 지났어요. ${howToChange}` as const;
const replaceIt =
  "전에 쓰던 키를 아직 쓰는 곳이 있어요. 그곳의 키를 새 키로 바꿔 주세요";
const deleteIt =
  "전에 쓰던 키를 35일 동안 쓴 곳이 없어요. Neon에서 지워 주세요";

const before = (length: TimeAgo) =>
  new Date(now.getTime() - plain(length)).toISOString();

const tenDaysAgo = before(timeAgo.of(10 * oneDay));
const of95DaysAgo = before(timeAgo.of(95 * oneDay));
const of100DaysAgo = before(timeAgo.of(100 * oneDay));
const of200DaysAgo = before(timeAgo.of(200 * oneDay));

const rowOf = async (run: RunWithNeon, entry: Entry) =>
  (await popupOf(run)).marksOnTheRowOf(entry);

const editScreenOf = async (run: RunWithNeon, entry: Entry) =>
  textsOfTheEditScreen(await popupOf(run), entry);

async function withTheKeyBeforeToDelete(n: Entry, maker = makerOfNeon()) {
  const run = await deviceWithNeon(n, maker);
  await run.uses.alarm();
  isUsedAt(run, "2026-12-27T09:00");
  await alarmAt(run, "2026-12-27T10:00");
  moveTo(run.fake, inSeoul("2027-01-01T09:00"));
  await givesTheValueOfChatTwo(run, n.id);
  return run;
}

for (const [days, marks] of [
  [89, []],
  [90, [changeTheKey]],
] as const)
  test(`a key that was made ${days} days ago carries ${marks.length} marks of its age`, async () => {
    const n = keyOfNeon();
    const run = await deviceWithNeon(n, makerOfNeon());
    run.neon.wasMade(
      "key-1",
      new Date(timeOn(run.fake).getTime() - days * oneDay),
    );

    await run.uses.alarm();

    assert.deepEqual(await rowOf(run, n), marks);
    assert.equal(
      (await editScreenOf(run, n)).includes(changedLongAgo),
      marks.length > 0,
    );
  });

test("a key of another service is old by the time of its value, or without it by the time of its entry", async () => {
  const changedLong = keyOfAnotherService("changed long ago", {
    passwordChangedAt: of100DaysAgo,
    createdAt: of200DaysAgo,
  });
  const changedLately = keyOfAnotherService("changed lately", {
    passwordChangedAt: tenDaysAgo,
    createdAt: of200DaysAgo,
  });
  const addedLong = keyOfAnotherService("added long ago", {
    createdAt: of200DaysAgo,
  });
  const withoutATime = keyOfAnotherService("without a time", {});

  const popup = await popupAt(now, [
    changedLong,
    changedLately,
    addedLong,
    withoutATime,
  ]);

  assert.deepEqual(
    [changedLong, changedLately, addedLong, withoutATime].map((key) =>
      popup.marksOnTheRowOf(key),
    ),
    [[changeTheKey], [], [changeTheKey], []],
  );
  assert.ok(textsOfTheEditScreen(popup, changedLong).includes(changedLongAgo));
  assert.ok(textsOfTheEditScreen(popup, addedLong).includes(addedLongAgo));
});

test("a key that Neon made 200 days ago is old in an entry of today", async () => {
  const today = now.toISOString();
  const n = keyOfNeon({ createdAt: today, passwordChangedAt: today });
  const run = await deviceWithNeon(n, makerOfNeon());
  run.neon.wasMade(
    "key-1",
    new Date(timeOn(run.fake).getTime() - 200 * oneDay),
  );
  const rowBefore = await rowOf(run, n);

  await run.uses.alarm();

  assert.deepEqual(rowBefore, []);
  assert.deepEqual(await rowOf(run, n), [changeTheKey]);
});

test("a key of ten days ago in the place of one of 200 days ago is not old", async () => {
  const n = keyOfNeon({ passwordChangedAt: of200DaysAgo });
  const run = await deviceWithNeon(n, makerOfNeon());
  run.neon.wasMade(
    "key-1",
    new Date(timeOn(run.fake).getTime() - 200 * oneDay),
  );
  await run.uses.alarm();
  const rowBefore = await rowOf(run, n);
  await givesTheValueOfChatTwo(run, n.id);

  await run.uses.alarmAfter(anHour);

  assert.deepEqual(rowBefore, [changeTheKey]);
  assert.deepEqual(await rowOf(run, n), []);
});

test("a maker of 200 days ago is old, and a login of that time is not", async () => {
  const maker = makerOfNeon({ createdAt: of200DaysAgo });
  const login = {
    ...entryOf("login", "password of the login"),
    url: addressOfNeon,
    createdAt: of200DaysAgo,
  };

  const popup = await popupAt(now, [maker, login]);

  assert.deepEqual(popup.marksOnTheRowOf(maker), [changeTheKey]);
  assert.deepEqual(popup.marksOnTheRowOf(login), []);
});

test("a key that the vault changes carries no mark of its age", async () => {
  const served = keyThatIsDue({ passwordChangedAt: of95DaysAgo });
  const { change: _, ...byHand } = served;

  const popup = await popupAt(now, [served, { ...byHand, id: "by-hand" }]);

  assert.deepEqual(popup.marksOnTheRowOf(served), []);
  assert.deepEqual(popup.marksOnTheRowOf({ ...byHand, id: "by-hand" }), [
    changeTheKey,
  ]);
});

test("a key before that a server used two hours ago is told on the row and on the edit screen, with its name, the time and the address", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  await run.uses.alarm();
  await givesTheValueOfChatTwo(run, n.id);
  run.fake.advance(millisecondsMoved.of(4 * oneDay - 2 * oneHour));
  run.neon.isUsedFrom("key-1", anotherServer);

  await run.uses.alarmAfter(timeAgo.of(2 * oneHour));

  assert.deepEqual(await rowOf(run, n), [stillUsed]);
  const shown = await editScreenOf(run, n);
  assert.deepEqual(shown.slice(0, 7), [
    replaceIt,
    "Neon의 키 이름",
    "chat-1",
    "마지막으로 쓴 때",
    "2시간 전",
    "쓴 곳",
    anotherServer,
  ]);
});

test("a key before that was last used before the new value is told nowhere", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  await run.uses.alarm();
  isUsedAt(run, "2026-12-27T09:00");
  await alarmAt(run, "2026-12-27T10:00");
  moveTo(run.fake, inSeoul("2026-12-28T09:00"));
  await givesTheValueOfChatTwo(run, n.id);

  await alarmAt(run, "2027-01-01T09:00");

  assert.deepEqual(await rowOf(run, n), []);
  assert.deepEqual(
    (await editScreenOf(run, n)).filter((text) => text.includes("전에 쓰던")),
    [],
  );
});

test("two keys before that are still used are one mark on the row, and each is named on the edit screen", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  await run.uses.alarm();
  await givesTheValueOfChatTwo(run, n.id);
  await run.uses.alarmAfter(anHour);
  run.neon.takes("key-3", ofTheProject, "chat-3");
  await run.device.change(n.id, {
    password: "key-3",
    passwordChangedAt: timeOn(run.fake).toISOString(),
  });
  run.fake.advance(millisecondsMoved.of(oneHour));
  for (const value of ["key-1", "key-2"])
    run.neon.isUsedFrom(value, anotherServer);

  await run.uses.alarmAfter(anHour);

  assert.deepEqual(await rowOf(run, n), [stillUsed]);
  const shown = await editScreenOf(run, n);
  assert.deepEqual(
    shown.filter((text) => text === replaceIt),
    [replaceIt],
  );
  assert.ok(shown.includes("chat-1"));
  assert.ok(shown.includes("chat-2"));
});

for (const [time, mark] of [
  ["08:00", stillUsed],
  ["10:00", deleteTheKey],
] as const)
  test(`a key before that was last used 35 days before 09:00 carries ${mark} after a reading at ${time}`, async () => {
    const n = keyOfNeon();
    const run = await deviceWithNeon(n, makerOfNeon());
    await run.uses.alarm();
    moveTo(run.fake, inSeoul("2027-01-01T09:00"));
    await givesTheValueOfChatTwo(run, n.id);
    isUsedAt(run, "2027-01-03T09:00", anotherServer);
    await alarmAt(run, "2027-01-03T10:00");

    await alarmAt(run, `2027-02-07T${time}`);

    assert.deepEqual(await rowOf(run, n), [mark]);
    const shown = await editScreenOf(run, n);
    assert.equal(shown.includes(deleteIt), mark === deleteTheKey);
    if (mark === deleteTheKey)
      assert.deepEqual(shown.slice(0, 5), [
        deleteIt,
        "Neon의 키 이름",
        "chat-1",
        "마지막으로 쓴 때",
        "1월 3일",
      ]);
  });

for (const [day, marks] of [
  ["2027-02-04", []],
  ["2027-02-06", [deleteTheKey]],
] as const)
  test(`a key before that was never used after the new value of 1 January carries ${marks.length} marks on ${day}`, async () => {
    const n = keyOfNeon();
    const run = await withTheKeyBeforeToDelete(n);

    await alarmAt(run, `${day}T09:00`);

    assert.deepEqual(await rowOf(run, n), marks);
  });

test("a vault that was closed for 40 days asks nobody to delete a key before that is used each day", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  await run.uses.alarm();
  await givesTheValueOfChatTwo(run, n.id);
  await run.uses.alarmAfter(anHour);
  run.fake.advance(millisecondsMoved.of(39 * oneDay));
  run.neon.isUsedFrom("key-1", anotherServer);
  run.fake.advance(millisecondsMoved.of(oneDay));
  const beforeTheAlarm = await rowOf(run, n);

  await run.uses.alarm();

  assert.deepEqual(beforeTheAlarm, []);
  assert.deepEqual(await rowOf(run, n), [stillUsed]);
});

for (const [name, change] of [
  [
    "the maker was taken out",
    async ({ device }: RunWithNeon, maker: Entry) => device.takeOut(maker.id),
  ],
  [
    "Neon tells no last use of the key before",
    async ({ neon }: RunWithNeon) => {
      Object.assign(neon.keyOf("key-1"), { lastUsedAt: null });
    },
  ],
] as const)
  test(`nobody is asked to delete a key before after 40 days when ${name}`, async () => {
    const n = keyOfNeon();
    const maker = makerOfNeon();
    const run = await deviceWithNeon(n, maker);
    await run.uses.alarm();
    await givesTheValueOfChatTwo(run, n.id);
    await run.uses.alarmAfter(anHour);
    await change(run, maker);

    await run.uses.alarmAfter(timeAgo.of(40 * oneDay));

    assert.deepEqual(await rowOf(run, n), []);
  });

for (const [name, days, change] of [
  [
    "the maker was taken out three days ago",
    3,
    async ({ device }: RunWithNeon, maker: Entry) => device.takeOut(maker.id),
  ],
  [
    "the vault was closed for two months and Neon does not answer",
    60,
    async ({ neon }: RunWithNeon) => neon.answersWith(lineOfOrgOne, 503),
  ],
] as const)
  test(`a key before is asked to be deleted no more when ${name}`, async () => {
    const n = keyOfNeon();
    const maker = makerOfNeon();
    const run = await withTheKeyBeforeToDelete(n, maker);
    await alarmAt(run, "2027-02-06T09:00");
    const rowBefore = await rowOf(run, n);
    await change(run, maker);

    await run.uses.alarmAfter(timeAgo.of(days * oneDay));

    assert.deepEqual(rowBefore, [deleteTheKey]);
    assert.equal((await rowOf(run, n)).includes(deleteTheKey), false);
  });

test("the mark to delete a key before stands once on a row that carries it from a change of the key too, after the other marks of the row", async () => {
  const n = keyOfNeon();
  const run = await withTheKeyBeforeToDelete(n);
  await alarmAt(run, "2027-02-06T09:00");
  const popup = await popupOf(run);

  const marks = popup.marksToChangeOnTheRowOf(n, [
    "비밀번호를 바꿔 주세요",
    deleteTheKey,
    null,
  ]);

  assert.deepEqual(marks, ["비밀번호를 바꿔 주세요", deleteTheKey]);
});
