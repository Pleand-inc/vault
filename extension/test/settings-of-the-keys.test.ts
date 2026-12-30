import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import { answerWithTheSettings } from "chrome-vault/src/settings-of-the-keys";
import type { Entry } from "chrome-vault/src/vault";
import { answeredWith } from "chrome-vault/test/account-pages";
import { leaves } from "chrome-vault/test/company-devices";
import {
  settingsWith,
  typesOfTheStart,
} from "chrome-vault/test/fake-settings-of-the-keys";
import type { SettingsToSet } from "chrome-vault/test/fake-settings-of-the-keys";
import {
  cardFor,
  companyWithTypes,
  confirmedOn,
  deviceWithTypes,
  eachUseOnACard,
  followed,
  hoursOfTheStart,
  importantKey,
  minutesOfTheStart,
  settingsAreSet,
} from "chrome-vault/test/followed-settings";
import {
  deviceWithAPopup,
  keyOf,
  lineOfTheSettings,
  nameOfACompany,
  popupInACompany,
} from "chrome-vault/test/popup-of-a-device";

const withUsageFees = [...typesOfTheStart, "usage-fees"];
const withoutServiceManagement = typesOfTheStart.filter(
  (type) => type !== "service-management",
);

type TextsAtTheKeys = Record<string, string[]>;

async function textsOnTheCard(
  world: Parameters<typeof cardFor>[0],
  ...names: string[]
) {
  const card = await cardFor(world, ...names);
  return Object.fromEntries(names.map((name) => [name, card.textsAt(name)]));
}

for (const [name, before, set, texts, waits] of [
  [
    "a shorter period",
    {},
    { usual: [1, "hour"] },
    { first: ["1시간 동안 열려요"] },
    false,
  ],
  [
    "each use in the place of a period",
    {},
    { important: "each-use" },
    { panel: [importantKey, eachUseOnACard] },
    false,
  ],
  [
    "a type that becomes important",
    {},
    { importantTypes: withUsageFees },
    { meter: [importantKey, minutesOfTheStart] },
    false,
  ],
  [
    "one length in another unit",
    { usual: [24, "hour"] },
    { usual: [1, "day"] },
    { first: ["1일 동안 열려요"] },
    false,
  ],
  [
    "a stricter part beside a looser one",
    {},
    { usual: [1, "hour"], important: [1, "hour"] },
    { first: ["1시간 동안 열려요"], panel: [importantKey, minutesOfTheStart] },
    true,
  ],
  [
    "a type that goes and one that comes",
    {},
    { importantTypes: [...withoutServiceManagement, "usage-fees"] },
    {
      meter: [importantKey, minutesOfTheStart],
      panel: [importantKey, minutesOfTheStart],
    },
    true,
  ],
  [
    "a type that becomes important where asked keys open for longer",
    { usual: [1, "hour"], important: [1, "day"] },
    { importantTypes: withUsageFees },
    { meter: [importantKey, "1일 동안 열려요"] },
    false,
  ],
] satisfies [string, SettingsToSet, SettingsToSet, TextsAtTheKeys, boolean][])
  test(`${name}: the first card after it shows ${JSON.stringify(texts)}, and ${waits ? "a part" : "nothing"} waits`, async () => {
    const world = await deviceWithTypes();
    await followed(world, before);
    settingsAreSet(world, set);

    assert.deepEqual(await textsOnTheCard(world, ...Object.keys(texts)), texts);
    assert.equal(world.popup.saysThatASettingWaits(), waits);
  });

for (const [name, before, set, key, textsBefore, textsAfter] of [
  [
    "a longer period",
    {},
    { usual: [30, "day"] },
    "first",
    [hoursOfTheStart],
    ["30일 동안 열려요"],
  ],
  [
    "a longer period for asked keys",
    {},
    { important: [1, "hour"] },
    "panel",
    [importantKey, minutesOfTheStart],
    [importantKey, "1시간 동안 열려요"],
  ],
  [
    "a period in the place of each use",
    { important: "each-use" },
    { important: [15, "minute"] },
    "panel",
    [importantKey, eachUseOnACard],
    [importantKey, minutesOfTheStart],
  ],
  [
    "a type that is no longer important",
    {},
    { importantTypes: withoutServiceManagement },
    "panel",
    [importantKey, minutesOfTheStart],
    [hoursOfTheStart],
  ],
  [
    "a type that is no longer important where asked keys open for longer",
    { usual: [1, "hour"], important: [1, "day"] },
    { importantTypes: withoutServiceManagement },
    "panel",
    [importantKey, "1일 동안 열려요"],
    ["1시간 동안 열려요"],
  ],
  [
    "a way back to a longer period",
    { usual: [1, "hour"] },
    { usual: [8, "hour"] },
    "first",
    ["1시간 동안 열려요"],
    [hoursOfTheStart],
  ],
] satisfies [
  string,
  SettingsToSet,
  SettingsToSet,
  string,
  string[],
  string[],
][])
  test(`${name}: the card shows ${textsBefore.join(", ")} until the person confirmed it, and ${textsAfter.join(", ")} after it`, async () => {
    const world = await deviceWithTypes();
    await followed(world, before);
    settingsAreSet(world, set);

    assert.deepEqual((await cardFor(world, key)).textsAt(key), textsBefore);
    await confirmedOn(world.device.holder());

    assert.deepEqual((await cardFor(world, key)).textsAt(key), textsAfter);
    assert.equal(world.popup.saysThatASettingWaits(), false);
  });

test("a confirmation on one device counts on no other", async () => {
  const world = await deviceWithTypes();
  const other = await world.furtherPopup();
  await followed(world, { usual: [30, "day"] });

  const card = await cardFor(world, "first");
  await other.open();

  assert.deepEqual(card.textsAt("first"), ["30일 동안 열려요"]);
  assert.deepEqual(other.card().textsAt("first"), [hoursOfTheStart]);
});

test("a looser setting that is taken back waits no longer", async () => {
  const world = await deviceWithTypes();
  settingsAreSet(world, { usual: [30, "day"] });
  await cardFor(world, "first");
  assert.equal(world.popup.saysThatASettingWaits(), true);

  settingsAreSet(world, { usual: [8, "hour"] });
  const card = await cardFor(world, "first");

  assert.equal(world.popup.saysThatASettingWaits(), false);
  assert.deepEqual(card.textsAt("first"), [hoursOfTheStart]);
});

test("a device that was just connected compares each owner with the starting settings", async () => {
  const world = await companyWithTypes();
  settingsAreSet(world, { usual: [30, "day"], important: "each-use" });
  settingsAreSet(world, { usual: [30, "day"] }, world.company.id);

  assert.deepEqual(await textsOnTheCard(world, "first", "panel", "ledger"), {
    first: [hoursOfTheStart],
    panel: [importantKey, eachUseOnACard],
    ledger: [nameOfACompany, hoursOfTheStart],
  });
  assert.equal(world.popup.saysThatASettingWaits(), true);
});

for (const [name, settings, first, records] of [
  [
    "hours and minutes",
    { usual: [24, "hour"], important: [90, "minute"] },
    "24시간 동안 열려요",
    "90분 동안 열려요",
  ],
  [
    "the longest days and the shortest minutes",
    { usual: [3650, "day"], important: [1, "minute"] },
    "3650일 동안 열려요",
    "1분 동안 열려요",
  ],
  [
    "months and the longest years",
    { usual: [121, "month"], important: [10, "year"] },
    "121개월 동안 열려요",
    "10년 동안 열려요",
  ],
  [
    "the shortest hours",
    { usual: [1, "hour"] },
    "1시간 동안 열려요",
    minutesOfTheStart,
  ],
  [
    "each use for asked keys alone",
    { important: "each-use" },
    hoursOfTheStart,
    eachUseOnACard,
  ],
] satisfies [string, SettingsToSet, string, string][])
  test(`a card tells ${name} by their count and their unit`, async () => {
    const world = await deviceWithTypes();
    await followed(world, settings);

    assert.deepEqual(await textsOnTheCard(world, "first", "safe"), {
      first: [first],
      safe: [importantKey, records],
    });
  });

test("a key of a company follows the settings of that company, and one of the person those of the person", async () => {
  const world = await companyWithTypes();
  await followed(world, { usual: [1, "hour"] });
  await followed(
    world,
    {
      usual: [2, "hour"],
      important: "each-use",
      importantTypes: withUsageFees,
    },
    world.company.id,
  );

  assert.deepEqual(
    await textsOnTheCard(
      world,
      "first",
      "meter",
      "ledger",
      "vault-of-ledgers",
      "gauge",
    ),
    {
      first: ["1시간 동안 열려요"],
      meter: ["1시간 동안 열려요"],
      ledger: [nameOfACompany, "2시간 동안 열려요"],
      "vault-of-ledgers": [nameOfACompany, importantKey, eachUseOnACard],
      gauge: [nameOfACompany, importantKey, eachUseOnACard],
    },
  );
});

test("keys of two companies follow the settings of their own company", async () => {
  const second = randomUUID();
  const world = await popupInACompany((company) => [
    keyOf("ledger", "value of ledger", { company }),
    keyOf("chart", "value of chart", { company: second }),
  ]);
  world.device.fake.companies
    .add("둘째 회사", second)
    .members.set(world.mac.person().id, { mayManage: false });
  await followed(world, { usual: [2, "hour"] }, world.company.id);
  await followed(world, { usual: [3, "hour"] }, second);

  const card = await cardFor(world, "ledger", "chart");

  assert.equal(card.textsAt("ledger").at(-1), "2시간 동안 열려요");
  assert.equal(card.textsAt("chart").at(-1), "3시간 동안 열려요");
});

const change = { issuer: "test-issuer", days: 30 } as const;

for (const [name, settings, fields, texts, opensFor] of [
  [
    "a longer period",
    { usual: [30, "day"] },
    { change },
    ["7일 동안 열려요"],
    { minutes: 10_080 },
  ],
  [
    "a longer period of an asked key",
    { important: [1, "month"] },
    { change, type: "service-management" },
    [importantKey, "7일 동안 열려요"],
    { minutes: 10_080 },
  ],
  [
    "24 hours",
    { usual: [24, "hour"] },
    { change },
    ["24시간 동안 열려요"],
    { minutes: 1_440 },
  ],
  [
    "7 days told in hours",
    { usual: [168, "hour"] },
    { change },
    ["168시간 동안 열려요"],
    { minutes: 10_080 },
  ],
  [
    "each use",
    { important: "each-use" },
    { change, confirmation: "important" },
    [importantKey, eachUseOnACard],
    { each: "use" },
  ],
] satisfies [string, SettingsToSet, Partial<Entry>, string[], object][])
  test(`${name} for a key that the vault changes: the card shows ${texts.join(", ")}, and the answer gives the same`, async () => {
    const world = await deviceWithAPopup([
      keyOf("turning", "value of turning", fields),
    ]);
    await followed(world, settings);
    const card = await cardFor(world, "turning");
    assert.deepEqual(card.textsAt("turning"), texts);

    await card.press("승인");

    const approval = world.mac.person().approvals.at(-1);
    assert.ok(approval);
    assert.deepEqual(
      world.mac.keysGivenTo(approval).map((key) => key["opensFor"]),
      [opensFor],
    );
  });

for (const { usual, opensFor } of [
  { usual: [1, "day"], opensFor: { minutes: 1_440 } },
  { usual: [1, "month"], opensFor: { minutes: 43_200 } },
  { usual: [10, "year"], opensFor: { minutes: 5_256_000 } },
] satisfies { usual: SettingsToSet["usual"]; opensFor: object }[])
  test(`the answer gives ${opensFor.minutes} minutes for ${usual.join(" ")}, and each use for an asked key`, async () => {
    const world = await deviceWithTypes();
    await followed(world, { usual, important: "each-use" });
    const card = await cardFor(world, "first", "safe");

    await card.press("승인");

    const approval = world.mac.person().approvals.at(-1);
    assert.ok(approval);
    assert.deepEqual(
      world.mac.keysGivenTo(approval).map((key) => key["opensFor"]),
      [opensFor, { each: "use" }],
    );
  });

test("a company that no answer named follows the starting settings, whatever the person set", async () => {
  const world = await companyWithTypes();
  settingsAreSet(world, { usual: [1, "hour"] });
  leaves(world.device.fake, world.company, world.device.pages.address);

  const card = await cardFor(world, "ledger");

  assert.equal(card.textsAt("ledger").at(-1), hoursOfTheStart);
});

test("a company that the server names no longer keeps the stricter of what it followed and the starting settings, part by part, and nothing of it waits", async () => {
  const world = await companyWithTypes();
  await followed(
    world,
    {
      usual: [30, "day"],
      important: "each-use",
      importantTypes: [...withoutServiceManagement, "usage-fees"],
    },
    world.company.id,
  );
  settingsAreSet(world, { important: [1, "hour"] }, world.company.id);
  await cardFor(world, "first");
  assert.equal(world.popup.saysThatASettingWaits(), true);
  leaves(world.device.fake, world.company, world.device.pages.address);

  assert.deepEqual(
    await textsOnTheCard(world, "ledger", "vault-of-ledgers", "gauge", "board"),
    {
      ledger: [nameOfACompany, hoursOfTheStart],
      "vault-of-ledgers": [nameOfACompany, importantKey, eachUseOnACard],
      gauge: [nameOfACompany, importantKey, eachUseOnACard],
      board: [nameOfACompany, importantKey, eachUseOnACard],
    },
  );
  assert.equal(world.popup.saysThatASettingWaits(), false);
});

test("a question without `takesOpensFor` gets its own minutes on the card and in the answer, whatever the settings give, and the settings say which key is asked for", async () => {
  const world = await companyWithTypes();
  const settings = {
    usual: [30, "day"],
    important: "each-use",
    importantTypes: withUsageFees,
  } satisfies SettingsToSet;
  await followed(world, settings);
  await followed(world, settings, world.company.id);
  const approval = world.mac.asksWith(
    { takesOpensFor: undefined },
    "first",
    "meter",
    "ledger",
    "gauge",
  );
  await world.popup.openForAPress();
  const card = world.popup.card();
  const texts = ["first", "meter", "ledger", "gauge"].map((name) =>
    card.textsAt(name),
  );

  await card.press("승인");

  assert.deepEqual(texts, [
    [hoursOfTheStart],
    [importantKey, minutesOfTheStart],
    [nameOfACompany, hoursOfTheStart],
    [nameOfACompany, importantKey, minutesOfTheStart],
  ]);
  assert.deepEqual(
    world.mac
      .keysGivenTo(approval)
      .map((key) => [key["level"], key["opensFor"]]),
    [
      ["open", { minutes: 480 }],
      ["asked", { minutes: 15 }],
      ["open", { minutes: 480 }],
      ["asked", { minutes: 15 }],
    ],
  );
});

for (const takesOpensFor of [false, "yes"])
  test(`a question that gives ${JSON.stringify(takesOpensFor)} as \`takesOpensFor\` counts as one without it`, async () => {
    const world = await deviceWithTypes();
    await followed(world, { usual: [30, "day"] });
    world.mac.asksWith({ takesOpensFor }, "first");

    await world.popup.openForAPress();

    assert.deepEqual(world.popup.card().textsAt("first"), [hoursOfTheStart]);
    assert.ok(world.popup.card().isPressable("승인"));
  });

test("a key that the vault does not hold once has no time at the card, for each kind of question", async () => {
  for (const takesOpensFor of [true, undefined]) {
    const { mac, popup } = await deviceWithAPopup([
      keyOf("twice", "one value"),
      keyOf("twice", "another value"),
    ]);
    mac.asksWith({ takesOpensFor }, "twice", "absent");

    await popup.open();

    for (const name of ["twice", "absent"])
      assert.ok(
        !popup
          .card()
          .textsAt(name)
          .some((text) => text.includes("열려요")),
      );
  }
});

test("the starting settings hold where no answer gave any, whatever minutes the question holds", async () => {
  const { device, mac, popup } = await deviceWithTypes();
  device.fake.next(lineOfTheSettings, answeredWith(404));
  mac.asksWith({ keyMinutes: 60, askedMinutes: 5 }, "first", "panel");

  await popup.open();

  assert.deepEqual(popup.card().textsAt("first"), [hoursOfTheStart]);
  assert.deepEqual(popup.card().textsAt("panel"), [
    importantKey,
    minutesOfTheStart,
  ]);
});

const company = "11111111-1111-4111-8111-111111111111";
const theStart = settingsWith();
const answerOf = (person: object, ofTheCompany: object = theStart) => ({
  person,
  companies: [{ company, ...ofTheCompany }],
});
const without = (name: keyof typeof theStart) =>
  Object.fromEntries(
    Object.entries(theStart).filter(([each]) => each !== name),
  );
const usualOf = (count: unknown, unit: string) => ({
  ...theStart,
  usual: { count, unit },
});

for (const [name, answer] of Object.entries({
  "a count of 0": answerOf(usualOf(0, "hour")),
  "a count of 1.5": answerOf(usualOf(1.5, "hour")),
  "a count that is a text": answerOf(usualOf("8", "hour")),
  "11 years": answerOf(usualOf(11, "year")),
  "3651 days": answerOf(usualOf(3651, "day")),
  "a unit that is none": answerOf(usualOf(1, "week")),
  "`usual` in minutes": answerOf(usualOf(5, "minute")),
  "`usual` as each use": answerOf({ ...theStart, usual: { each: "use" } }),
  "another word at `each`": answerOf({
    ...theStart,
    important: { each: "day" },
  }),
  "11 years as `important`": answerOf({
    ...theStart,
    important: { count: 11, unit: "year" },
  }),
  "no `usual`": answerOf(without("usual")),
  "no `important`": answerOf(without("important")),
  "no `importantTypes`": answerOf(without("importantTypes")),
  "a text as `importantTypes`": answerOf({
    ...theStart,
    importantTypes: "customer-data",
  }),
  "a number among `importantTypes`": answerOf({
    ...theStart,
    importantTypes: [...typesOfTheStart, 7],
  }),
  "no `person`": { companies: [] },
  "no `companies`": { person: theStart },
  "a company without an identifier": {
    person: theStart,
    companies: [theStart],
  },
  "a fault at the company alone": answerOf(theStart, usualOf(0, "hour")),
  "a text": "8 hours",
}))
  test(`an answer with ${name} is none with the settings`, () => {
    assert.equal(answerWithTheSettings.safeParse(answer).success, false);
  });

test("a further field and a word that is none of the six are passed over", () => {
  const read = answerWithTheSettings.parse(
    answerOf({
      ...theStart,
      note: "later",
      importantTypes: [...typesOfTheStart, "robots"],
    }),
  );

  assert.deepEqual(read, answerOf(theStart));
});
