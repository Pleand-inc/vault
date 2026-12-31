import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { z } from "chrome-vault/src/schemas";
import {
  APPROVALS_ALARM,
  device,
  fake,
  icon,
  linesAfter,
  network,
  ring,
} from "chrome-vault/test/background-of-a-device";
import { lineOfTheApprovals } from "chrome-vault/test/popup-of-a-device";
import { addressAtHome } from "chrome-vault/test/two-accounts";
import {
  answeredElsewhere,
  endAndLearnOfIt,
  home,
  linesAfterALock,
  linesAfterAnUnlock,
  one,
  other,
  serverAtHome,
  startAgain,
} from "chrome-vault/test/two-connected-accounts";

const scriptThatAsks = z.object({
  askForTheApprovals: z.custom<() => void>(
    (value) => typeof value === "function",
  ),
});

const linesAfterTheAlarm = () => linesAfter(ring(APPROVALS_ALARM));

const itemOfTheNumber = () => device.session.data.get("approvals-that-wait");

const textOfTheSession = () =>
  JSON.stringify([...device.session.data.entries()]);

async function askedAtEachServer(lines: () => Promise<unknown>) {
  const before = [fake, serverAtHome].map((server) => server.asked.length);
  await lines();
  return [fake, serverAtHome].map(
    (server, at) =>
      server.asked
        .slice(before[at])
        .filter(
          ({ method, path }) => `${method} ${path}` === lineOfTheApprovals,
        ).length,
  );
}

async function threeWait() {
  const atWork = one.asksFor("first");
  const atHome = [other.asksFor("first"), other.asksFor("first")];
  await linesAfterTheAlarm();
  assert.equal(icon.text, "3");
  return { atWork, atHome };
}

function takeTheServerAtHomeAway() {
  network.servers.splice(network.servers.indexOf(serverAtHome), 1);
}

beforeEach(startAgain);

test("an unlock and each alarm after it ask the server of each account once for the approvals", async () => {
  await linesAfterALock();

  assert.deepEqual(await askedAtEachServer(linesAfterAnUnlock), [1, 1]);
  assert.deepEqual(await askedAtEachServer(linesAfterTheAlarm), [1, 1]);
  assert.deepEqual(await askedAtEachServer(linesAfterTheAlarm), [1, 1]);
});

test("the icon shows the approvals of both accounts together, and one less after one was answered on another device", async () => {
  const { atWork } = await threeWait();

  answeredElsewhere(atWork);
  await linesAfterTheAlarm();

  assert.equal(icon.text, "2");
});

test("an account whose server is away counts as before, also in a background script that the browser started again", async () => {
  const { atWork } = await threeWait();
  takeTheServerAtHomeAway();
  answeredElsewhere(atWork);
  const { askForTheApprovals } = scriptThatAsks.parse(
    await import(
      `${import.meta.resolve("chrome-vault/src/approvals-of-this-device")}?again`
    ),
  );

  await linesAfter(askForTheApprovals);

  assert.equal(icon.text, "2");
});

test("the end of the connection of one account takes the approvals of that account off the icon", async () => {
  await threeWait();

  await endAndLearnOfIt(home);

  assert.equal(icon.text, "1");
});

test("a lock takes the approvals of every account off the icon", async () => {
  await threeWait();

  await linesAfterALock();

  assert.equal(icon.text, "");
});

test("an account whose server is away since the unlock counts nothing of the time before it", async () => {
  other.asksFor("first");
  other.asksFor("first");
  await linesAfterTheAlarm();
  assert.equal(icon.text, "2");
  await linesAfterALock();
  takeTheServerAtHomeAway();

  await linesAfterAnUnlock();

  assert.equal(icon.text, "");
});

test("the session keeps how many approvals wait at each account without an address or an identifier, and nothing of it after a lock", async () => {
  const { atWork, atHome } = await threeWait();

  assert.deepEqual(itemOfTheNumber(), { first: 1, [home.id]: 2 });
  const kept = textOfTheSession();
  for (const hidden of [
    addressAtHome,
    ...[atWork, ...atHome, one, other].map(({ id }) => id),
  ])
    assert.equal(kept.includes(hidden), false);

  await linesAfterALock();

  assert.equal(itemOfTheNumber(), undefined);
});
