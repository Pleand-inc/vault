import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import { connectedDeviceOf } from "chrome-vault/src/connection";
import { z } from "chrome-vault/src/schemas";
import { keepASealedItem } from "chrome-vault/src/sealed-items";
import { nameOfTheSettingsOfTheKeysOf } from "chrome-vault/src/store";
import {
  answeredWith,
  endEachDeviceOn,
  listOfDevices,
} from "chrome-vault/test/account-pages";
import { settingsWith } from "chrome-vault/test/fake-settings-of-the-keys";
import {
  cardFor,
  companyWithTypes,
  deviceWithTypes,
  followed,
  settingsAreSet,
  settingsKeptOn,
} from "chrome-vault/test/followed-settings";
import { openedByNodeUnderTheKeyOfTheFile } from "chrome-vault/test/match-devices";
import type { MatchingDevice } from "chrome-vault/test/match-devices";
import { lineOfTheSettings } from "chrome-vault/test/popup-of-a-device";
import { assertNoneIsIn } from "chrome-vault/test/texts-in-clear";

interface World {
  device: MatchingDevice;
}

const nameOfTheItem = ({ device }: World) =>
  nameOfTheSettingsOfTheKeysOf(device.holder().vault);

const storedOn = (world: World) =>
  world.device.pages.storage.data.get(nameOfTheItem(world));

const putBack = (world: World, stored: unknown) =>
  world.device.pages.storage.data.set(nameOfTheItem(world), stored);

async function placeOn({ device }: World) {
  const connected = await connectedDeviceOf(device.holder());
  assert.ok(connected);
  return {
    vault: device.holder().vault,
    device: connected.signing.device,
  };
}

const boundTo = (place: Awaited<ReturnType<typeof placeOn>>) =>
  `chrome-vault/account-settings-of-the-keys/v1/${place.vault}/${place.device}` as const;

const anHourAndALongerOneThatWaits = {
  company: null,
  follows: settingsWith({ usual: [1, "hour"] }),
  onceConfirmed: settingsWith({ usual: [1, "hour"], important: [1, "hour"] }),
};

test("what a device follows and what waits for each owner are kept under the key of the file, with the vault and the device, and no storage holds them in clear", async () => {
  const world = await companyWithTypes();
  const { company, device } = world;
  for (const owner of [null, company.id]) {
    await followed(world, { usual: [1, "hour"] }, owner);
    settingsAreSet(world, { important: [1, "hour"] }, owner);
  }
  await cardFor(world, "first");
  const place = await placeOn(world);
  const opened = (bound: typeof place) =>
    openedByNodeUnderTheKeyOfTheFile(device, storedOn(world), boundTo(bound));

  assert.deepEqual(JSON.parse(opened(place)), [
    anHourAndALongerOneThatWaits,
    { ...anHourAndALongerOneThatWaits, company: company.id },
  ]);
  for (const other of [{ vault: randomUUID() }, { device: randomUUID() }])
    assert.throws(() => opened({ ...place, ...other }));
  assertNoneIsIn(
    JSON.stringify([...device.pages.storage.data, ...device.session.data]),
    ["usual", "importantTypes"],
  );
});

test("settings in clear, with a changed byte, sealed for another device and of another form count as none", async () => {
  const world = await deviceWithTypes();
  await followed(world, { usual: [1, "hour"] });
  const { box } = z
    .object({ box: z.object({ iv: z.string(), ct: z.string() }) })
    .parse(storedOn(world));
  const changed = Buffer.from(box.ct, "base64");
  changed.writeUInt8(changed.readUInt8(0) ^ 1, 0);
  const place = await placeOn(world);
  const name = nameOfTheItem(world);
  const holder = world.device.holder();

  for (const write of [
    async () => putBack(world, [anHourAndALongerOneThatWaits]),
    async () =>
      putBack(world, { box: { ...box, ct: changed.toString("base64") } }),
    () =>
      keepASealedItem(
        holder,
        { name, boundTo: boundTo({ ...place, device: randomUUID() }) },
        JSON.stringify([anHourAndALongerOneThatWaits]),
      ),
    () =>
      keepASealedItem(
        holder,
        { name, boundTo: boundTo(place) },
        JSON.stringify([
          {
            ...anHourAndALongerOneThatWaits,
            follows: settingsWith({ usual: [0, "hour"] }),
          },
        ]),
      ),
  ]) {
    await followed(world, { usual: [1, "hour"] });
    assert.notDeepEqual(await settingsKeptOn(world), []);
    await write();

    assert.deepEqual(await settingsKeptOn(world), []);
  }
});

test("an earlier copy that is put back counts as the one that the device keeps", async () => {
  const world = await deviceWithTypes();
  await followed(world, { usual: [30, "day"] });
  const earlier = storedOn(world);
  await followed(world, { usual: [1, "hour"] });
  putBack(world, earlier);
  world.fake.next(lineOfTheSettings, answeredWith(503));

  const card = await cardFor(world, "first");

  assert.deepEqual(card.textsAt("first"), ["30일 동안 열려요"]);
});

test("a reading that brings what is kept already leaves the ciphertext as it is", async () => {
  const world = await deviceWithTypes();
  await followed(world, { usual: [1, "hour"] });
  const before = storedOn(world);

  await cardFor(world, "first");

  assert.equal(world.popup.asksForTheSettings(), 1);
  assert.deepEqual(storedOn(world), before);
});

async function endedByItsPerson({ device }: World) {
  const page = device.pages.page();
  const list = listOfDevices(await page.load());
  const row = list.rows.find(({ isThisDevice }) => isThisDevice);
  assert.ok(row);
  await page.endADevice(list, row);
}

test("a device that its person ends keeps nothing of the settings", async () => {
  const world = await deviceWithTypes();
  await followed(world, { usual: [1, "hour"] });

  await endedByItsPerson(world);

  assert.equal(await world.device.pages.connection(), null);
  assert.equal(storedOn(world), undefined);
});

test("a device whose connection was ended by another one follows the starting settings", async () => {
  const world = await deviceWithTypes();
  await followed(world, { usual: [1, "hour"] });
  endEachDeviceOn(world.fake, world.device.pages.address);

  await world.popup.open();

  assert.equal((await world.device.pages.held()).state.kind, "ended");
  assert.deepEqual(await settingsKeptOn(world), []);
});

test("an answer that comes after the connection left the storage writes nothing", async () => {
  const world = await deviceWithTypes();
  const { device, mac, popup } = world;
  mac.asksFor("first");
  const held = popup.holdTheNextAnswerTo(lineOfTheSettings);
  await popup.open();
  await device.pages.storage.remove(
    `account-connection/${device.holder().vault}`,
  );

  await held.release();

  assert.equal(storedOn(world), undefined);
});
