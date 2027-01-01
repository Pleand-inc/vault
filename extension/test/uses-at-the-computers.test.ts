import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";

import { bytesToB64 } from "chrome-vault/src/crypto";
import { answeredWith, linesOf } from "chrome-vault/test/account-pages";
import type { AskingMac } from "chrome-vault/test/asking-mac";
import {
  addressOfThePopup,
  answerToThePopup,
  device,
  fake,
  linesAfter,
  send,
} from "chrome-vault/test/background-of-a-device";
import type { Plan, ServerOfTheTests } from "chrome-vault/test/fake-server";
import { onItsWay, settled } from "chrome-vault/test/messages-on-their-way";
import {
  keyOf,
  lineOfTheMacs,
  macBeside,
} from "chrome-vault/test/popup-of-a-device";
import {
  bothHold,
  endAndLearnOfIt,
  holdTheAnswersOf,
  home,
  linesAfterALock,
  nameOfOne,
  nameOfOther,
  one,
  other,
  serverAtHome,
  startAgain,
} from "chrome-vault/test/two-connected-accounts";

process.env["TZ"] = "Asia/Seoul";

const lineOfTheUses = "GET /api/allowed-key-uses?timeZone=Asia%2FSeoul";
const computerThatIsNotConfirmed = "확인되지 않은 컴퓨터";
const none = { kind: "none" };
const unread = { kind: "unread" };
const first = keyOf("first", "value at work");
const atHome = keyOf("other", "value at home");
const firstAt = "2026-12-26T00:12:00.000Z";
const lastAt = "2026-12-26T05:40:00.000Z";

const messageFor = (furtherVault: string | null) => ({
  type: "uses-at-the-computers",
  furtherVault,
});

const told = (furtherVault: string | null = null) =>
  onItsWay(() => answerToThePopup(messageFor(furtherVault)));

function used(mac: AskingMac, entry: string, times = 14) {
  mac.person().usesAtTheComputers.push({
    entry,
    askingDevice: mac.id,
    firstAt: new Date(firstAt),
    lastAt: new Date(lastAt),
    times,
  });
}

const lineAt = (entry: string, from: string) => ({
  entry,
  from,
  first: firstAt,
  last: lastAt,
  times: 14,
});

async function askedOf(server: ServerOfTheTests, ask: () => Promise<unknown>) {
  const before = server.asked.length;
  await ask();
  return linesOf(server.asked.slice(before));
}

beforeEach(async () => {
  await startAgain();
  for (const mac of [one, other]) mac.person().usesAtTheComputers.length = 0;
  await bothHold([first], [atHome]);
});

afterEach(() => mock.timers.reset());

test("the background script reads the uses of each account from its own server in the time zone of the device, and names the computers", async () => {
  used(one, first.id);
  used(other, atHome.id);
  const answers = new Array<unknown>();

  const atWork = await askedOf(fake, async () => answers.push(await told()));
  const ofTheOther = await askedOf(serverAtHome, async () =>
    answers.push(await told(home.id)),
  );

  assert.deepEqual(answers, [
    { kind: "read", lines: [lineAt(first.id, nameOfOne)] },
    { kind: "read", lines: [lineAt(atHome.id, nameOfOther)] },
  ]);
  assert.deepEqual(atWork, [lineOfTheUses, lineOfTheMacs]);
  assert.deepEqual(ofTheOther, [lineOfTheUses, lineOfTheMacs]);
});

test("the days are asked for in the time zone at which the device stands", async () => {
  process.env["TZ"] = "America/New_York";

  const lines = await askedOf(fake, () => told());

  process.env["TZ"] = "Asia/Seoul";
  assert.deepEqual(lines, [
    "GET /api/allowed-key-uses?timeZone=America%2FNew_York",
  ]);
});

test("two computers of one name have a line each", async () => {
  const again = await macBeside(device, nameOfOne);
  used(one, first.id);
  used(again, first.id);

  assert.deepEqual(await told(), {
    kind: "read",
    lines: [lineAt(first.id, nameOfOne), lineAt(first.id, nameOfOne)],
  });
});

test("the list of the computers is not asked for when no computer used a key", async () => {
  const lines = await askedOf(fake, async () =>
    assert.deepEqual(await told(), { kind: "read", lines: [] }),
  );

  assert.deepEqual(lines, [lineOfTheUses]);
});

test("a server that does not know the request is as an account without a connection", async () => {
  used(one, first.id);
  fake.next(lineOfTheUses, answeredWith(404, { reason: "not-found" }));

  assert.deepEqual(await told(), none);
});

test("a device that is not connected asks no server", async () => {
  await endAndLearnOfIt(device);

  const lines = await linesAfter(() => {
    send(messageFor(null), addressOfThePopup);
  });

  assert.deepEqual(lines, []);
  assert.deepEqual(await told(), none);
});

test("a computer whose connection ended keeps its name at its uses", async () => {
  used(one, first.id);
  one.end();

  assert.deepEqual(await told(), {
    kind: "read",
    lines: [lineAt(first.id, nameOfOne)],
  });
});

for (const [name, listed] of [
  ["with the seal of another computer", [{ ...one.row, seal: other.row.seal }]],
  ["no longer", []],
] as const)
  test(`a use at a computer that the server lists ${name} is one at a computer that is not confirmed`, async () => {
    used(one, first.id);
    fake.next(lineOfTheMacs, answeredWith(200, { devices: listed }));

    assert.deepEqual(await told(), {
      kind: "read",
      lines: [lineAt(first.id, computerThatIsNotConfirmed)],
    });
  });

const answersThatTellNothing = {
  "the uses with 503": [lineOfTheUses, answeredWith(503)],
  "the uses with 401": [
    lineOfTheUses,
    answeredWith(401, { reason: "not-recognized" }),
  ],
  "the list of the computers with 503": [lineOfTheMacs, answeredWith(503)],
  "the list of the computers with a body without one": [
    lineOfTheMacs,
    answeredWith(200),
  ],
} satisfies Record<string, [string, Plan]>;

for (const [name, [line, plan]] of Object.entries(answersThatTellNothing))
  test(`the uses were not read when the server answers ${name}`, async () => {
    used(one, first.id);
    fake.next(line, plan);

    assert.deepEqual(await told(), unread);
  });

test("the uses were not read when a line of the server holds no use", async () => {
  used(one, first.id, 0);

  assert.deepEqual(await told(), unread);
});

test("the uses were not read when no answer came within ten seconds, and not before", async () => {
  used(one, first.id);
  const release = holdTheAnswersOf(fake);
  mock.timers.enable({ apis: ["setTimeout"] });
  const answers = new Array<unknown>();
  const asked = told().then((answer) => answers.push(answer));

  await settled();
  mock.timers.tick(9_999);
  await settled();
  assert.deepEqual(answers, []);
  mock.timers.tick(1);
  await asked;

  assert.deepEqual(answers, [unread]);
  await release();
});

test("the ten seconds are those of both questions together", async () => {
  used(one, first.id);
  const releaseTheFirst = holdTheAnswersOf(fake);
  mock.timers.enable({ apis: ["setTimeout"] });
  const answers = new Array<unknown>();
  const asked = told().then((answer) => answers.push(answer));
  await settled();
  mock.timers.tick(6_000);
  const before = fake.asked.length;
  const releases = [releaseTheFirst()];
  const releaseTheSecond = holdTheAnswersOf(fake);
  await Promise.all(releases);
  await settled();
  assert.deepEqual(linesOf(fake.asked.slice(before)), [lineOfTheUses]);

  mock.timers.tick(3_999);
  await settled();
  assert.deepEqual(answers, []);
  mock.timers.tick(1);
  await asked;

  assert.deepEqual(answers, [unread]);
  await releaseTheSecond();
});

test("a lock before the server answered ends the questions", async () => {
  used(one, first.id);
  const release = holdTheAnswersOf(fake);
  const before = fake.asked.length;
  const asked = told();
  await settled();

  device.session.data.delete("dek");
  await release();

  assert.deepEqual(await asked, unread);
  assert.deepEqual(linesOf(fake.asked.slice(before)), [lineOfTheUses]);
  device.session.data.set("dek", bytesToB64(device.dek));
});

test("a locked vault tells of no account, and sends nothing", async () => {
  await linesAfterALock();

  const lines = await askedOf(fake, async () => {
    assert.deepEqual(await told(), unread);
    assert.deepEqual(await told(home.id), unread);
  });

  assert.deepEqual(lines, []);
});

test("a page of the web gets no answer on the uses, and no request goes out for it", async () => {
  used(one, first.id);

  const lines = await linesAfter(() => {
    const { replies } = send(messageFor(null), "https://shop.example/");
    assert.deepEqual(replies, []);
  });

  assert.deepEqual(lines, []);
});
