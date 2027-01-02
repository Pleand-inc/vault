import assert from "node:assert/strict";
import { test } from "node:test";

import * as kinds from "chrome-vault/src/kinds-of-numbers";

const greatest = Number.MAX_SAFE_INTEGER;
const least = Number.MIN_SAFE_INTEGER;

const notANumber = [
  undefined,
  null,
  "1",
  "",
  true,
  1n,
  {},
  [],
  [1],
  new Date(0),
];

const notFinite = [
  Number.NaN,
  Number.POSITIVE_INFINITY,
  Number.NEGATIVE_INFINITY,
];

const wholeNumbersThatAreNotHeldExactly = [greatest + 1, least - 1];

const fractions = [0.5, -0.5, 1.5, 12.5, 100_000.5, 1_700_000_000.5];

const finite = {
  accepted: [
    ...fractions,
    ...wholeNumbersThatAreNotHeldExactly,
    least,
    -1,
    -0,
    0,
    1,
    99_999,
    greatest,
    Number.MAX_VALUE,
  ],
  refused: notFinite,
};

const eachNumber = {
  accepted: [...finite.accepted, ...notFinite],
  refused: [],
};

const outsideOfEachWholeSet = [
  ...notFinite,
  ...fractions,
  ...wholeNumbersThatAreNotHeldExactly,
];

const whole = {
  accepted: [least, -1, -0, 0, 1, greatest],
  refused: outsideOfEachWholeSet,
};

const wholeFromZero = {
  accepted: [-0, 0, 1, greatest],
  refused: [least, -1, ...outsideOfEachWholeSet],
};

const wholeFromOne = {
  accepted: [1, 2, greatest],
  refused: [least, -1, -0, 0, ...outsideOfEachWholeSet],
};

const numbersOf = {
  moment: finite,
  momentOfAPage: finite,
  secondSince1970: finite,
  wholeSecondSince1970: whole,
  versionAnswered: whole,
  version: wholeFromOne,
  generationOrNone: wholeFromZero,
  generation: wholeFromOne,
  countOfEntries: wholeFromZero,
  countOfKeys: wholeFromZero,
  countOfEntriesNotSeen: finite,
  countOfTries: wholeFromOne,
  step: wholeFromOne,
  tab: whole,
  windowOfTheBrowser: whole,
  numberOfACall: eachNumber,
  pixelRatio: {
    accepted: [Number.MIN_VALUE, 0.5, 1, 1.5, 2, Number.MAX_VALUE],
    refused: [...notFinite, -1, -0.5, -0, 0],
  },
  algorithmOfAKey: finite,
  port: finite,
  requestToTheHost: finite,
  minutesUntilTheLock: finite,
  iterations: {
    accepted: [100_000, 600_000, 10_000_000],
    refused: [0, 99_999, 10_000_001, ...outsideOfEachWholeSet],
  },
  lengthOfAPassword: {
    accepted: [12, 13, 64],
    refused: [0, 11, 65, ...outsideOfEachWholeSet],
  },
  countOfCharacters: wholeFromOne,
  countOfBytes: wholeFromZero,
  countOfApprovals: wholeFromZero,
  countOfKeysWithAMark: wholeFromZero,
  countOfUses: wholeFromOne,
  numberOfANeonKey: wholeFromZero,
  countOfAPeriod: wholeFromOne,
  minutesOfAnOpenKey: {
    accepted: [1, 1441, 5_256_000],
    refused: [-1, 0, 5_256_001, ...outsideOfEachWholeSet],
  },
  minutesOfAKey: {
    accepted: [1, 480, 1440],
    refused: [-1, 0, 1441, ...outsideOfEachWholeSet],
  },
  minutesOfAnAskedKey: {
    accepted: [1, 15, 480],
    refused: [-1, 0, 481, ...outsideOfEachWholeSet],
  },
  partOfADate: wholeFromZero,
} satisfies Record<keyof typeof kinds, unknown>;

for (const [name, { accepted, refused }] of Object.entries(numbersOf))
  test(`the kind ${name} holds the numbers of its set and nothing else`, () => {
    const kind = Object.entries(kinds).find(([each]) => each === name)?.[1];

    for (const value of accepted) {
      assert.equal(kind?.is(value), true, String(value));
      assert.equal(kind?.of(value), value);
    }
    for (const value of refused) {
      assert.equal(kind?.is(value), false, String(value));
      assert.throws(() => kind?.of(value), RangeError, String(value));
    }
    for (const [at, value] of notANumber.entries())
      assert.equal(kind?.is(value), false, `${typeof value} at ${at}` as const);
  });
