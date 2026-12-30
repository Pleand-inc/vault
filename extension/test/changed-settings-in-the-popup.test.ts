import assert from "node:assert/strict";
import { test } from "node:test";

import { answeredWith, endEachDeviceOn } from "chrome-vault/test/account-pages";
import {
  controlsShownIn,
  textsShownWithin,
} from "chrome-vault/test/document-of-the-tests";
import {
  cardFor,
  deviceWithTypes,
  settingsAreSet,
} from "chrome-vault/test/followed-settings";
import { lineOfTheApprovals, pass } from "chrome-vault/test/popup-of-a-device";
import { seconds } from "code-checks/values/time";

async function whereAPartWaits() {
  const world = await deviceWithTypes();
  settingsAreSet(world, { usual: [30, "day"] });
  const card = await cardFor(world, "first");
  return { ...world, card };
}

test("the popup tells below the card and above the list that a setting waits, and the card can be answered", async () => {
  const { card, popup } = await whereAPartWaits();
  const place = document.querySelector("#changed-settings");
  assert.ok(place);

  assert.equal(popup.saysThatASettingWaits(), true);
  assert.deepEqual(textsShownWithin(place), [
    "키 확인 설정이 바뀌었어요",
    "바뀐 설정 보기",
  ]);
  const order = [
    ...(document.querySelector("#screen-list")?.querySelectorAll("div") ?? []),
  ]
    .map(({ id }) => id)
    .filter((id) => ["approvals", "changed-settings", "list"].includes(id));
  assert.deepEqual(order, ["approvals", "changed-settings", "list"]);

  await card.press("승인");

  assert.equal(card.sentence(), "승인했어요");
});

test("the sentence is gone at the next look after the looser setting was taken back", async () => {
  const world = await whereAPartWaits();
  settingsAreSet(world, { usual: [8, "hour"] });

  await pass(seconds.of(5));

  assert.equal(world.popup.saysThatASettingWaits(), false);
});

test("a popup without a card tells of a part that waits since an earlier card, also while the server gives no list, and one that is locked does not", async () => {
  const { fake, mac, popup } = await whereAPartWaits();
  popup.close();
  assert.equal(popup.saysThatASettingWaits(), false);
  for (const each of mac.person().approvals) each.state = "ended";

  await popup.open();
  assert.deepEqual(popup.shownCards(), []);
  assert.equal(popup.saysThatASettingWaits(), true);

  popup.close();
  fake.next(lineOfTheApprovals, answeredWith(503));
  await popup.open();
  assert.equal(popup.saysThatASettingWaits(), true);

  await popup.lock();
  assert.equal(popup.saysThatASettingWaits(), false);
});

test("the sentence goes with the connection of the device", async () => {
  const { device, fake, popup } = await whereAPartWaits();
  endEachDeviceOn(fake, device.pages.address);

  await pass(seconds.of(5));

  assert.equal(popup.saysThatASettingWaits(), false);
});

test("the sentence brings one button and no field into the popup", async () => {
  await whereAPartWaits();

  assert.deepEqual(
    controlsShownIn("#changed-settings").map(({ name, control }) => [
      name,
      control.tag,
    ]),
    [["바뀐 설정 보기", "button"]],
  );
});
