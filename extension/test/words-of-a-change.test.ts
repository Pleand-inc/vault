import assert from "node:assert/strict";
import { test } from "node:test";

import {
  countOfTries,
  step as stepKind,
} from "chrome-vault/src/kinds-of-numbers";
import type { CountOfTries, Step } from "chrome-vault/src/kinds-of-numbers";
import { marksOfTheRow } from "chrome-vault/src/places-of-an-entry";
import type { Entry } from "chrome-vault/src/vault";
import {
  howTheChangeStands,
  keptUntil,
} from "chrome-vault/src/words-of-a-change";
import type { PlaceOfTheChanges } from "chrome-vault/src/words-of-a-change";
import { loginThatIsDue, oneDay } from "chrome-vault/test/changing-devices";
import {
  recipesOfTheTests,
  shopsOfTheTests,
} from "chrome-vault/test/recipes-of-the-tests";
import { kindOf, plain } from "code-checks/values/kind";
import type { Kind } from "code-checks/values/kind";
import { finite } from "code-checks/values/sets";

const now = new Date(2026, 11, 22, 18, 30);
const at = new Date(2026, 11, 22, 15).toISOString();
const minutesAgo = kindOf(["minutesAgo"], finite);

type MinutesAgo = Kind<typeof minutesAgo>;

const timeBefore = (ago: MinutesAgo) =>
  new Date(now.getTime() - plain(ago) * 60_000).toISOString();
const beingSetFor = (ago: MinutesAgo) => ({
  passwordBeingSet: { password: "new-secret-2", since: timeBefore(ago) },
});

const beingSetForFifteen = beingSetFor(minutesAgo.of(15));
const beingSetForFourteen = beingSetFor(minutesAgo.of(14));

const x = loginThatIsDue({
  passwordChangedAt: timeBefore(minutesAgo.of(3 * 24 * 60)),
});

const place = {
  entries: [x],
  recipes: recipesOfTheTests,
  isConnected: true,
} satisfies PlaceOfTheChanges;

const sentenceOf = (
  fields: Partial<Entry>,
  other: Partial<PlaceOfTheChanges> = {},
) => howTheChangeStands({ ...x, ...fields }, { ...place, ...other }, now);

const failed = (count: CountOfTries, step?: Step) => ({
  changeFailure: { at, count, ...(step !== undefined && { step }) },
});

const once = failed(countOfTries.of(1));
const fourTimes = failed(countOfTries.of(4));
const twiceAtTheFifthStep = failed(countOfTries.of(2), stepKind.of(5));
const threeTimesAtTheFifthStep = failed(countOfTries.of(3), stepKind.of(5));

const notConnected = { isConnected: false };
const shared = { entries: [x, { ...x, id: "same" }] };

test("the screen tells the first state that holds of the change of a login", () => {
  const { passwordChangedAt: _changedAt, ...never } = x;

  assert.equal(
    sentenceOf(
      { ...beingSetForFifteen, ...threeTimesAtTheFifthStep },
      { ...notConnected, ...shared },
    ),
    null,
  );
  assert.equal(
    sentenceOf(
      { ...beingSetForFourteen, ...threeTimesAtTheFifthStep },
      { ...notConnected, ...shared },
    ),
    "지금 비밀번호를 바꾸고 있어요",
  );
  assert.equal(
    sentenceOf(threeTimesAtTheFifthStep, { ...notConnected, ...shared }),
    "세 번 이어서 바꾸지 못해서 멈췄어요 (5번째 단계). 사이트에서 비밀번호를 바꾼 뒤 '비밀번호'에 입력해 주세요",
  );
  assert.equal(
    sentenceOf(twiceAtTheFifthStep, { ...notConnected, ...shared }),
    "사이트와 아이디가 같은 항목이 또 있어서 바꾸지 않아요. 하나만 남겨 주세요",
  );
  assert.equal(
    sentenceOf(twiceAtTheFifthStep, notConnected),
    "이 기기가 계정에 연결되어 있지 않아서 바꾸지 않아요. 계정에 연결해 주세요",
  );
  assert.equal(
    sentenceOf(twiceAtTheFifthStep),
    "지난번에 바꾸지 못했어요 (5번째 단계). 12월 23일 오후 3시 뒤에 다시 바꿔요",
  );
  assert.equal(sentenceOf({}), "마지막으로 바꾼 때: 3일 전");
  assert.equal(
    sentenceOf({
      passwordChangedAt: new Date(2026, 9, 7, 9).toISOString(),
    }),
    "마지막으로 바꾼 때: 10월 7일",
  );
  assert.equal(howTheChangeStands(never, place, now), "곧 처음으로 바꿔요");
});

test("a failure without a step names none", () => {
  assert.equal(
    sentenceOf(once),
    "지난번에 바꾸지 못했어요. 12월 23일 오후 3시 뒤에 다시 바꿔요",
  );
  assert.equal(
    sentenceOf(fourTimes),
    "세 번 이어서 바꾸지 못해서 멈췄어요. 사이트에서 비밀번호를 바꾼 뒤 '비밀번호'에 입력해 주세요",
  );
});

test("the screen tells no state of the change of a login of a shop of a customer", () => {
  for (const shop of shopsOfTheTests)
    for (const fields of [
      { title: `관리자 ${shop.toUpperCase()}` },
      { notes: `첫 줄\n${shop} 관리자` },
    ])
      assert.equal(sentenceOf({ ...fields, ...once }), null);
});

const nextTryAfter = (moment: Date) =>
  sentenceOf({ changeFailure: { at: moment.toISOString(), count: 1 } })
    ?.replace("지난번에 바꾸지 못했어요. ", "")
    .replace(" 뒤에 다시 바꿔요", "");

test("the time of the next try has its minutes where there are some, and noon and midnight as twelve", () => {
  assert.equal(
    nextTryAfter(new Date(2026, 11, 22, 9, 5)),
    "12월 23일 오전 9시 5분",
  );
  assert.equal(nextTryAfter(new Date(2026, 11, 22, 12)), "12월 23일 오후 12시");
  assert.equal(
    nextTryAfter(new Date(2026, 11, 31, 0, 10)),
    "2027년 1월 1일 오전 12시 10분",
  );
});

test("the screen of a device without the words of the shops tells no state of a change", () => {
  assert.equal(sentenceOf(once, { recipes: null }), null);
});

test("a login without a change, one that no recipe serves and one without a password have no sentence", () => {
  const { change: _change, ...off } = x;
  const { passwordChangedAt: _changedAt, ...never } = off;

  assert.equal(howTheChangeStands(off, place, now), null);
  assert.equal(howTheChangeStands(never, place, now), null);
  assert.equal(sentenceOf({ password: "" }), null);
  assert.equal(sentenceOf({ url: "https://www.example.com" }), null);
});

test("the date of a kept password has its year when that is not this year", () => {
  const until = new Date(2027, 0, 21, 12);

  assert.equal(keptUntil(until, now), "2027년 1월 21일까지");
  assert.equal(keptUntil(until, new Date(2027, 0, 2)), "1월 21일까지");
});

const markOf = (entry: Entry) => marksOfTheRow(entry, [], now).password;

test("the list marks an unsure password alone, one that is being set with nothing further, and one to be changed as before", () => {
  const marked = { ...x, passwordToChangeSince: timeBefore(minutesAgo.of(60)) };

  assert.equal(
    markOf({ ...marked, ...beingSetForFifteen }),
    "비밀번호를 확인해 주세요",
  );
  assert.equal(markOf({ ...x, ...beingSetForFourteen }), null);
  assert.equal(markOf(marked), "비밀번호를 바꿔 주세요");
});

test("a time before which a password counts as being set reaches 15 minutes to both sides of the clock", () => {
  const marks = [-16, -14, 14, 15, oneDay / 60_000].map((minutes) =>
    markOf({ ...x, ...beingSetFor(minutesAgo.of(minutes)) }),
  );

  assert.deepEqual(marks, [
    "비밀번호를 확인해 주세요",
    null,
    null,
    "비밀번호를 확인해 주세요",
    "비밀번호를 확인해 주세요",
  ]);
});
