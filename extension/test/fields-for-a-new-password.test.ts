import assert from "node:assert/strict";
import { test } from "node:test";

import { fieldsForTheNewAmong } from "chrome-vault/src/fields-for-a-new-password";
import type { MarkOfAPassword } from "chrome-vault/src/fields-for-a-new-password";
import { lengthOfAPassword } from "chrome-vault/src/kinds-of-numbers";
import {
  lengthThatFits,
  rulesOfAMadePassword,
} from "chrome-vault/src/rules-of-a-made-password";

const markOf = new Map<string, MarkOfAPassword>([
  ["n", "new"],
  ["c", "present"],
  ["-", "none"],
]);

const placesOfTheFields = {
  n: [1],
  "n n": [1, 2],
  "n -": [1, 2],
  "- n n": [2, 3],
  "c n n": [2, 3],
  "n c": [1],
  "c -": [2],
  "- c": [1],
  "c - -": [2, 3],
  "- -": [1, 2],
  "- - -": [2, 3],
  "-": [],
  c: [],
  "- - - -": [],
};

test("the fields for a new password are told by their marks, and by their number where none has one", () => {
  for (const [form, places] of Object.entries(placesOfTheFields)) {
    const fields = form
      .split(" ")
      .map((letter, at) => ({ place: at + 1, mark: markOf.get(letter) }));

    const found = fieldsForTheNewAmong(fields, ({ mark = "none" }) => mark);

    assert.deepEqual(
      found.map(({ place }) => place),
      places,
      form,
    );
  }
});

const withoutALimit = { maxLength: -1 };

test("a made password is as long as the shortest field takes, and none is made below twelve characters", () => {
  assert.equal(
    lengthThatFits([withoutALimit, { maxLength: 20 }]),
    rulesOfAMadePassword.length,
  );
  assert.equal(
    lengthThatFits([{ maxLength: 20 }, { maxLength: 12 }]),
    lengthOfAPassword.of(12),
  );
  assert.equal(lengthThatFits([withoutALimit, { maxLength: 11 }]), null);
});
