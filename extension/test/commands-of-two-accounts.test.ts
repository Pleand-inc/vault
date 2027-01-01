import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { beforeEach, test } from "node:test";

import type { HostRequest } from "chrome-vault/src/host";
import { pageOfAnAccount } from "chrome-vault/src/way-to-the-account";
import { lostAfterActing } from "chrome-vault/test/account-pages";
import {
  computer,
  device,
  fake,
  further,
  network,
  serverAtThisTime,
  unlock,
} from "chrome-vault/test/background-of-a-device";
import {
  askingDevicesOn,
  endsOf,
  lineOfTheEndOf,
  onlyOneOf,
} from "chrome-vault/test/connected-macs";
import { textsIn } from "chrome-vault/test/document-of-the-tests";
import { MacOfTheTests } from "chrome-vault/test/mac-of-the-tests";
import {
  addressOfThePage,
  answerTheQuestion,
  openThePage,
  openThePageAt,
  press,
  settled,
  shown,
} from "chrome-vault/test/page-of-the-account";
import {
  FurtherAccountOfADevice,
  addressAtHome,
  takeAnyAddressOn,
} from "chrome-vault/test/two-accounts";

const connect = "이 컴퓨터의 명령 연결하기";
const connected = "이 컴퓨터의 명령을 연결했어요";
const thisMac = "이 컴퓨터";
const addition = "POST /api/asking-devices";

const atHome = takeAnyAddressOn(
  serverAtThisTime({ address: "https://vault.home.example" }),
);
network.servers.push(atHome);
const home = new FurtherAccountOfADevice(device, further, {
  fake: atHome,
  address: addressAtHome,
});
await home.hold([]);
await home.connect();

const { data: storage } = device.pages.storage;
const storageAtTheStart = structuredClone([...storage]);
const openThePageAtHome = () =>
  openThePageAt(
    pageOfAnAccount({ kind: "further", vault: home.id }, addressOfThePage),
  );
const askingDevicesAtHome = () => askingDevicesOn(atHome, addressAtHome);

let mac = new MacOfTheTests();

beforeEach(() => {
  storage.clear();
  for (const [name, item] of structuredClone(storageAtTheStart))
    storage.set(name, item);
  unlock();
  askingDevicesOn(fake).length = 0;
  askingDevicesAtHome().length = 0;
  for (const server of network.servers) server.asked.length = 0;
  mac = new MacOfTheTests();
  computer.mac = mac;
});

async function connectFrom(openIt: () => Promise<void>) {
  await openIt();
  await press(connect);
  assert.ok(shown().includes(connected));
}

async function connectBoth() {
  await connectFrom(openThePage);
  await connectFrom(openThePageAtHome);
  const { held } = mac;
  assert.ok(held);
  return { first: held, atHome: onlyOneOf(askingDevicesAtHome()) };
}

async function endTheMacOnThePage() {
  [...document.querySelectorAll<HTMLButtonElement>("[aria-describedby=mac-0]")]
    .find(({ textContent }) => textContent === "연결 끊기")
    ?.click();
  await settled();
  await answerTheQuestion("confirm");
}

const namedIn = (type: HostRequest["type"]) =>
  mac.asked
    .filter((each) => each.type === type)
    .map((each) => ("furtherVault" in each ? each.furtherVault : null));

test("a press on the page of a further account connects the commands to that account without a question, and the page of the first one still shows its own Mac", async () => {
  await connectFrom(openThePage);
  const first = mac.held;

  await connectFrom(openThePageAtHome);

  const { state } = await home.pages.held();
  assert.ok(state.kind === "connected");
  const added = onlyOneOf(askingDevicesAtHome());
  assert.equal(added.addedBy, state.device);
  assert.equal(atHome.askedOf(addition).length, 1);
  assert.equal(fake.askedOf(addition).length, 1);
  const [, offered] = mac.askedFor("asking-device-connect");
  assert.deepEqual(
    [offered?.furtherVault, offered?.account, offered?.device],
    [home.id, addressAtHome, added.id],
  );
  assert.equal(mac.heldFor(home.id)?.device, added.id);
  assert.ok(shown().includes(thisMac));
  assert.deepEqual(mac.held, first);
  await openThePage();
  assert.ok(shown().includes(thisMac));
});

test("commands that are connected from the page of a further account get its settings once, after the connection and for the new asking device", async () => {
  await connectFrom(openThePageAtHome);

  const [copy] = await mac.copiesOnceThereAre(1);
  assert.deepEqual(
    [copy?.furtherVault, copy?.device],
    [home.id, onlyOneOf(askingDevicesAtHome()).id],
  );
  const types = mac.asked.map(({ type }) => type);
  assert.ok(
    types.indexOf("asking-device-connect") <
      types.indexOf("asking-device-settings"),
  );
});

test("the page of the first account beside commands that are connected to a further one alone offers to connect them and ends nothing", async () => {
  await connectFrom(openThePageAtHome);
  const held = mac.heldFor(home.id);

  await openThePage();

  assert.ok(shown().includes(connect));
  assert.deepEqual([...endsOf(fake), ...endsOf(atHome)], []);
  assert.deepEqual(namedIn("asking-device-forget"), []);
  assert.deepEqual(mac.heldFor(home.id), held);
});

for (const [where, end] of [
  ["on its page on this Mac", endTheMacOnThePage],
  [
    "on another device",
    async () => {
      onlyOneOf(askingDevicesAtHome()).endedAt = new Date();
      await openThePageAtHome();
    },
  ],
] as const)
  test(`the end of the connection of a further account ${where} takes that connection from the Mac and leaves the first one`, async () => {
    const { first } = await connectBoth();

    await end();

    assert.deepEqual(namedIn("asking-device-forget"), [home.id]);
    assert.equal(mac.heldFor(home.id), null);
    assert.deepEqual(mac.held, first);
  });

test("an asking device of a further account whose answer was lost is ended at the server of that account when its page is opened again", async () => {
  await connectFrom(openThePage);
  atHome.next(addition, lostAfterActing);
  await openThePageAtHome();
  await press(connect);
  const lost = onlyOneOf(askingDevicesAtHome());
  await press(connect);
  assert.ok(shown().includes(connected));

  await openThePageAtHome();

  assert.deepEqual(endsOf(atHome), [lineOfTheEndOf(lost.id)]);
  assert.deepEqual(endsOf(fake), []);
});

test("the page of a further file that went to another person asks before it takes the connection that the Mac holds for that file", async () => {
  const { id: person } = atHome.personOf(addressAtHome);
  mac.holdsTheConnectionOf(atHome.settings.address, randomUUID(), home.id);
  await openThePageAtHome();

  await press(connect);

  const [question] = textsIn("dialog");
  assert.equal(
    question,
    "이 컴퓨터의 명령을 이 계정에 연결할까요? 지금 연결된 다른 계정에서는 끊겨요",
  );
  assert.deepEqual(namedIn("asking-device-keys"), []);

  await answerTheQuestion("confirm");

  assert.equal(mac.heldFor(home.id)?.person, person);
  assert.equal(
    mac.heldFor(home.id)?.device,
    onlyOneOf(askingDevicesAtHome()).id,
  );
});
