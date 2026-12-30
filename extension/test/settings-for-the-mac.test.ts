import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { b64ToBytes, importDek, open } from "chrome-vault/src/crypto";
import { minutesOfAnOpenKey } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { whatACopyIsBoundTo } from "chrome-vault/src/settings-for-the-mac";
import {
  answerWithTheSettings,
  minutesOf,
  periodOfImportantKeys,
  settingsFollowedIn,
} from "chrome-vault/src/settings-of-the-keys";
import { answeredWith } from "chrome-vault/test/account-pages";
import { extensionFolder } from "chrome-vault/test/copied-extension";
import {
  copyOpened,
  hostsThatTakeNoCopy,
  macWithTheCommandsOf,
  macsOfNoAccountOf,
} from "chrome-vault/test/copies-for-a-mac";
import { settingsWith } from "chrome-vault/test/fake-settings-of-the-keys";
import {
  companyWithTypes,
  deviceWithTypes,
  followed,
  settingsAreSet,
} from "chrome-vault/test/followed-settings";
import { shop } from "chrome-vault/test/logins-of-a-device";
import { lineOfTheSettings, pass } from "chrome-vault/test/popup-of-a-device";
import { plain } from "code-checks/values/kind";
import { seconds } from "code-checks/values/time";

const eachRequest = /./u;

type World = Awaited<ReturnType<typeof deviceWithTypes>>;

async function deviceOnItsMac() {
  const world = await deviceWithTypes();
  const { mac: computer } = macWithTheCommandsOf(world.device.pages);
  return { ...world, computer };
}

for (const [name, ask, showsACard] of [
  ["no approval waits", () => undefined, false],
  ["one of a login waits", ({ mac }) => mac.asksForALogin(shop), true],
  ["one of a run waits", ({ mac }) => mac.asksFor("first"), true],
] satisfies [string, (world: World) => unknown, boolean][])
  test(`an opening of the popup beside connected commands asks for the settings once while ${name}`, async () => {
    const world = await deviceOnItsMac();
    ask(world);

    await world.popup.open();

    assert.equal(world.popup.shownCards().length > 0, showsACard);
    assert.equal(world.popup.asksForTheSettings(), 1);
    await world.computer.copiesOnceThereAre(1);
  });

test("a popup that stays open without a card asks for the settings at its opening alone", async () => {
  const { computer, popup } = await deviceOnItsMac();

  await popup.open();
  await pass(seconds.of(15));

  assert.equal(popup.asksForTheSettings(), 1);
  await computer.copiesOnceThereAre(1);
});

for (const name of [
  "without a connection",
  "of another person",
  "of another server",
] as const)
  test(`an opening beside commands ${name} asks for no settings and hands nothing over`, async () => {
    const { device, popup } = await deviceWithTypes();
    const computer = macsOfNoAccountOf(device.pages)[name];
    device.pages.mac = computer;

    await popup.open();

    assert.equal(popup.asksForTheSettings(), 0);
    await computer.copiesOnceThereAre(0);
  });

test("the copy opens to what the device follows for each owner and to nothing that waits, for its vault and its asking device alone", async () => {
  const world = await companyWithTypes();
  const { company, device, popup } = world;
  const holder = device.holder();
  const { mac: computer, askingDevice } = macWithTheCommandsOf(device.pages);
  const ofBoth = {
    important: "each-use",
    importantTypes: ["usage-fees"],
  } as const;
  await followed(world, { usual: [1, "hour"], ...ofBoth });
  await followed(world, { usual: [2, "hour"], ...ofBoth }, company.id);
  settingsAreSet(world, { usual: [30, "day"] });

  await popup.open();

  const [copy] = await computer.copiesOnceThereAre(1);
  assert.equal(copy?.device, askingDevice);
  assert.deepEqual(copyOpened(holder, copy), {
    person: settingsWith({ usual: [1, "hour"], ...ofBoth }),
    companies: [
      {
        company: company.id,
        ...settingsWith({ usual: [2, "hour"], ...ofBoth }),
      },
    ],
  });
  assert.throws(() => copyOpened({ ...holder, vault: randomUUID() }, copy));
  assert.throws(() => copyOpened(holder, copy, randomUUID()));
});

test("an opening hands over a stricter part that it read, and of a looser one what the device follows", async () => {
  const world = await deviceOnItsMac();
  settingsAreSet(world, { usual: [30, "day"], important: "each-use" });

  await world.popup.open();

  const [copy] = await world.computer.copiesOnceThereAre(1);
  assert.deepEqual(copyOpened(world.device.holder(), copy), {
    person: settingsWith({ important: "each-use" }),
    companies: [],
  });
});

test("two openings with the same settings hand over two copies with another `iv` each", async () => {
  const { computer, popup } = await deviceOnItsMac();
  await popup.open();
  await computer.copiesOnceThereAre(1);

  await popup.open();

  const [one, other] = await computer.copiesOnceThereAre(2);
  assert.notEqual(one?.settings.iv, other?.settings.iv);
});

for (const [name, fail] of [
  [
    "gives no settings",
    ({ fake }) => fake.next(lineOfTheSettings, answeredWith(503)),
  ],
  ["does not answer", ({ popup }) => popup.holdEach(eachRequest)],
] satisfies [string, (world: World) => unknown][])
  test(`an opening while the server ${name} hands over what the device follows within 3 seconds`, async () => {
    const world = await deviceOnItsMac();
    await followed(world, { usual: [1, "hour"] });
    fail(world);

    await world.popup.open();
    await pass(seconds.of(3));

    const [copy] = await world.computer.copiesOnceThereAre(1);
    assert.deepEqual(copyOpened(world.device.holder(), copy), {
      person: settingsWith({ usual: [1, "hour"] }),
      companies: [],
    });
  });

test("a reading for a card that stands hands over a copy when it changed what the device follows for an owner, and none otherwise", async () => {
  const world = await companyWithTypes();
  const { company, device, mac, popup } = world;
  const { mac: computer } = macWithTheCommandsOf(device.pages);
  mac.asksFor("first");
  await popup.open();
  await computer.copiesOnceThereAre(1);

  settingsAreSet(world, { usual: [1, "hour"] });
  await pass(seconds.of(15));
  const [, ofThePerson] = await computer.copiesOnceThereAre(2);
  settingsAreSet(world, { usual: [2, "hour"] }, company.id);
  await pass(seconds.of(15));
  const [, , ofTheCompany] = await computer.copiesOnceThereAre(3);
  settingsAreSet(world, { usual: [30, "day"] });
  await pass(seconds.of(15));
  await computer.copiesOnceThereAre(3);

  const person = settingsWith({ usual: [1, "hour"] });
  assert.deepEqual(copyOpened(device.holder(), ofThePerson), {
    person,
    companies: [{ company: company.id, ...settingsWith() }],
  });
  assert.deepEqual(copyOpened(device.holder(), ofTheCompany), {
    person,
    companies: [
      { company: company.id, ...settingsWith({ usual: [2, "hour"] }) },
    ],
  });
});

test("the reading of a press of `승인` hands over a copy when it changed what the device follows", async () => {
  const world = await deviceOnItsMac();
  world.mac.asksFor("first");
  await world.popup.openForAPress();
  settingsAreSet(world, { usual: [1, "hour"] });

  await world.popup.card().press("승인");

  const [, copy] = await world.computer.copiesOnceThereAre(2);
  assert.deepEqual(copyOpened(world.device.holder(), copy), {
    person: settingsWith({ usual: [1, "hour"] }),
    companies: [],
  });
});

for (const [name, answer] of hostsThatTakeNoCopy)
  test(`a host that ${name} at the copy holds back neither a card nor the answer to it, and the popup tells nothing of it`, async () => {
    const world = await deviceOnItsMac();
    world.computer.answersEach("asking-device-settings", answer);
    world.mac.asksFor("first");
    await world.popup.openForAPress();
    await world.computer.copiesOnceThereAre(1);
    assert.equal(world.popup.card().sentence(), "");

    await world.popup.card().press("승인");

    assert.equal(world.popup.card().sentence(), "승인했어요");
  });

const examples = z
  .object({
    keyOfTheVault: z.string(),
    vault: z.string(),
    askingDevice: z.string(),
    copy: z.object({ iv: z.string(), ct: z.string() }),
    settings: z.unknown(),
    periods: z
      .array(
        z.object({
          period: periodOfImportantKeys,
          minutes: z.unknown().refine(minutesOfAnOpenKey.is),
        }),
      )
      .min(1),
  })
  .parse(
    JSON.parse(
      readFileSync(
        path.join(extensionFolder, "../test-vectors/settings-on-a-mac.json"),
        "utf8",
      ),
    ),
  );

test("the copy of the file of examples opens, for its vault and its asking device, to the settings that the extension reads and writes", async () => {
  const { askingDevice, copy, keyOfTheVault, settings, vault } = examples;

  const opened = await open(
    await importDek(b64ToBytes(keyOfTheVault)),
    copy,
    whatACopyIsBoundTo(vault, askingDevice),
  );

  const { person, companies } = answerWithTheSettings.parse(
    JSON.parse(new TextDecoder().decode(opened)),
  );
  const written = settingsFollowedIn(
    [{ company: null, ...person }, ...companies].map(
      ({ company, ...follows }) => ({
        company,
        follows,
        onceConfirmed: follows,
      }),
    ),
  );
  assert.deepEqual(written, settings);
});

for (const { period, minutes } of examples.periods)
  test(`a period of ${plain(period.count)} ${period.unit} has the minutes of the file of examples`, () => {
    assert.equal(minutesOf(period), minutes);
  });
