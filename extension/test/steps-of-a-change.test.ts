import assert from "node:assert/strict";
import { test } from "node:test";

import type { AnswerOfAPage } from "chrome-vault/src/act-in-a-page";
import { moment } from "chrome-vault/src/kinds-of-numbers";
import type { Moment } from "chrome-vault/src/kinds-of-numbers";
import { StepsOfAChange } from "chrome-vault/src/steps-of-a-change";
import type {
  ActWithALimit,
  AddressOfATab,
  StandOfTheLogin,
} from "chrome-vault/src/steps-of-a-change";
import { addressOfTheTestSite } from "chrome-vault/test/changing-devices";
import { recipeOfTheTestSite } from "chrome-vault/test/recipes-of-the-tests";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";
import type { Milliseconds } from "code-checks/values/time";

const second = 1_000;

const minute = 60 * second;

interface PageOfTheTests {
  comesAfter?: Milliseconds;
  sleepsWhenItComes?: Milliseconds;
  locksWhenItComes?: boolean;
}

function changeWithAPageThat({
  comesAfter = milliseconds.of(0),
  sleepsWhenItComes = milliseconds.of(0),
  locksWhenItComes = false,
}: PageOfTheTests) {
  let now = 0;
  let isOpen = true;
  let waitingSince: Moment | undefined;
  const pressed = new Array<string>();
  const change = new StepsOfAChange({
    recipe: recipeOfTheTestSite(),
    values: { userName: "a", presentPassword: "b", newPassword: "c" },
    since: moment.of(0),
    now: () => moment.of(now),
    wait: async (waited) => {
      now += plain(waited);
    },
    isOpen: async () => isOpen,
    standOfTheLogin: async () => "as-found" satisfies StandOfTheLogin,
    tab: {
      async open() {},
      async close() {},
      shows: async () =>
        ({
          kind: "shown",
          address: addressOfTheTestSite,
        }) satisfies AddressOfATab,
      async acts({ act }: ActWithALimit) {
        if (act.kind === "press" && act.isToClick) pressed.push(act.selector);
        if (act.kind !== "look" || !("text" in act.thing))
          return "done" satisfies AnswerOfAPage;
        if (act.thing.text !== "새 비밀번호를 정해 주세요")
          return "done" satisfies AnswerOfAPage;
        waitingSince ??= moment.of(now);
        if (now - plain(waitingSince) < plain(comesAfter))
          return "waits" satisfies AnswerOfAPage;
        now += plain(sleepsWhenItComes);
        isOpen = !locksWhenItComes;
        return "done" satisfies AnswerOfAPage;
      },
    },
  });
  return { change, pressed };
}

test("no step begins later than 10 minutes after the change, and the one that would is the one that failed", async () => {
  const inTime = changeWithAPageThat({
    sleepsWhenItComes: milliseconds.of(10 * minute),
  });
  const tooLate = changeWithAPageThat({
    sleepsWhenItComes: milliseconds.of(10 * minute + 1),
  });

  assert.deepEqual(await inTime.change.run(), { kind: "taken" });
  assert.deepEqual(await tooLate.change.run(), { kind: "failed", step: 8 });
  assert.deepEqual(tooLate.pressed, ["#sign-in"]);
});

test("a change whose vault locks is cut before its next step", async () => {
  const { change, pressed } = changeWithAPageThat({ locksWhenItComes: true });

  assert.deepEqual(await change.run(), { kind: "cut" });
  assert.deepEqual(pressed, ["#sign-in"]);
});

test("a page that comes 29 seconds after its step began is waited for, and one that comes after 31 seconds is not", async () => {
  const late = changeWithAPageThat({
    comesAfter: milliseconds.of(29 * second),
  });
  const tooLate = changeWithAPageThat({
    comesAfter: milliseconds.of(31 * second),
  });

  assert.deepEqual(await late.change.run(), { kind: "taken" });
  assert.deepEqual(late.pressed, ["#sign-in", "#change"]);
  assert.deepEqual(await tooLate.change.run(), { kind: "failed", step: 7 });
  assert.deepEqual(tooLate.pressed, ["#sign-in"]);
});
