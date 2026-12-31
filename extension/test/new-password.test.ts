import assert from "node:assert/strict";
import { test } from "node:test";

import { lengthOfAPassword } from "chrome-vault/src/kinds-of-numbers";
import { newPasswordFor } from "chrome-vault/src/new-password";
import type { Recipe } from "chrome-vault/src/recipes";

const twelve = lengthOfAPassword.of(12);

const everySet = {
  length: twelve,
  sets: ["lower", "upper", "digits"],
  symbols: "!-_",
} satisfies Recipe["password"];

const aThousandFor = (rules: Recipe["password"]) =>
  Array.from({ length: 1000 }, () => newPasswordFor(rules));

const charactersIn = (passwords: string[]) =>
  [...new Set(passwords.join(""))].toSorted().join("");

test("a thousand passwords have the length, one character or more of each set, no other character, and each that is allowed", () => {
  const ofEachSet = aThousandFor(everySet);
  const lower = aThousandFor({ length: twelve, sets: ["lower"] });

  for (const password of ofEachSet) {
    assert.match(password, /^[a-zA-Z0-9!_-]{12}$/u);
    for (const group of [/[a-z]/u, /[A-Z]/u, /\d/u, /[!_-]/u])
      assert.match(password, group);
  }
  for (const password of lower) assert.match(password, /^[a-z]{12}$/u);
  assert.equal(new Set([...ofEachSet, ...lower]).size, 2000);
  assert.equal(charactersIn(ofEachSet).length, 26 + 26 + 10 + 3);
  assert.equal(charactersIn(lower), "abcdefghijklmnopqrstuvwxyz");
});

const starts = { first: 0, other: 3 };

type Start = keyof typeof starts;

test("each random choice comes from crypto.getRandomValues", (t) => {
  t.mock.method(Math, "random", () => {
    throw new Error("Math.random was asked");
  });
  let next = 0;
  let asked = 0;
  t.mock.method(crypto, "getRandomValues", (bytes: Uint8Array) => {
    next += 7;
    asked += 1;
    return bytes.fill(next % 251);
  });
  const madeFrom = (start: Start) => {
    next = starts[start];
    asked = 0;
    const made = newPasswordFor(everySet);
    assert.ok(asked >= made.length);
    return made;
  };

  const first = madeFrom("first");

  assert.equal(madeFrom("first"), first);
  assert.notEqual(madeFrom("other"), first);
});
