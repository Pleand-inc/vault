import assert from "node:assert/strict";
import { test } from "node:test";

import {
  periodOfTheChange,
  saveEntry,
  withTheUnsurePasswordSettled,
} from "chrome-vault/src/entry-screens";
import type {
  AnswerOfAPerson,
  FormWithAPlace,
} from "chrome-vault/src/entry-screens";
import { passwordBeingSetIn } from "chrome-vault/src/fields-of-a-change";
import { recipesOfADevice } from "chrome-vault/src/recipes";
import { entryAsReceived } from "chrome-vault/src/share";
import { bothAsTheyStood } from "chrome-vault/src/type-and-confirmation";
import { changePassword } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import { wordsOfTheShopsOn } from "chrome-vault/src/words-of-the-shops";
import { answeredWith } from "chrome-vault/test/account-pages";
import {
  addressOfTheTestSite,
  agoFromTheStart,
  oneDeviceWith,
  loginThatIsDue,
  oneDay,
  oneHour,
  startOfTheTests,
  timeAgo,
  twoDevicesWith,
} from "chrome-vault/test/changing-devices";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import {
  entryOf,
  twoDevicesThatMatched,
} from "chrome-vault/test/match-devices";
import type { MatchingDevice } from "chrome-vault/test/match-devices";
import {
  issuersOfTheTests,
  recipeOfTheTestSite,
  recipesOfTheTestsWith,
  shopsOfTheTests,
} from "chrome-vault/test/recipes-of-the-tests";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

const anotherSite = "https://www.example.com";

const siteOfAnotherRecipe = {
  ...recipeOfTheTestSite(),
  hosts: ["www.example.com"],
};

const recipes = recipesOfTheTestsWith({ "another-site": siteOfAnotherRecipe });

const failure = { at: agoFromTheStart(timeAgo.of(oneHour)), count: 1, step: 5 };

const being = {
  password: "new-secret-2",
  since: agoFromTheStart(timeAgo.of(oneHour)),
};

const untilOf = (since: string) =>
  new Date(Date.parse(since) + 30 * oneDay).toISOString();

function savedWith(
  entry: Entry,
  fields: Partial<FormWithAPlace>,
  chosen: FormWithAPlace["change"]["chosen"] = "as-it-stood",
) {
  const [saved] = saveEntry([entry], entry.id, {
    title: entry.title ?? "",
    url: entry.url ?? "",
    username: entry.username ?? "",
    notes: entry.notes ?? "",
    password: "",
    company: entry.company ?? null,
    change: { chosen, recipes, issuers: issuersOfTheTests },
    typeAndConfirmation: bothAsTheyStood,
    ...fields,
  });
  assert.ok(saved);
  return saved;
}

const withoutItsTime = ({ updatedAt: _updatedAt, ...rest }: Entry) => rest;

const withoutTheChange = ({
  change: _change,
  changeFailure: _failure,
  ...rest
}: Entry) => withoutItsTime(rest);

const withoutThePasswordBeingSet = ({
  passwordBeingSet: _being,
  ...rest
}: Entry) => rest;

const pressOn = async (device: MatchingDevice, answer: AnswerOfAPerson) =>
  device.hold(
    withTheUnsurePasswordSettled(
      await device.entries(),
      answer,
      new Date(plain(device.fake.now())),
    ),
  );

test("the choice stands at the period of a login that a recipe serves, and at off without a change or with that of another site", () => {
  const x = loginThatIsDue();

  assert.equal(periodOfTheChange(withoutTheChange(x), recipes), "off");
  assert.equal(periodOfTheChange(x, recipes), 30);
  assert.equal(
    periodOfTheChange(
      { ...x, change: { recipe: "test-site", days: 90 } },
      recipes,
    ),
    90,
  );
  assert.equal(
    periodOfTheChange(
      { ...x, change: { recipe: "another-site", days: 30 } },
      recipes,
    ),
    "off",
  );
});

test("an entry that no recipe serves, one without a user name or a password, a key and a login of a shop of a customer have no choice", () => {
  const withOneOfAShop = recipesOfTheTestsWith({
    "another-site": siteOfAnotherRecipe,
    "of-a-shop": {
      ...recipeOfTheTestSite(),
      hosts: shopsOfTheTests.map((shop) => `${shop.toLowerCase()}.example.com`),
    },
  });
  for (const fields of [
    { url: "http://localhost:47319" },
    { url: "http://127.0.0.1:47318" },
    { url: "https://sub.www.example.com" },
    { username: "" },
    { password: "" },
    { kind: "key", url: "https://localhost:47318/" },
    ...shopsOfTheTests.flatMap((shop) => [
      { username: shop },
      { username: `${shop.toUpperCase()}@example.com` },
      { title: `관리자 ${shop.toUpperCase()}` },
      { notes: `첫 줄\n${shop} 관리자` },
      { notes: shop.toUpperCase() },
      { url: `https://${shop}.example.com` },
    ]),
  ] satisfies Partial<Entry>[])
    for (const login of [
      loginThatIsDue(fields),
      withoutTheChange(loginThatIsDue(fields)),
    ])
      assert.equal(
        periodOfTheChange(login, withOneOfAShop),
        null,
        JSON.stringify(login),
      );
});

test("a save turns the change on, sets another period and turns it off with its failure, and leaves the other fields", () => {
  const login = withoutTheChange(loginThatIsDue());

  const on = savedWith(login, {}, 30);
  const longer = savedWith(on, {}, 90);
  const off = savedWith({ ...longer, changeFailure: failure }, {}, "off");

  assert.deepEqual(withoutItsTime(on), {
    ...login,
    change: { recipe: "test-site", days: 30 },
  });
  assert.deepEqual(withoutItsTime(longer), {
    ...login,
    change: { recipe: "test-site", days: 90 },
  });
  assert.deepEqual(withoutItsTime(off), login);
});

test("a save of another note leaves the change and its failure", () => {
  const x = loginThatIsDue({ changeFailure: failure });

  assert.deepEqual(withoutItsTime(savedWith(x, { notes: "another" })), {
    ...withoutItsTime(x),
    notes: "another",
  });
});

test("a save after which the recipe of the change does not serve the login turns the change off, and the next alarm opens no tab", async () => {
  const x = loginThatIsDue({ changeFailure: failure });
  const { password: _password, ...withoutAPassword } = x;
  for (const saved of [
    savedWith(x, { url: anotherSite }),
    savedWith(x, { url: "https://www.example.net" }),
    savedWith(x, { username: "" }),
    savedWith({ ...withoutAPassword, password: "" }, {}),
    ...shopsOfTheTests.flatMap((shop) => [
      savedWith(x, { title: `관리자 ${shop.toUpperCase()}` }),
      savedWith(x, { notes: `첫 줄\n${shop} 관리자` }, 90),
    ]),
  ]) {
    const { changes } = await oneDeviceWith(saved);
    changes.recipes = recipes.recipes;

    assert.equal("change" in saved, false);
    assert.equal("changeFailure" in saved, false);
    assert.deepEqual(await changes.alarm(), { began: false });
  }
});

test("a device whose server gave it no words shows no choice, and its saves of another note and another address leave the change on both devices of a person", async () => {
  for (const fields of [{ notes: "another" }, { url: anotherSite }]) {
    const x = loginThatIsDue();
    const fake = serverOfTheTests();
    fake.giveTheWords(null);
    const { one: d1, two: d2 } = await twoDevicesThatMatched(fake, [x]);
    const recipesOfD1 = recipesOfADevice(
      await wordsOfTheShopsOn(d1.holder()),
      recipes.recipes,
    );
    assert.equal(periodOfTheChange(x, recipesOfD1), null);

    await d1.hold([
      savedWith(x, {
        ...fields,
        change: {
          chosen: "as-it-stood",
          recipes: recipesOfD1,
          issuers: null,
        },
      }),
    ]);
    await d1.match();
    await d2.match();

    for (const device of [d1, d2])
      assert.deepEqual(withoutItsTime(await device.entryOf(x.id)), {
        ...withoutItsTime(x),
        ...fields,
      });
  }
});

test("a period that is chosen with another address holds the recipe of that address, and none where no recipe serves it", () => {
  const x = loginThatIsDue();

  assert.deepEqual(savedWith(x, { url: anotherSite }, 90).change, {
    recipe: "another-site",
    days: 90,
  });
  assert.equal(
    "change" in savedWith(x, { url: "https://www.example.net" }, 90),
    false,
  );
});

test("a third failure in a row ends with another choice, and the next alarm begins a change", async () => {
  const x = loginThatIsDue({ changeFailure: { ...failure, count: 3 } });
  const saved = savedWith(x, {}, 90);
  const { changes } = await oneDeviceWith({
    ...saved,
    passwordChangedAt: agoFromTheStart(timeAgo.of(91 * oneDay)),
  });

  assert.equal("changeFailure" in saved, false);
  assert.deepEqual(await changes.alarm(), { began: true });
});

test("another password ends what a change left and leaves the choice and the kept passwords, and a change begins 30 days later", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: startOfTheTests });
  const passwordKept = [
    { password: "kept-1", until: agoFromTheStart(timeAgo.of(-oneDay)) },
    { password: "kept-2", until: agoFromTheStart(timeAgo.of(-2 * oneDay)) },
  ];
  const x = loginThatIsDue({ passwordKept });

  const saved = savedWith(
    {
      ...x,
      passwordBeingSet: being,
      changeFailure: { ...failure, count: 3 },
      passwordToChangeSince: failure.at,
    },
    { password: "typed-secret-3" },
  );

  const now = new Date(startOfTheTests).toISOString();
  assert.deepEqual(saved, {
    ...x,
    password: "typed-secret-3",
    passwordChangedAt: now,
    updatedAt: now,
  });
  const { changes, fake } = await oneDeviceWith(saved);
  fake.advance(milliseconds.of(29 * oneDay));
  assert.deepEqual(await changes.alarm(), { began: false });
  fake.advance(milliseconds.of(oneDay));
  assert.deepEqual(await changes.alarm(), { began: true });
});

test("a save with the password as it was leaves each field of a change", () => {
  const x = loginThatIsDue({
    passwordBeingSet: being,
    changeFailure: failure,
    passwordKept: [{ password: "kept", until: untilOf(being.since) }],
  });
  for (const password of ["", x.password])
    assert.deepEqual(
      withoutItsTime(savedWith(x, { notes: "another", password })),
      { ...withoutItsTime(x), notes: "another" },
    );
});

test("the answer for the new password makes it the present one and keeps the one before", () => {
  const x = loginThatIsDue();
  const now = new Date(startOfTheTests);

  const [settled] = withTheUnsurePasswordSettled(
    [{ ...x, passwordBeingSet: being }],
    { id: x.id, unsure: being.password, isTaken: true },
    now,
  );

  assert.deepEqual(settled, {
    ...x,
    password: being.password,
    passwordKept: [{ password: x.password, until: untilOf(being.since) }],
    passwordChangedAt: being.since,
    updatedAt: now.toISOString(),
  });
});

test("the answer for the saved password keeps the other one behind those that are kept and counts a failure without a step", () => {
  const older = {
    password: "older",
    until: agoFromTheStart(timeAgo.of(-20 * oneDay)),
  };
  const now = new Date(startOfTheTests);
  for (const kept of [[], [older]]) {
    const x = loginThatIsDue();

    const [settled] = withTheUnsurePasswordSettled(
      [{ ...x, passwordBeingSet: being, passwordKept: kept }],
      { id: x.id, unsure: being.password, isTaken: false },
      now,
    );

    assert.deepEqual(settled, {
      ...x,
      passwordKept: [
        ...kept,
        { password: being.password, until: untilOf(being.since) },
      ],
      changeFailure: { at: now.toISOString(), count: 1 },
      updatedAt: now.toISOString(),
    });
  }
});

test("the next alarm after the answer for the saved password begins a change after 24 hours, which keeps both passwords", async () => {
  const x = loginThatIsDue({ passwordBeingSet: being });
  const { changes, device, fake } = await oneDeviceWith(x);
  await pressOn(device, {
    id: x.id,
    unsure: being.password,
    isTaken: false,
  });

  fake.advance(milliseconds.of(23 * oneHour));
  assert.deepEqual(await changes.alarm(), { began: false });
  fake.advance(milliseconds.of(oneHour));
  assert.deepEqual(await changes.alarm(), { began: true });

  assert.deepEqual((await device.entryOf(x.id)).passwordKept, [
    { password: being.password, until: untilOf(being.since) },
    {
      password: "old-secret-1",
      until: untilOf(new Date(startOfTheTests + oneDay).toISOString()),
    },
  ]);
});

test("the third answer in a row for the saved password marks the login", () => {
  const x = loginThatIsDue({
    passwordBeingSet: being,
    changeFailure: { ...failure, count: 2 },
  });
  const now = new Date(startOfTheTests);

  const [settled] = withTheUnsurePasswordSettled(
    [x],
    { id: x.id, unsure: being.password, isTaken: false },
    now,
  );

  assert.deepEqual(settled, {
    ...withoutThePasswordBeingSet(x),
    passwordKept: [{ password: being.password, until: untilOf(being.since) }],
    changeFailure: { at: now.toISOString(), count: 3 },
    passwordToChangeSince: now.toISOString(),
    updatedAt: now.toISOString(),
  });
});

test("an answer for a password that the file no longer holds as the one being set changes nothing", () => {
  const settled = [loginThatIsDue({ password: being.password })];
  const [x] = settled;
  assert.ok(x);
  const another = [{ ...x, passwordBeingSet: { ...being, password: "third" } }];
  for (const entries of [settled, another, []])
    for (const isTaken of [true, false])
      assert.equal(
        withTheUnsurePasswordSettled(
          entries,
          { id: x.id, unsure: being.password, isTaken },
          new Date(startOfTheTests),
        ),
        entries,
      );
});

test("two devices that both know the new password hold the login once after both matched", async () => {
  const x = loginThatIsDue();
  const { changes, d1, d2, fake, site } = await twoDevicesWith(x);
  site.atARequest.set("POST /password", async () => {
    await d2.match();
    for (let attempt = 1; attempt <= 3; attempt += 1)
      fake.next("GET /api/entries", answeredWith(503));
  });
  await changes.alarm();
  await d1.match();
  const unsure = passwordBeingSetIn(await d2.entryOf(x.id))?.password ?? "";
  await pressOn(d2, { id: x.id, unsure, isTaken: true });

  for (let turn = 1; turn <= 4; turn += 1)
    for (const device of [d1, d2]) await device.match();

  for (const device of [d1, d2])
    assert.deepEqual(
      (await device.entries()).map(({ id, password }) => [id, password]),
      [[x.id, site.givenPassword()]],
    );
});

test("each write of the extension leaves the fields of a change with a field inside them that it does not know", async () => {
  const x = loginThatIsDue({
    change: { recipe: "test-site", days: 30, later: "a" },
    passwordKept: [
      { password: "kept", until: untilOf(being.since), later: { of: "b" } },
    ],
    passwordBeingSet: being,
    changeFailure: failure,
  });
  const { d1, d2 } = await twoDevicesWith(x);
  const holdsX = async () => assert.deepEqual(await d1.entryOf(x.id), x);

  await d1.hold(
    saveEntry(await d1.entries(), null, {
      title: "another",
      url: addressOfTheTestSite,
      username: "",
      notes: "",
      password: "a",
      company: null,
      change: {
        chosen: "as-it-stood",
        recipes,
        issuers: issuersOfTheTests,
      },
      typeAndConfirmation: bothAsTheyStood,
    }),
  );
  await holdsX();
  await d1.add(
    entryAsReceived({ title: "received", password: "b" }, "PC", being.since),
  );
  await holdsX();
  await d2.add(entryOf("of the account", "c"));
  await d2.match();
  await d1.match();
  assert.equal((await d1.entries()).length, 4);
  await holdsX();
  d1.vault = await changePassword(d1.file(), d1.dek, "another horse battery");
  await holdsX();
});
