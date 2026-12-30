import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import { periodOfTheKeyChange } from "chrome-vault/src/choice-of-a-key-change";
import { saveEntry } from "chrome-vault/src/entry-screens";
import type { FormWithAPlace } from "chrome-vault/src/entry-screens";
import { bothAsTheyStood } from "chrome-vault/src/type-and-confirmation";
import type { Entry } from "chrome-vault/src/vault";
import {
  keyThatIsDue,
  makerOfTheTests,
  oneDeviceWithKeys,
  twoDevicesWithKeys,
} from "chrome-vault/test/changing-keys";
import { entryOf } from "chrome-vault/test/match-devices";
import {
  issuersOfTheTests,
  recipesOfTheTests,
} from "chrome-vault/test/recipes-of-the-tests";

const m = makerOfTheTests();
const at = "2026-12-22T03:00:00.000Z";
const failure = { changeFailure: { at, count: 1 } };

const formOf = (key: Entry, fields: Partial<FormWithAPlace>) =>
  ({
    title: key.title ?? "",
    url: key.url ?? "",
    username: key.username ?? "",
    notes: key.notes ?? "",
    password: "",
    company: key.company ?? null,
    change: {
      chosen: "as-it-stood",
      recipes: recipesOfTheTests,
      issuers: issuersOfTheTests,
    },
    typeAndConfirmation: bothAsTheyStood,
    ...fields,
  }) satisfies FormWithAPlace;

function savedKey(
  key: Entry,
  fields: Partial<FormWithAPlace>,
  change: Partial<FormWithAPlace["change"]> = {},
) {
  const form = formOf(key, fields);
  const saved = saveEntry([key], key.id, {
    ...form,
    change: { ...form.change, ...change },
  }).at(-1);
  assert.ok(saved);
  return saved;
}

const withoutItsTime = ({ updatedAt: _updatedAt, ...rest }: Entry) => rest;

const periodBeside = (key: Entry, ...others: Entry[]) =>
  periodOfTheKeyChange(key, {
    entries: [key, ...others],
    issuers: issuersOfTheTests,
  });

const periods = {
  "without a period": { change: undefined, period: "off" },
  "with 30 days": {
    change: { issuer: "test-issuer", days: 30 },
    period: 30,
  },
  "with 90 days": {
    change: { issuer: "test-issuer", days: 90 },
    period: 90,
  },
  "with the period of another issuer": {
    change: { issuer: "gone", days: 30 },
    period: "off",
  },
} satisfies Record<
  string,
  { change: unknown; period: FormWithAPlace["change"]["chosen"] }
>;

for (const [what, { change, period }] of Object.entries(periods))
  test(`the choice of a key ${what} stands at ${period}`, () => {
    assert.equal(periodBeside(keyThatIsDue({ change }), m), period);
  });

const withoutAPeriod = { change: undefined };

const keysWithoutTheChoice = {
  "a maker": [m],
  "a key of a host that the issuer does not serve": [
    keyThatIsDue({ url: "https://localhost:47320/" }),
    m,
  ],
  "a key with the scheme sigv4": [keyThatIsDue({ scheme: "sigv4" }), m],
  "a key without a period in a file without a maker": [
    keyThatIsDue(withoutAPeriod),
  ],
  "a key without a period whose one maker is of a company": [
    keyThatIsDue(withoutAPeriod),
    makerOfTheTests({ company: randomUUID() }),
  ],
  "a key with the word of a shop in its name": [
    keyThatIsDue({ title: "SAMPLEMALL1 key" }),
    m,
  ],
  "a key with the word of a shop in its note": [
    keyThatIsDue({ notes: "of smplst" }),
    m,
  ],
} satisfies Record<string, [key: Entry, ...others: Entry[]]>;

for (const [what, [key, ...others]] of Object.entries<
  [key: Entry, ...others: Entry[]]
>(keysWithoutTheChoice))
  test(`the edit screen shows no choice for ${what}`, () => {
    assert.equal(periodBeside(key, ...others), null);
  });

test("a key with a period keeps the choice in a file without a maker, and has none on a device without the words of the shops", () => {
  const k = keyThatIsDue();

  assert.equal(periodBeside(k), 30);
  assert.equal(
    periodOfTheKeyChange(k, { entries: [k, m], issuers: null }),
    null,
  );
});

test("a save turns the change of a key on, sets another period and turns it off, each time without the failure, and leaves the other fields", () => {
  const { change: _change, ...key } = keyThatIsDue();

  const on = savedKey(key, {}, { chosen: 30 });
  const longer = savedKey({ ...on, ...failure }, {}, { chosen: 90 });
  const off = savedKey({ ...longer, ...failure }, {}, { chosen: "off" });

  const before = withoutItsTime(key);
  assert.deepEqual(withoutItsTime(on), {
    ...before,
    change: { issuer: "test-issuer", days: 30 },
  });
  assert.deepEqual(withoutItsTime(longer), {
    ...before,
    change: { issuer: "test-issuer", days: 90 },
  });
  assert.deepEqual(withoutItsTime(off), before);
});

test("a save of another note leaves the change of a key and its failure", () => {
  const k = keyThatIsDue(failure);

  assert.deepEqual(withoutItsTime(savedKey(k, { notes: "another" })), {
    ...withoutItsTime(k),
    notes: "another",
  });
});

test("a save that gives a key the word of a shop turns its change off, whichever choice was made", () => {
  for (const chosen of ["as-it-stood", 90] as const) {
    const saved = savedKey(
      keyThatIsDue(failure),
      { notes: "of smplst" },
      { chosen },
    );

    assert.equal("change" in saved, false);
    assert.equal("changeFailure" in saved, false);
  }
});

test("a save on a device without the words of the shops leaves the change of a key", () => {
  const k = keyThatIsDue(failure);

  const saved = savedKey(k, { notes: "of smplst" }, { issuers: null });

  assert.deepEqual(
    [saved.change, saved.changeFailure],
    [k.change, failure.changeFailure],
  );
});

const fieldsOfAChange = {
  ...failure,
  passwordChangedAt: at,
  keyBeingMade: {
    issuer: "test-issuer",
    name: "vault-20261222-0123456789abcdef",
    since: at,
    further: "kept",
  },
  keysAtTheIssuer: [
    { issuer: "test-issuer", password: "old-key-1", id: "1", further: "kept" },
    { issuer: "test-issuer", password: "old-key-0", until: at, triedAt: at },
  ],
};

test("another value that a person gives a key ends its failure and is its last change, leaves the other fields of a change, and the alarm then makes no key", async () => {
  const k = keyThatIsDue(fieldsOfAChange);
  const before = Date.now();

  const saved = savedKey(k, { password: "key-of-the-person" });

  const { password, passwordChangedAt, changeFailure } = saved;
  assert.equal(password, "key-of-the-person");
  assert.ok(Date.parse(String(passwordChangedAt)) >= before);
  assert.equal(changeFailure, undefined);
  assert.deepEqual(
    [saved.change, saved.keyBeingMade, saved.keysAtTheIssuer],
    [k.change, fieldsOfAChange.keyBeingMade, fieldsOfAChange.keysAtTheIssuer],
  );
  const { changes, issuer } = await oneDeviceWithKeys(
    { ...saved, keyBeingMade: undefined, keysAtTheIssuer: undefined },
    m,
  );
  await changes.alarm();
  assert.deepEqual(issuer.linesOf("POST /keys"), []);
});

test("the value that a key holds, typed again, another note and a move to a company leave each field of a change", () => {
  const k = keyThatIsDue(fieldsOfAChange);
  const company = randomUUID();

  for (const fields of [
    { password: "old-key-1" },
    { notes: "another" },
    { company },
  ]) {
    const saved = savedKey(k, fields);

    assert.deepEqual(
      {
        change: saved.change,
        changeFailure: saved.changeFailure,
        passwordChangedAt: saved.passwordChangedAt,
        keyBeingMade: saved.keyBeingMade,
        keysAtTheIssuer: saved.keysAtTheIssuer,
      },
      { change: k.change, ...fieldsOfAChange },
    );
  }
});

test("a save of another entry and a match that takes an entry in leave a key as it was, with a field that the extension does not know inside its fields", async () => {
  const k = keyThatIsDue(fieldsOfAChange);
  const { d1, d2 } = await twoDevicesWithKeys(k, m);
  const taken = entryOf("taken", "password-of-the-taken");
  await d2.add(taken);
  await d2.match();

  await d1.hold(
    saveEntry(await d1.entries(), m.id, formOf(m, { notes: "another" })),
  );
  await d1.match();

  assert.equal((await d1.entryOf(m.id)).notes, "another");
  assert.equal((await d1.entryOf(taken.id)).password, "password-of-the-taken");
  assert.deepEqual(await d1.entryOf(k.id), k);
});
