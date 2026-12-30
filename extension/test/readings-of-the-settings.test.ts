import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";

import { base64UrlOf } from "chrome-vault/src/base64url";
import {
  answeredWith,
  endEachDeviceOn,
  linesOf,
} from "chrome-vault/test/account-pages";
import {
  cardFor,
  confirmedOn,
  deviceWithTypes,
  eachUseOnACard,
  followed,
  hoursOfTheStart,
  importantKey,
  minutesOfTheStart,
  settingsAreSet,
  settingsKeptOn,
} from "chrome-vault/test/followed-settings";
import { ofTheShop, shop } from "chrome-vault/test/logins-of-a-device";
import {
  answersOfACard,
  deviceWithAPopup,
  keyOf,
  lineOfTheSettings,
  lookOfTheBackground,
  macBeside,
  pass,
  reasonsOfACard,
} from "chrome-vault/test/popup-of-a-device";
import { seconds } from "code-checks/values/time";

const theSettingsChanged =
  "금고나 키 확인 설정이 바뀌어서 아무것도 보내지 않았어요. 키를 확인하고 다시 눌러 주세요";
const anHour = "1시간 동안 열려요";
const eachRequestForTheSettings = /^GET \/api\/key-confirmation$/u;
const tenMinutesAhead = 600_000;

type World = Awaited<ReturnType<typeof deviceWithTypes>>;

const opensForIn = ({ mac }: Pick<World, "mac">) => {
  const approval = mac.person().approvals.at(-1);
  assert.ok(approval);
  return mac.keysGivenTo(approval).map((key) => key["opensFor"]);
};

const stateOf = async ({ device }: Pick<World, "device">) =>
  (await device.pages.held()).state.kind;

test("the settings are read once before a card appears, and once between a press of `승인` and its answer", async () => {
  const { fake, mac, popup } = await deviceWithTypes();
  mac.asksFor("first");
  const held = popup.holdEach(eachRequestForTheSettings);
  await popup.open();
  assert.deepEqual(popup.shownCards(), []);
  await held.release();
  assert.equal(popup.shownCards().length, 1);
  assert.equal(popup.asksForTheSettings(), 1);
  await pass(seconds.of(1));

  await popup.card().press("승인");

  assert.deepEqual(
    linesOf(fake.asked)
      .slice(-2)
      .map((line) => line.replace(/approvals\/.*$/u, "approvals/<id>")),
    [lineOfTheSettings, "PUT /api/approvals/<id>"],
  );
  assert.equal(popup.asksForTheSettings(), 2);
});

test("a setting that changes while the card stands is on it after the next look", async () => {
  const world = await deviceWithTypes();
  await cardFor(world, "first");
  settingsAreSet(world, { usual: [1, "hour"] });

  await pass(seconds.of(5));

  assert.deepEqual(world.popup.card().textsAt("first"), [anHour]);
});

for (const [name, look] of [
  ["no approval waits", async () => undefined],
  [
    "one of a login waits",
    async ({ mac }) => {
      mac.asksForALogin(shop);
    },
  ],
  [
    "one waits whose asking device has a seal of another key",
    async ({ device }) => {
      const other = await macBeside(device, "집 맥", {
        seal: base64UrlOf(new Uint8Array(randomBytes(32))),
      });
      other.asksFor("first");
    },
  ],
] satisfies [string, (world: World) => Promise<void>][])
  test(`an open popup on a computer without connected commands asks for no settings while ${name}`, async () => {
    const world = await deviceWithTypes();
    await look(world);

    await world.popup.open();
    await pass(seconds.of(15));

    assert.equal(world.popup.asksForTheSettings(), 0);
  });

test("a look of the background script alone asks for no settings", async () => {
  const { mac, popup } = await deviceWithTypes();
  mac.asksFor("first");

  await popup.worker.list(lookOfTheBackground);

  assert.equal(popup.asksForTheSettings(), 0);
});

for (const [button, asks] of [
  ["거절", ({ mac }) => mac.asksFor("first")],
  ["이유 보내기", ({ mac }) => mac.asksFor("absent")],
  ["승인", ({ mac }) => mac.asksForALogin(shop)],
] satisfies [string, (world: Pick<World, "mac">) => unknown][])
  test(`a press of \`${button}\` at a card that needs no time asks for no settings`, async () => {
    const world = await deviceWithAPopup([
      keyOf("first", "value of first"),
      ofTheShop,
    ]);
    asks(world);
    await world.popup.openForAPress();
    const before = world.popup.asksForTheSettings();

    await world.popup.card().press(button);

    assert.equal(world.popup.puts().length, 1);
    assert.equal(world.popup.asksForTheSettings(), before);
  });

test("a device whose clock is ten minutes ahead reads the settings for a card and at a press, and stays connected", async () => {
  const world = await deviceWithTypes();
  world.device.pages.millisecondsAhead = tenMinutesAhead;
  const card = await cardFor(world, "first");
  assert.deepEqual(card.textsAt("first"), [hoursOfTheStart]);
  settingsAreSet(world, { usual: [1, "hour"] });

  await card.press("승인");

  assert.deepEqual(world.popup.puts(), []);
  assert.deepEqual(world.popup.card().textsAt("first"), [anHour]);
  assert.equal(await stateOf(world), "connected");
});

test("a setting that became stricter under the card sends nothing at the press, and the next press gives what the card then shows", async () => {
  const world = await deviceWithTypes();
  const card = await cardFor(world, "panel");
  assert.deepEqual(card.textsAt("panel"), [importantKey, minutesOfTheStart]);
  settingsAreSet(world, { important: "each-use" });

  await card.press("승인");

  assert.deepEqual(world.popup.puts(), []);
  assert.equal(world.popup.card().sentence(), theSettingsChanged);
  assert.deepEqual(world.popup.card().buttons(), answersOfACard);
  assert.deepEqual(world.popup.card().textsAt("panel"), [
    importantKey,
    eachUseOnACard,
  ]);
  await pass(seconds.of(1));

  await world.popup.card().press("승인");

  assert.deepEqual(opensForIn(world), [{ each: "use" }]);
});

test("a looser setting that came under the card leaves the press as it is", async () => {
  const world = await deviceWithTypes();
  const card = await cardFor(world, "first");
  settingsAreSet(world, { usual: [30, "day"] });

  await card.press("승인");

  assert.equal(card.sentence(), "승인했어요");
  assert.deepEqual(opensForIn(world), [{ minutes: 480 }]);
});

test("a setting that was confirmed under a card with `이유 보내기` sends nothing at the press and draws the card anew", async () => {
  const world = await deviceWithTypes();
  settingsAreSet(world, { usual: [30, "day"] });
  const card = await cardFor(world, "absent", "first");
  assert.deepEqual(card.textsAt("first"), [hoursOfTheStart]);
  await confirmedOn(world.device.holder());

  await card.press("이유 보내기");

  assert.deepEqual(world.popup.puts(), []);
  assert.equal(world.popup.card().sentence(), theSettingsChanged);
  assert.deepEqual(world.popup.card().textsAt("first"), ["30일 동안 열려요"]);
  assert.deepEqual(world.popup.card().buttons(), reasonsOfACard);
});

for (const [name, plan] of [
  ["503", answeredWith(503)],
  ["404", answeredWith(404)],
  ["another form", answeredWith(200, { person: {} })],
] as const)
  test(`a server that answers ${name} leaves the card and the answer to the settings that the device follows, and what waits as it is`, async () => {
    const world = await deviceWithTypes();
    await followed(world, { usual: [1, "hour"] });
    settingsAreSet(world, { usual: [2, "hour"] });
    await cardFor(world, "first");
    const kept = await settingsKeptOn(world);
    settingsAreSet(world, { usual: [5, "hour"] });
    for (let times = 0; times < 2; times += 1)
      world.fake.next(lineOfTheSettings, plan);

    const card = await cardFor(world, "first");
    await card.press("승인");

    assert.deepEqual(card.textsAt("first"), [anHour]);
    assert.equal(card.sentence(), "승인했어요");
    assert.deepEqual(opensForIn(world), [{ minutes: 60 }]);
    assert.deepEqual(await settingsKeptOn(world), kept);
  });

test("a server that does not answer holds a card and a press back for 3 seconds alone", async () => {
  const world = await deviceWithTypes();
  await followed(world, { usual: [1, "hour"] });
  world.mac.asksFor("first");
  world.popup.holdEach(eachRequestForTheSettings);
  await world.popup.open();
  await pass(seconds.of(3));
  const card = world.popup.card();
  assert.deepEqual(card.textsAt("first"), [anHour]);
  assert.equal(card.sentence(), "");
  await pass(seconds.of(1));

  await card.press("승인");
  assert.deepEqual(world.popup.puts(), []);
  await pass(seconds.of(3));

  assert.equal(card.sentence(), "승인했어요");
  assert.deepEqual(opensForIn(world), [{ minutes: 60 }]);
});

test("a device that the server refuses the settings at a press is ended, sends no answer and asks no more", async () => {
  const { device, fake, mac, popup } = await deviceWithTypes();
  mac.asksFor("first");
  await popup.openForAPress();
  endEachDeviceOn(fake, device.pages.address);

  await popup.card().press("승인");
  const asked = fake.asked.length;
  await pass(seconds.of(35));

  assert.equal(linesOf(fake.asked).at(-1), lineOfTheSettings);
  assert.equal(fake.asked.length, asked);
  assert.deepEqual(popup.puts(), []);
  assert.equal(await stateOf({ device }), "ended");
  assert.deepEqual(popup.texts(), ["이 기기의 연결이 끊겼어요"]);
});
