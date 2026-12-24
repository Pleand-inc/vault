import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import type { TestContext } from "node:test";

import { SightOfTheQuestion } from "chrome-vault/popup/sight-of-the-question";
import { pixelRatio } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { kindOf, plain } from "code-checks/values/kind";
import type { Kind } from "code-checks/values/kind";
import { upToOne } from "code-checks/values/sets";
import { milliseconds } from "code-checks/values/time";
import type { Milliseconds } from "code-checks/values/time";

const partInSight = kindOf(["partInSight"], upToOne);

interface Report {
  intersectionRatio: Kind<typeof partInSight>;
  isVisible: boolean;
}

const whole = { intersectionRatio: partInSight.of(1), isVisible: true };
const covered = { intersectionRatio: partInSight.of(1), isVisible: false };
const cutOff = { intersectionRatio: partInSight.of(0.9), isVisible: true };

const chrome = {
  now: 0,
  reports: new Array<Report>(),
};

class ObserverOfTheTests {
  readonly observe = () => undefined;
  readonly takeRecords = () => chrome.reports.splice(0);
}

Object.assign(globalThis, {
  IntersectionObserver: ObserverOfTheTests,
  devicePixelRatio: 2,
});

beforeEach(() => {
  chrome.now = 0;
  chrome.reports.length = 0;
});

function sightOf(t: TestContext, pixelRatioOfThePage = pixelRatio.of(2)) {
  t.mock.method(performance, "now", () => chrome.now);
  const sight = new SightOfTheQuestion(z.custom<Element>().parse({}));
  sight.takeThePixelRatio(pixelRatioOfThePage);
  return {
    sight,
    isWholeAt: (time: Milliseconds, ...reports: Report[]) => {
      chrome.now = plain(time);
      chrome.reports.push(...reports);
      return sight.isWhole();
    },
  };
}

const after = milliseconds.of;

test("a question counts as seen from 500 milliseconds after Chrome reported it whole", (t) => {
  const { isWholeAt } = sightOf(t);

  assert.equal(isWholeAt(after(100), whole), false);
  assert.equal(isWholeAt(after(599)), false);
  assert.equal(isWholeAt(after(600)), true);
});

test("the 500 milliseconds begin again after the question was covered or cut off", (t) => {
  for (const hidden of [covered, cutOff]) {
    const { isWholeAt } = sightOf(t);

    isWholeAt(after(0), whole);
    assert.equal(isWholeAt(after(700), hidden), false);
    assert.equal(isWholeAt(after(800), whole), false);
    assert.equal(isWholeAt(after(1299)), false);
    assert.equal(isWholeAt(after(1300)), true);
  }
});

test("the 500 milliseconds begin again when the question shows something else", (t) => {
  const { sight, isWholeAt } = sightOf(t);

  isWholeAt(after(0), whole);
  assert.equal(isWholeAt(after(600)), true);
  sight.beginAnew();
  assert.equal(isWholeAt(after(1099)), false);
  assert.equal(isWholeAt(after(1100)), true);
});

test("a question that is drawn smaller than its page does not count as seen", (t) => {
  const { isWholeAt } = sightOf(t, pixelRatio.of(2.2));

  isWholeAt(after(0), whole);
  assert.equal(isWholeAt(after(600)), false);
});
