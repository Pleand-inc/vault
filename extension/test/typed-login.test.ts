import assert from "node:assert/strict";
import { test } from "node:test";

import type { LoginOfAPage } from "chrome-vault/src/logins-of-a-page";
import {
  isHeld,
  isOneQuestion,
  passwordMeantBy,
  whatToAsk,
} from "chrome-vault/src/typed-login";
import type { TypedLogin } from "chrome-vault/src/typed-login";
import type { Entry } from "chrome-vault/src/vault";

const page = "https://login.example.co.kr";
const now = new Date("2026-12-31T03:00:00.000Z");
const idOfAFurtherFile = "f0f0";

const fieldsOf = (row: string) =>
  row.split(" ").map((written) => ({
    value: written.replace("*", ""),
    isNew: written.endsWith("*"),
  }));

const typed = (username: string, password: string, present?: string) =>
  ({
    page,
    username,
    password,
    present: present ?? null,
  }) satisfies TypedLogin;

const held = (username: string, password: string, more: Partial<Entry> = {}) =>
  ({
    vault: null,
    entry: { id: `${username}-${password}`, username, password, ...more },
  }) satisfies LoginOfAPage;

const asked = (login: TypedLogin, logins: LoginOfAPage[]) => {
  const asks = whatToAsk(login, logins, now);
  return asks?.kind === "change" ? `change ${asks.id}` : (asks?.kind ?? "none");
};

const whose = (login: TypedLogin, logins: LoginOfAPage[]) =>
  whatToAsk(login, logins, now)?.whose;

test("the filled fields of a form tell the password and the present one", () => {
  const forms = {
    a: ["a", null],
    "a a": ["a", null],
    "a b": ["b", "a"],
    "a b b": ["b", "a"],
    "a a a": ["a", null],
    "a b c": null,
    "a a b": null,
    "a a a a": null,
    "b*": ["b", null],
    "b* b*": ["b", null],
    "b* b": ["b", null],
    "a b* b*": ["b", "a"],
    "b* c*": null,
  };
  for (const [row, meant] of Object.entries(forms)) {
    const taken = passwordMeantBy(fieldsOf(row));
    assert.deepEqual(taken && [taken.password, taken.present], meant, row);
  }
  assert.equal(passwordMeantBy([]), null);
});

test("a login is asked about by its user name without regard to case", () => {
  const logins = [held("kim", "one")];

  assert.equal(asked(typed("kim", "one"), logins), "none");
  assert.equal(asked(typed("KIM", "one"), logins), "none");
  assert.equal(asked(typed("lee", "one"), logins), "keep");
  assert.equal(asked(typed("kim", "two"), logins), "change kim-one");
  assert.equal(asked(typed("lee", "one"), []), "keep");
});

test("of two logins with one user name none is asked about", () => {
  const logins = [held("kim", "one"), held("Kim", "two")];

  assert.equal(asked(typed("kim", "two"), logins), "none");
  assert.equal(asked(typed("kim", "three"), logins), "none");
});

test("the present password finds the one login that holds it where the user name finds none", () => {
  const logins = [
    held("kim", "one"),
    held("lee", "four"),
    held("park", "four"),
  ];

  assert.equal(asked(typed("", "two", "one"), logins), "change kim-one");
  assert.equal(asked(typed("", "two", "four"), logins), "none");
  assert.equal(asked(typed("", "two", "five"), logins), "none");
  assert.equal(asked(typed("kim", "two", "five"), logins), "change kim-one");
  assert.equal(
    asked(typed("Kim Minji", "two", "one"), logins),
    "change kim-one",
  );
  assert.equal(asked(typed("choi", "two", "five"), logins), "keep");
});

test("a login without a user name is kept only for a page without a login", () => {
  assert.equal(asked(typed("", "two"), []), "keep");
  assert.equal(asked(typed("", "two"), [held("kim", "one")]), "none");
  assert.equal(asked(typed("", "one"), [held("kim", "one")]), "none");
});

test("a login whose password is being changed, or is not settled, is not asked about", () => {
  for (const since of ["2026-12-31T02:59:30.000Z", "2026-12-30T00:00:00.000Z"])
    assert.equal(
      asked(typed("kim", "two"), [
        held("kim", "one", { passwordBeingSet: { password: "three", since } }),
      ]),
      "none",
      since,
    );
});

test("the question names the user name and the host, or the login that it changes", () => {
  const named = { title: "쇼핑몰", url: "https://example.co.kr" };
  assert.equal(whose(typed("kim", "two"), []), "kim · login.example.co.kr");
  assert.equal(whose(typed("", "two"), []), "login.example.co.kr");
  assert.equal(
    whose(typed("KIM", "two"), [held("kim", "one", named)]),
    "쇼핑몰 · kim",
  );
  assert.equal(
    whose(typed("kim", "two"), [held("kim", "one", { url: named.url })]),
    "example.co.kr · kim",
  );
  assert.equal(
    whose(typed("", "two", "one"), [
      { ...held("", "one", named), vault: idOfAFurtherFile },
    ]),
    "쇼핑몰",
  );
});

test("a typed login is held when a login has its password and its user name", () => {
  const logins = [held("kim", "one"), held("lee", "two")];

  assert.equal(isHeld(typed("KIM", "one"), logins), true);
  assert.equal(isHeld(typed("kim", "two"), logins), false);
  assert.equal(isHeld(typed("", "two"), logins), true);
  assert.equal(isHeld(typed("", "three"), logins), false);
});

test("two questions are one when they ask the same of the same login of the same file", () => {
  const keep = { kind: "keep", whose: "kim" } as const;
  const change = {
    kind: "change",
    whose: "kim",
    vault: null,
    id: "one",
  } as const;

  assert.equal(isOneQuestion(keep, { ...keep, whose: "lee" }), true);
  assert.equal(isOneQuestion(change, { ...change, whose: "lee" }), true);
  assert.equal(isOneQuestion(change, { ...change, id: "two" }), false);
  assert.equal(
    isOneQuestion(change, { ...change, vault: idOfAFurtherFile }),
    false,
  );
  assert.equal(isOneQuestion(keep, change), false);
  assert.equal(isOneQuestion(change, keep), false);
  assert.equal(isOneQuestion(null, keep), false);
});
