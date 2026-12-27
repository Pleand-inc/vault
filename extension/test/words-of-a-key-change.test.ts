import assert from "node:assert/strict";
import { test } from "node:test";

import type { ReasonOfAFailure } from "chrome-vault/src/fields-of-a-key-change";
import { marksOfTheRow } from "chrome-vault/src/places-of-an-entry";
import type { Entry } from "chrome-vault/src/vault";
import {
  howTheChangeOfAKeyStands,
  whatIsLeftOfAKey,
} from "chrome-vault/src/words-of-a-key-change";
import type { PlaceOfTheKeys } from "chrome-vault/src/words-of-a-key-change";
import { keyThatIsDue, makerOfTheTests } from "chrome-vault/test/changing-keys";
import { issuersOfTheTests } from "chrome-vault/test/recipes-of-the-tests";

const now = new Date(2026, 11, 26, 18, 30);
const at = new Date(2026, 11, 26, 15).toISOString();
const threeDaysAgo = new Date(2026, 11, 23, 18, 30).toISOString();

const beingMadeSince = (since: Date) => ({
  keyBeingMade: {
    issuer: "test-issuer",
    name: "vault-20261226-0123456789abcdef",
    since: since.toISOString(),
  },
});

const beingMade = beingMadeSince(new Date(2026, 11, 26, 18, 16));
const cutAtFifteenMinutes = beingMadeSince(new Date(2026, 11, 26, 18, 15));

const failed = (why?: ReasonOfAFailure) => ({
  changeFailure: { at, count: 1, ...(why !== undefined && { why }) },
});

const k = keyThatIsDue({ passwordChangedAt: threeDaysAgo });
const m = makerOfTheTests();

const place = {
  entries: [k, m],
  issuers: issuersOfTheTests,
  isConnected: true,
} satisfies PlaceOfTheKeys;

const withoutAMaker = { entries: [k] };
const twoOfTheValue = { entries: [k, { ...k, id: "same" }, m] };

const isChanging = "지금 새 키로 바꾸고 있어요";
const sameValue =
  "값이 같은 항목이 또 있어서 바꾸지 않아요. 하나만 남겨 주세요";
const notConnected =
  "이 기기가 계정에 연결되어 있지 않아서 바꾸지 않아요. 계정에 연결해 주세요";
const noMaker =
  "이 키의 계정에서 새 키를 만들 발급용 키가 없어요. 터미널에서 vault key add --vault --maker로 넣어 주세요";
const refused = "서비스가 지금 키를 받지 않아요. 새 키를 넣어 주세요";
const triesAgain =
  "지난번에 바꾸지 못했어요. 12월 27일 오후 3시 뒤에 다시 바꿔요";

interface State {
  fields?: Partial<Entry>;
  other?: Partial<PlaceOfTheKeys>;
  sentence: string | null;
}

const states = {
  "a key that is being made for 14 minutes": {
    fields: beingMade,
    sentence: isChanging,
  },
  "another entry with the value": { other: twoOfTheValue, sentence: sameValue },
  "a device that is not connected": {
    other: { isConnected: false },
    sentence: notConnected,
  },
  "a file without a maker": { other: withoutAMaker, sentence: noMaker },
  "a failure for want of a maker": {
    fields: failed("no-maker"),
    sentence: noMaker,
  },
  "a failure for a refused key": {
    fields: failed("key-refused"),
    sentence: refused,
  },
  "another failure": { fields: failed(), sentence: triesAgain },
  "a last change three days ago": { sentence: "마지막으로 바꾼 때: 3일 전" },
  "a last change in October": {
    fields: { passwordChangedAt: new Date(2026, 9, 7, 9).toISOString() },
    sentence: "마지막으로 바꾼 때: 10월 7일",
  },
  "no change yet": {
    fields: { passwordChangedAt: undefined },
    sentence: "곧 처음으로 바꿔요",
  },
  "a key that is being made and a failure": {
    fields: { ...beingMade, ...failed() },
    sentence: isChanging,
  },
  "a failure for want of a maker and another entry with the value": {
    fields: failed("no-maker"),
    other: twoOfTheValue,
    sentence: sameValue,
  },
  "a device that is not connected and a file without a maker": {
    other: { ...withoutAMaker, isConnected: false },
    sentence: notConnected,
  },
  "a change that was cut 15 minutes ago and a file without a maker": {
    fields: cutAtFifteenMinutes,
    other: withoutAMaker,
    sentence: noMaker,
  },
  "a key without a period": { fields: { change: undefined }, sentence: null },
  "a key whose change names another issuer": {
    fields: { change: { issuer: "gone", days: 30 } },
    sentence: null,
  },
  "a key with the word of a shop in its name": {
    fields: { title: "SAMPLEMALL1 key", ...failed() },
    sentence: null,
  },
  "a key with the word of a shop in its note": {
    fields: { notes: "of smplst", ...failed() },
    sentence: null,
  },
  "a device without the words of the shops": {
    fields: failed(),
    other: { issuers: null },
    sentence: null,
  },
} satisfies Record<string, State>;

for (const [what, { fields, other, sentence }] of Object.entries<State>(states))
  test(`the edit screen of a key says for ${what}: ${sentence}`, () => {
    assert.equal(
      howTheChangeOfAKeyStands(
        { ...k, ...fields },
        { ...place, ...other },
        now,
      ),
      sentence,
    );
  });

const replaced = {
  issuer: "test-issuer",
  password: "old-key-0",
  until: at,
};

test("the row and the screen of a key tell of a replaced one that the vault could not end, also of a key that no issuer serves", () => {
  for (const url of [k.url, "https://localhost:47320/"]) {
    const tried = {
      ...k,
      url,
      change: undefined,
      keysAtTheIssuer: [{ ...replaced, triedAt: at }],
    } satisfies Entry;

    assert.equal(
      marksOfTheRow(tried, [], now).keyToEnd,
      "전에 쓰던 키를 지워 주세요",
    );
    assert.equal(
      whatIsLeftOfAKey(tried),
      "전에 쓰던 키를 금고가 끝내지 못했어요. 키를 만든 서비스에서 지워 주세요",
    );
  }
});

test("the row and the screen of a key say nothing of a replaced one before its time", () => {
  const changed = { ...k, keysAtTheIssuer: [replaced] } satisfies Entry;

  assert.equal(marksOfTheRow(changed, [], now).keyToEnd, null);
  assert.equal(whatIsLeftOfAKey(changed), null);
});
